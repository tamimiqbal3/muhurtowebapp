"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, FileText, MapPin } from "lucide-react";
import type { Booking } from "@/lib/types";
import { getCategory } from "@/data/categories";
import { formatBDT, formatDate } from "@/lib/format";
import { BookingStatusBadge, MonitoringBadge, PaymentStatusBadge } from "./StatusBadge";
import { EmptyState, Notice, Skeleton } from "../ui/misc";
import { ButtonLink } from "../ui/Button";
import { cn } from "@/lib/utils";
import { useAuth } from "../auth/AuthProvider";
import { useLang } from "../i18n/LanguageProvider";
import { demoBookings, localPayments } from "@/lib/demo/store";
import { localizeCategory } from "@/data/i18n-data";
import { cityName } from "@/data/i18n-data";

export type InvoiceSummary = { bookingId: string; invoiceNo: string; issuedAt: string; amount: number; status: "paid" | "submitted" | "issued" };
type MyData = { bookings: Booking[]; invoices: InvoiceSummary[] };

// Shared, remembered copy of the customer's orders: every dashboard page shows it instantly
// (no spinner when switching tabs), then quietly refreshes it in the background.
const CACHE_KEY = "muhurto.myBookings.v1";
let memo: { uid: string; data: MyData } | null = null;
let inflight: Promise<MyData> | null = null;
const listeners = new Set<(d: MyData) => void>();

function readCache(uid: string): MyData | null {
  if (memo?.uid === uid) return memo.data;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    const v = raw ? JSON.parse(raw) as { uid: string; data: MyData } : null;
    if (v?.uid === uid && Array.isArray(v.data?.bookings)) { memo = v; return v.data; }
  } catch { /* storage unavailable */ }
  return null;
}

/** Fetches the latest orders (one request at a time) and updates every screen showing them. */
export function refreshMyBookings(uid: string): Promise<MyData> {
  if (inflight) return inflight;
  inflight = fetch("/api/bookings", { cache: "no-store" })
    .then(async (r) => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Could not load bookings.");
      const data: MyData = { bookings: d.bookings ?? [], invoices: d.invoices ?? [] };
      memo = { uid, data };
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(memo)); } catch { /* full or unavailable */ }
      listeners.forEach((f) => f(data));
      return data;
    })
    .finally(() => { inflight = null; });
  return inflight;
}

export function useMyBookings() {
  const { demo, user, loading } = useAuth();
  const uid = user?.uid ?? "";
  const [data, setData] = useState<MyData | null>(() => (typeof window !== "undefined" && uid ? readCache(uid) : null));
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (loading) return;
    if (demo) {
      const bookings = user ? demoBookings(user.uid) : [];
      const ids = new Set(bookings.map((b) => b.id));
      const invoices: InvoiceSummary[] = localPayments().filter((p) => ids.has(p.bookingId) && p.invoiceNo)
        .map((p) => ({ bookingId: p.bookingId, invoiceNo: p.invoiceNo, issuedAt: p.issuedAt ?? p.paidAt, amount: p.amount, status: p.status === "paid" ? "paid" : p.status === "awaiting_collection" ? "submitted" : "issued" }));
      setData({ bookings, invoices });
      return;
    }
    if (!uid) { setData({ bookings: [], invoices: [] }); return; }
    const cached = readCache(uid);
    if (cached) setData(cached);
    const on = (d: MyData) => setData(d);
    listeners.add(on);
    refreshMyBookings(uid).catch((e) => { if (!readCache(uid)) setError(e.message); });
    return () => { listeners.delete(on); };
  }, [demo, user, uid, loading]);
  return { bookings: data?.bookings ?? null, invoices: data?.invoices ?? null, error };
}

