import "server-only";
import { FieldValue } from "../firebase/rtdb-store";
import { adminDb, COL } from "../firebase/admin";
import { SITE_URL } from "../config";
import type { MonitoringAgent, Booking, PaymentRecord } from "../types";
import { getPaymentMethod } from "../../data/payments";
import { ApiError, type SessionUser } from "./auth";
import { createPendingAssignment, autoAssign } from "./monitoring";
import { writeEventUpdate, writeNotification } from "./notify";
import { readSettings } from "./site-store";
import { pushAdminEvent } from "./live";

/**
 * SSLCOMMERZ merchant settings (Vercel → Environment Variables):
 *   SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD  — your live store from SSLCOMMERZ (real payments)
 *   SSLCOMMERZ_SANDBOX=true                          — only to test with SSLCOMMERZ's test store; never for customers
 * Without live credentials online payment is simply unavailable: customers never see a test/sandbox page and
 * no test payment can ever show up as "paid".
 */
export function sslcommerzConfig() {
  const storeId = process.env.SSLCOMMERZ_STORE_ID?.trim();
  const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
  const sandbox = (process.env.SSLCOMMERZ_SANDBOX ?? "").trim() === "true";
  const hasLive = Boolean(storeId && storePassword);
  const base = sandbox ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";
  return {
    configured: hasLive || sandbox,
    storeId: hasLive ? storeId! : "testbox",
    storePassword: hasLive ? storePassword! : "qwerty",
    sandbox,
    initUrl: `${base}/gwprocess/v4/api.php`,
    validationUrl: `${base}/validator/api/validationserverAPI.php`,
  };
}

type Tx = import("firebase-admin/firestore").Transaction;

/** Next invoice number (INV-YEAR-00001), reserved inside the caller's transaction. */
async function nextInvoiceNo(db: ReturnType<typeof adminDb>, tx: Tx): Promise<string> {
  const counterRef = db.collection("counters").doc("invoices");
  const counter = await tx.get(counterRef);
  const year = new Date().getFullYear();
  const c = counter.data() as { year?: number; next?: number } | undefined;
  const seq = c?.year === year ? (c.next ?? 1) : 1;
  tx.set(counterRef, { year, next: seq + 1 });
  return `INV-${year}-${String(seq).padStart(5, "0")}`;
}

/** A support contact picked at random from Admin → Support team, printed on the invoice. */
function randomSupport(settings: Awaited<ReturnType<typeof readSettings>>) {
  const team = settings.supportTeam;
  const s = team[Math.floor(Math.random() * team.length)] ?? { name: "MUHURTO Support", email: settings.contact.email, phone: settings.contact.phone };
  return { name: s.name, email: s.email, phone: s.phone };
}

type PickedAgent = { id: string; name: string; phone: string; email: string; account: boolean };

/**
 * One agent, chosen at random for each new order: an active Monitoring Agent if there are any,
 * otherwise a member of Admin → Support team. Stored on the order, so it never changes on refresh.
 */
async function pickAgent(db: ReturnType<typeof adminDb>, settings: Awaited<ReturnType<typeof readSettings>>): Promise<PickedAgent | null> {
  try {
    const snap = await db.collection(COL.monitoringAgents).where("active", "==", true).get();
    const agents = snap.docs.map((d) => ({ ...(d.data() as MonitoringAgent), id: d.id })).filter((a) => a.name);
    if (agents.length) {
      const a = agents[Math.floor(Math.random() * agents.length)];
      return { id: a.id, name: a.name, phone: a.phone ?? "", email: a.email ?? "", account: true };
    }
  } catch {
    /* fall back to the support team */
  }
  const team = settings.supportTeam.filter((m) => m.name);
  if (!team.length) return null;
  const m = team[Math.floor(Math.random() * team.length)];
  return { id: `team:${m.id}`, name: m.name, phone: m.phone, email: m.email, account: false };
}

