import { NextResponse } from "next/server";
import { adminDb, COL } from "@/lib/firebase/admin";
import { requireApiUser } from "@/lib/server/auth";
import { handle, readJson } from "@/lib/server/api";
import { createBookingDoc, parseContact, parseEvent, parseItems, priceFromCatalog } from "@/lib/server/bookings";
import type { Booking, PaymentRecord } from "@/lib/types";

/** The invoice shown for an order: its paid or submitted payment, else any payment that was issued an invoice. */
export interface InvoiceSummary { bookingId: string; invoiceNo: string; issuedAt: string; amount: number; status: "paid" | "submitted" | "issued" }

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const user = await requireApiUser();
  const db = adminDb();
  const [snap, pays] = await Promise.all([
    db.collection(COL.bookings).where("customerId", "==", user.uid).orderBy("createdAt", "desc").limit(100).get(),
    (async () => { try { return await db.collection(COL.payments).where("customerId", "==", user.uid).get(); } catch { return null; } })(),
  ]);
  const byBooking = new Map<string, PaymentRecord[]>();
  for (const d of pays?.docs ?? []) { const p = d.data() as PaymentRecord; byBooking.set(p.bookingId, [...(byBooking.get(p.bookingId) ?? []), p]); }
  const invoices: InvoiceSummary[] = [];
  for (const [bookingId, list] of byBooking) {
    const p = list.find((x) => x.status === "paid") ?? list.find((x) => x.status === "awaiting_collection") ?? list.find((x) => x.invoiceNo);
    if (!p) continue;
    invoices.push({ bookingId, invoiceNo: p.invoiceNo ?? "", issuedAt: p.invoiceIssuedAt ?? p.paidAt ?? p.createdAt, amount: p.amount, status: p.status === "paid" ? "paid" : p.status === "awaiting_collection" ? "submitted" : "issued" });
  }
  return NextResponse.json({ bookings: snap.docs.map((d) => d.data() as Booking), invoices }, { headers: { "Cache-Control": "private, no-store" } });
});

/** Creates a booking. Prices come only from the server-side catalogue. */
export const POST = handle(async (req: Request) => {
  const user = await requireApiUser();
  const body = await readJson(req);
  const items = parseItems(body.items);
  const event = parseEvent(body.event);
  const contact = parseContact(body.contact);
  const { lines, pricing } = await priceFromCatalog(items);
  const booking = await createBookingDoc(user, { contact, event, lines, pricing });
  return NextResponse.json({ id: booking.id, code: booking.code, pricing: booking.pricing }, { status: 201 });
});