export function BookingsList({ filter = "all" }: { filter?: "all" | "upcoming" | "past" }) {
  const { bookings, invoices, error } = useMyBookings();
  const { t, lang } = useLang();
  const invoiceFor = (id: string) => invoices?.find((i) => i.bookingId === id);
  const catName = (slug: string) => { const c = getCategory(slug); return c ? localizeCategory(c, lang).name : slug; };
  const [tab, setTab] = useState<"upcoming" | "past" | "all">(filter === "all" ? "upcoming" : filter);
  if (error) return <Notice tone="warning">{error}</Notice>;
  if (!bookings) return <div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>;
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = bookings.filter((b) => b.event.date >= today && !["cancelled", "rejected", "completed"].includes(b.status));
  const past = bookings.filter((b) => !upcoming.includes(b));
  const list = tab === "upcoming" ? upcoming : tab === "past" ? past : bookings;

  return (
    <div>
      <div className="mb-6 inline-flex rounded-full border border-line bg-paper p-1" role="tablist">
        {(["upcoming", "past", "all"] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("h-9 rounded-full px-4 text-xs font-semibold", tab === k ? "bg-ink text-paper" : "text-ink-soft")}>
            {t(k === "upcoming" ? "Upcoming" : k === "past" ? "Past" : "All")} <span className="opacity-60">({k === "upcoming" ? upcoming.length : k === "past" ? past.length : bookings.length})</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <EmptyState title={tab === "upcoming" ? t("No upcoming events") : t("Nothing here yet")} body={t("When you book services, your events will appear here with payment and monitoring status.")} action={<ButtonLink href="/event-planner" variant="accent">{t("Plan an event")}</ButtonLink>} />
      ) : (
        <ul className="space-y-3">
          {list.map((b) => (
            <li key={b.id}>
              <Link href={`/booking/${b.id}`} className="card group flex flex-col gap-4 p-5 transition hover:shadow-[var(--shadow-lift)] sm:flex-row sm:items-center">
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-center text-paper" style={{ background: getCategory(b.event.categorySlug)?.accent }}>
                  <span className="font-display text-2xl leading-none">{new Date(`${b.event.date}T00:00:00`).getDate()}<span className="block font-sans text-[0.6rem] font-semibold uppercase">{formatDate(b.event.date, { month: "short" }, lang)}</span></span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{catName(b.event.categorySlug)} · {b.code}</p>
                    <BookingStatusBadge status={b.status} />
                    <PaymentStatusBadge status={b.paymentStatus} />
                    {b.paymentStatus === "paid" && <MonitoringBadge status={b.monitoring.status} />}
                  </div>
                  <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted">
                    <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {formatDate(b.event.date, undefined, lang)}</span>
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {cityName(b.event.city, lang)}</span>
                    <span>{t("{n} services", { n: b.lines.length })}</span>
                  </p>
                </div>
                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <p className="font-display text-2xl font-semibold">{formatBDT(b.pricing.total)}</p>
                  <ArrowUpRight className="h-5 w-5 text-muted group-hover:text-sindoor" />
                </div>
              </Link>
              {invoiceFor(b.id) && <InvoiceRow inv={invoiceFor(b.id)!} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The order's invoice — always reachable from the order, for as long as the order exists. */
export function InvoiceRow({ inv }: { inv: InvoiceSummary }) {
  const { t, lang } = useLang();
  return (
    <div className="mx-3 -mt-1 flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border border-t-0 border-line bg-sand/60 px-4 py-2.5 text-xs">
      <span className="inline-flex items-center gap-1.5 text-ink-soft">
        <FileText className="h-4 w-4 text-brand" />
        <span className="font-semibold text-ink">{inv.invoiceNo || t("Invoice")}</span>
        <span>· {formatDate(inv.issuedAt, undefined, lang)}</span>
        <span className={cn("rounded-full px-2 py-0.5 font-semibold", inv.status === "paid" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>{t(inv.status === "paid" ? "Paid" : inv.status === "submitted" ? "Payment submitted" : "Issued")}</span>
      </span>
      <Link href={`/invoice/${inv.bookingId}`} className="font-semibold text-brand hover:underline">{t("View / download invoice")}</Link>
    </div>
  );
}