/**
 * Pay Now: the customer picks bKash, Nagad, a card or a bank and presses Pay Now. No gateway page opens.
 * The order is confirmed straight away, the payment is logged in Admin → Payments with the chosen method
 * as "awaiting collection", and our team contacts the customer. When the money arrives the admin presses
 * "Mark as received", which issues the invoice.
 */
export async function placeOrder(bookingId: string, user: SessionUser, methodId: string): Promise<{ paymentId: string }> {
  const method = getPaymentMethod(methodId);
  if (!method) throw new ApiError(400, "Please choose a payment method.");
  const settings = await readSettings();
  if (!settings.payments.enabled.includes(method.id)) throw new ApiError(400, "This payment method is not available right now.");
  const db = adminDb();
  const bRef = db.collection(COL.bookings).doc(bookingId);
  const agent = await pickAgent(db, settings);
  // The assigned agent is also the support contact printed on the invoice.
  const support = agent ? { name: agent.name, email: agent.email, phone: agent.phone } : randomSupport(settings);
  const { booking, payment } = await db.runTransaction(async (tx) => {
    const bSnap = await tx.get(bRef);
    if (!bSnap.exists) throw new ApiError(404, "Booking not found.");
    const booking = bSnap.data() as Booking;
    if (booking.customerId !== user.uid) throw new ApiError(404, "Booking not found.");
    if (booking.status !== "pending_payment") throw new ApiError(409, "This order is already confirmed.");
    // The invoice is issued right away with the order — it never waits for the order to be approved.
    const invoiceNo = await nextInvoiceNo(db, tx);
    const now = new Date().toISOString();
    const pRef = db.collection(COL.payments).doc();
    const payment: PaymentRecord = {
      id: pRef.id,
      bookingId,
      bookingCode: booking.code,
      customerId: user.uid,
      gateway: "direct",
      mode: "live",
      amount: booking.pricing.total,
      breakdown: booking.pricing,
      status: "awaiting_collection",
      preferredMethod: method.id,
      customerName: booking.contact?.name ?? "",
      customerPhone: booking.contact?.phone ?? "",
      customerEmail: booking.contact?.email ?? "",
      invoiceNo,
      invoiceIssuedAt: now,
      support,
      createdAt: now,
      updatedAt: now,
    };
    tx.set(pRef, payment);
    const monitoring: Booking["monitoring"] = agent
      ? { status: "assigned", agentId: agent.id, agentName: agent.name, agentPhone: agent.phone, agentEmail: agent.email }
      : { status: "pending_assignment", agentId: null, agentName: null, agentPhone: null };
    const confirmed: Booking = { ...booking, status: "confirmed", paymentStatus: "unpaid", monitoring, updatedAt: now };
    tx.update(bRef, { status: "confirmed", paymentStatus: "unpaid", monitoring, updatedAt: now });
    createPendingAssignment(tx, confirmed);
    if (agent) {
      tx.update(db.collection(COL.monitoringAssignments).doc(bookingId), { agentId: agent.id, agentName: agent.name, status: "assigned", assignedAt: now, assignedBy: "system", updatedAt: now });
      if (agent.account) {
        tx.update(db.collection(COL.monitoringAgents).doc(agent.id), { activeAssignments: FieldValue.increment(1) });
        writeNotification(db, { userId: agent.id, title: "New order assigned to you", body: `${booking.code} · ${booking.contact?.name ?? ""} · ${booking.contact?.phone ?? ""}. Please contact the client.`, link: `/agent/${bookingId}` }, tx);
      }
    }
    const who = agent ? `${agent.name} (${agent.phone}) is your agent for this order.` : "Our team will contact you.";
    writeEventUpdate(db, { bookingId, authorId: "system", authorName: "MUHURTO", type: "system", visibility: "customer", message: `Order confirmed. Payment method: ${method.name}. ${who}` }, tx);
    writeNotification(db, { userId: booking.customerId, title: agent ? `Your agent: ${agent.name}` : "Invoice issued", body: `Booking ${booking.code} · invoice ${invoiceNo}. ${who}`, link: `/booking/${bookingId}` }, tx);
    writeNotification(db, { userId: "admins", title: "New order", body: `${booking.code} · ${method.name}${agent ? ` · agent ${agent.name}` : ""} · contact the customer to collect payment.`, link: "/admin/payment" }, tx);
    return { booking, payment };
  });
  await pushAdminEvent({ type: "payment", title: `New order · ${booking.code}`, body: `${method.name} · ${booking.contact?.name ?? ""} · ${booking.contact?.phone ?? ""}`, link: "/admin/payment", amount: payment.amount });
  return { paymentId: payment.id };
}

/** Admin: the money for a Pay Now order has arrived. Marks it paid and issues the invoice. */
export async function markPaymentReceived(paymentId: string, reference = ""): Promise<void> {
  const db = adminDb();
  const pRef = db.collection(COL.payments).doc(paymentId);
  const settings = await readSettings();
  await db.runTransaction(async (tx) => {
    const pSnap = await tx.get(pRef);
    if (!pSnap.exists) throw new ApiError(404, "Payment not found.");
    const p = pSnap.data() as PaymentRecord;
    if (p.status === "paid") return;
    if (p.status !== "awaiting_collection") throw new ApiError(409, "This payment cannot be marked as received.");
    const bRef = db.collection(COL.bookings).doc(p.bookingId);
    const bSnap = await tx.get(bRef);
    const invoiceNo = p.invoiceNo || (await nextInvoiceNo(db, tx));
    const now = new Date().toISOString();
    tx.update(pRef, { status: "paid", paidAt: now, invoiceNo, invoiceIssuedAt: p.invoiceIssuedAt ?? now, bankTranId: reference.slice(0, 80) || null, support: p.support ?? randomSupport(settings), updatedAt: now });
    if (bSnap.exists) {
      tx.update(bRef, { paymentStatus: "paid", paidAt: now, updatedAt: now });
      writeNotification(db, { userId: p.customerId, title: "Payment received", body: `Thank you. Payment for ${p.bookingCode} has been received.`, link: `/invoice/${p.bookingId}` }, tx);
    }
  });
}

/** The invoice for a booking: issued with the order. Older orders placed before this rule get one now. */
export async function invoicePaymentFor(bookingId: string): Promise<PaymentRecord | null> {
  const db = adminDb();
  const snap = await db.collection(COL.payments).where("bookingId", "==", bookingId).get();
  const all = snap.docs.map((d) => ({ ...(d.data() as PaymentRecord), id: d.id }));
  const issued = all.filter((p) => p.invoiceNo).sort((a, b) => (b.invoiceIssuedAt ?? b.createdAt).localeCompare(a.invoiceIssuedAt ?? a.createdAt));
  const pick = all.find((p) => p.status === "paid") ?? all.find((p) => p.status === "awaiting_collection")
    // Once issued, an invoice stays available for good — even if the order is later cancelled or the payment changes.
    ?? issued[0];
  if (!pick) return null;
  if (pick.invoiceNo && (pick.support || !["paid", "awaiting_collection"].includes(pick.status))) return pick;
  const settings = await readSettings();
  const pRef = db.collection(COL.payments).doc(pick.id);
  return db.runTransaction(async (tx) => {
    const cur = (await tx.get(pRef)).data() as PaymentRecord;
    if (cur.invoiceNo && cur.support) return { ...cur, id: pick.id };
    const invoiceNo = cur.invoiceNo || (await nextInvoiceNo(db, tx));
    const patch = { invoiceNo, invoiceIssuedAt: cur.invoiceIssuedAt ?? cur.createdAt, support: cur.support ?? randomSupport(settings) };
    tx.update(pRef, patch);
    return { ...cur, ...patch, id: pick.id };
  });
}

/** Starts an SSLCommerz session for a booking and returns the hosted payment page URL. */
export async function initPayment(bookingId: string, user: SessionUser, methodId: string | null = null, origin: string = SITE_URL): Promise<{ url: string; paymentId: string }> {
  if (getPaymentMethod(methodId)?.kind === "bank") throw new ApiError(400, "Bank transfers are arranged by our team — choose another method to pay online.");
  const cfg = sslcommerzConfig();
  if (!cfg.configured) throw new ApiError(503, "Online payment is temporarily unavailable. Please try again shortly or contact our support team.");
  const db = adminDb();
  const bRef = db.collection(COL.bookings).doc(bookingId);

  // Reserve a payment record (and supersede older unfinished attempts) atomically.
  const { booking, payment } = await db.runTransaction(async (tx) => {
    const bSnap = await tx.get(bRef);
    if (!bSnap.exists) throw new ApiError(404, "Booking not found.");
    const booking = bSnap.data() as Booking;
    if (booking.customerId !== user.uid) throw new ApiError(404, "Booking not found.");
    if (booking.paymentStatus === "paid") throw new ApiError(409, "This booking has already been paid.");
    if (booking.status !== "pending_payment") throw new ApiError(409, `This booking cannot be paid in its current state (${booking.status}).`);
    const open = await tx.get(db.collection(COL.payments).where("bookingId", "==", bookingId).where("status", "==", "initiated"));
    const now = new Date().toISOString();
    open.docs.forEach((d) => tx.update(d.ref, { status: "superseded", updatedAt: now }));
    const pRef = db.collection(COL.payments).doc();
    const payment: PaymentRecord = {
      id: pRef.id,
      preferredMethod: methodId ?? undefined,
      bookingId,
      bookingCode: booking.code,
      customerId: user.uid,
      gateway: "sslcommerz",
      mode: cfg.sandbox ? "sandbox" : "live",
      amount: booking.pricing.total,
      breakdown: booking.pricing,
      status: "initiated",
      createdAt: now,
      updatedAt: now,
    };
    tx.set(pRef, payment);
    tx.update(bRef, { paymentStatus: "processing", updatedAt: now });
    return { booking, payment };
  });

  const body = new URLSearchParams({
    store_id: cfg.storeId,
    store_passwd: cfg.storePassword,
    total_amount: booking.pricing.total.toFixed(2),
    currency: "BDT",
    tran_id: payment.id,
    success_url: `${origin}/api/payments/sslcommerz/success`,
    fail_url: `${origin}/api/payments/sslcommerz/fail`,
    cancel_url: `${origin}/api/payments/sslcommerz/cancel`,
    ipn_url: `${origin}/api/payments/sslcommerz/ipn`,
    cus_name: booking.contact.name,
    cus_email: booking.contact.email,
    cus_phone: booking.contact.phone,
    cus_add1: booking.event.venue.slice(0, 100),
    cus_city: booking.event.city,
    cus_country: "Bangladesh",
    shipping_method: "NO",
    num_of_item: String(booking.lines.length),
    product_name: `MUHURTO booking ${booking.code}`.slice(0, 100),
    product_category: "Event Services",
    product_profile: "non-physical-goods",
    value_a: booking.id,
  });
  // Pre-select the customer's chosen method on the SSLCommerz page where supported.
  const method = getPaymentMethod(methodId);
  if (method?.gatewayCode) body.set("multi_card_name", method.gatewayCode);
  if (method) body.set("value_b", method.id);

  let data: { status?: string; GatewayPageURL?: string; sessionkey?: string; failedreason?: string };
  try {
    const res = await fetch(cfg.initUrl, { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" }, cache: "no-store" });
    data = await res.json();
  } catch {
    await markAttemptFailed(payment.id, bookingId, "Gateway unreachable");
    throw new ApiError(502, "Could not reach the payment gateway. Please try again in a moment.");
  }
  if (data.status !== "SUCCESS" || !data.GatewayPageURL) {
    await markAttemptFailed(payment.id, bookingId, data.failedreason || "Gateway rejected the session");
    throw new ApiError(502, `The payment gateway could not start a session${data.failedreason ? `: ${data.failedreason}` : "."}`);
  }
  await db.collection(COL.payments).doc(payment.id).update({ sessionKey: data.sessionkey ?? null, updatedAt: new Date().toISOString() });
  return { url: data.GatewayPageURL, paymentId: payment.id };
}

async function markAttemptFailed(paymentId: string, bookingId: string, reason: string) {
  const db = adminDb();
  const now = new Date().toISOString();
  await db.collection(COL.payments).doc(paymentId).update({ status: "failed", failureReason: reason, updatedAt: now });
  const b = await db.collection(COL.bookings).doc(bookingId).get();
  if (b.exists && (b.data() as Booking).paymentStatus !== "paid") await b.ref.update({ paymentStatus: "failed", updatedAt: now });
}

interface ValidationResponse {
  status?: string;
  tran_id?: string;
  val_id?: string;
  amount?: string;
  currency?: string;
  currency_type?: string;
  currency_amount?: string;
  bank_tran_id?: string;
  card_type?: string;
  value_a?: string;
  risk_level?: string;
}

/** Server-to-server verification with SSLCommerz's validation API. */
export async function validateWithGateway(valId: string): Promise<ValidationResponse> {
  const cfg = sslcommerzConfig();
  const url = new URL(cfg.validationUrl);
  url.searchParams.set("val_id", valId);
  url.searchParams.set("store_id", cfg.storeId);
  url.searchParams.set("store_passwd", cfg.storePassword);
  url.searchParams.set("format", "json");
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Validation API returned ${res.status}`);
  return (await res.json()) as ValidationResponse;
}

export type FinalizeOutcome = { ok: true; bookingId: string; duplicate?: boolean } | { ok: false; bookingId: string | null; reason: string };

/**
 * Called from the success redirect and the IPN webhook. Verifies the
 * transaction with SSLCommerz, checks amount/currency/tran_id against our
 * record and confirms the booking exactly once (idempotent).
 */
export async function finalizePayment(valId: string, tranId: string): Promise<FinalizeOutcome> {
  const cfg = sslcommerzConfig();
  if (!cfg.configured) return { ok: false, bookingId: null, reason: "Gateway not configured" };
  const db = adminDb();
  const pRef = db.collection(COL.payments).doc(tranId);
  const pSnap = await pRef.get();
  if (!pSnap.exists) return { ok: false, bookingId: null, reason: "Unknown transaction" };
  const payment = pSnap.data() as PaymentRecord;
  if (payment.status === "paid") return { ok: true, bookingId: payment.bookingId };

  let v: ValidationResponse;
  try {
    v = await validateWithGateway(valId);
  } catch (err) {
    console.error("[payments] validation failed", err);
    return { ok: false, bookingId: payment.bookingId, reason: "Could not verify the payment with the gateway" };
  }
  const valid = v.status === "VALID" || v.status === "VALIDATED";
  const amountOk = Math.abs(Number(v.amount) - payment.amount) < 0.01;
  const currencyOk = (v.currency_type || v.currency || "BDT") === "BDT";
  if (!valid || v.tran_id !== tranId || !amountOk || !currencyOk) {
    const reason = !valid ? `Gateway status ${v.status ?? "unknown"}` : "Amount, currency or transaction mismatch";
    await pRef.update({ status: "failed", failureReason: reason, updatedAt: new Date().toISOString() });
    return { ok: false, bookingId: payment.bookingId, reason };
  }

  const settings = await readSettings();
  const team = settings.supportTeam;
  const support = team[Math.floor(Math.random() * team.length)] ?? { name: "MUHURTO Support", email: settings.contact.email, phone: settings.contact.phone };

  const outcome = await db.runTransaction(async (tx): Promise<FinalizeOutcome> => {
    const bRef = db.collection(COL.bookings).doc(payment.bookingId);
    const counterRef = db.collection("counters").doc("invoices");
    const [p2, bSnap, counter] = await Promise.all([tx.get(pRef), tx.get(bRef), tx.get(counterRef)]);
    const current = p2.data() as PaymentRecord;
    if (current.status === "paid") return { ok: true, bookingId: payment.bookingId };
    const booking = bSnap.data() as Booking | undefined;
    const now = new Date().toISOString();
    const gatewayFields = { valId, bankTranId: v.bank_tran_id ?? null, cardType: v.card_type ?? null, updatedAt: now };
    if (!booking) {
      tx.update(pRef, { ...gatewayFields, status: "duplicate_refund_required", failureReason: "Booking missing" });
      return { ok: false, bookingId: null, reason: "Booking missing" };
    }
    if (booking.paymentStatus === "paid") {
      // A second successful payment for the same booking: never apply it twice.
      tx.update(pRef, { ...gatewayFields, status: "duplicate_refund_required" });
      writeNotification(db, { userId: "admins", title: "Duplicate payment — refund required", body: `Booking ${booking.code} received a second payment (${tranId}).`, link: "/admin/payment" }, tx);
      return { ok: true, bookingId: booking.id, duplicate: true };
    }
    // Sequential invoice number per year: INV-2026-00001, INV-2026-00002, …
    const year = new Date(now).getFullYear();
    const c = counter.data() as { year?: number; next?: number } | undefined;
    const seq = c?.year === year ? (c.next ?? 1) : 1;
    tx.set(counterRef, { year, next: seq + 1 });
    const invoiceNo = `INV-${year}-${String(seq).padStart(5, "0")}`;
    tx.update(pRef, { ...gatewayFields, status: "paid", paidAt: now, invoiceNo, support: { name: support.name, email: support.email, phone: support.phone }, customerName: booking.contact?.name ?? "" });
    const confirmed: Booking = { ...booking, status: "confirmed", paymentStatus: "paid", paidAt: now, monitoring: { status: "pending_assignment", agentId: null, agentName: null, agentPhone: null }, updatedAt: now };
    tx.update(bRef, { status: confirmed.status, paymentStatus: "paid", paidAt: now, monitoring: confirmed.monitoring, updatedAt: now });
    createPendingAssignment(tx, confirmed);
    writeEventUpdate(db, { bookingId: booking.id, authorId: "system", authorName: "MUHURTO", type: "system", visibility: "customer", message: "Payment verified. Your booking is confirmed and a Monitoring Agent will be assigned shortly." }, tx);
    writeNotification(db, { userId: booking.customerId, title: "Payment received", body: `Booking ${booking.code} is confirmed.`, link: `/booking/${booking.id}` }, tx);
    writeNotification(db, { userId: "admins", title: "New paid booking", body: `${booking.code} needs a Monitoring Agent.`, link: "/admin/bookings" }, tx);
    return { ok: true, bookingId: booking.id };
  });

  if (outcome.ok && !outcome.duplicate) await pushAdminEvent({ type: "payment", title: `Payment received · ${payment.bookingCode}`, body: `${(v.card_type || payment.preferredMethod || "Online payment")}`, link: "/admin/payment", amount: payment.amount });

  if (outcome.ok && !outcome.duplicate && process.env.AUTO_ASSIGN_MONITORING_AGENT === "true") {
    try {
      await autoAssign(outcome.bookingId);
    } catch (err) {
      console.error("[payments] auto-assign failed; booking stays pending assignment", err);
    }
  }
  return outcome;
}

/** Marks an attempt failed/cancelled after a gateway redirect (never overrides a paid record). */
export async function markPaymentClosed(tranId: string, status: "failed" | "cancelled", reason: string): Promise<string | null> {
  const db = adminDb();
  const pRef = db.collection(COL.payments).doc(tranId);
  return db.runTransaction(async (tx) => {
    const pSnap = await tx.get(pRef);
    if (!pSnap.exists) return null;
    const p = pSnap.data() as PaymentRecord;
    const bRef = db.collection(COL.bookings).doc(p.bookingId);
    const bSnap = await tx.get(bRef);
    if (p.status !== "initiated") return p.bookingId;
    const now = new Date().toISOString();
    tx.update(pRef, { status, failureReason: reason, updatedAt: now });
    if (bSnap.exists && (bSnap.data() as Booking).paymentStatus !== "paid") tx.update(bRef, { paymentStatus: "failed", updatedAt: now });
    return p.bookingId;
  });
}
