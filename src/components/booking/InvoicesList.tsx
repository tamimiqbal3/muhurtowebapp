"use client";

import Link from "next/link";
import { FileText, Printer } from "lucide-react";
import { getCategory } from "@/data/categories";
import { localizeCategory } from "@/data/i18n-data";
import { formatBDT, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState, Notice, Skeleton } from "../ui/misc";
import { ButtonLink } from "../ui/Button";
import { useLang } from "../i18n/LanguageProvider";
import { useMyBookings } from "./BookingsList";

/** Every invoice the customer has, one per order (newest order first). They stay here permanently. */
export function InvoicesList() {
  const { bookings, invoices, error } = useMyBookings();
  const { t, lang } = useLang();
  if (error) return <Notice tone="warning">{error}</Notice>;
  if (!bookings || !invoices) return <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;
  const rows = bookings.flatMap((b) => { const inv = invoices.find((i) => i.bookingId === b.id); return inv ? [{ b, inv }] : []; });
  if (rows.length === 0) {
    return <EmptyState title={t("No invoices yet")} body={t("An invoice is issued as soon as you place an order. Each order's invoice will appear here and stay available.")} action={<ButtonLink href="/event-planner" variant="accent">{t("Plan an event")}</ButtonLink>} />;
  }
  return (
    <div>
      <p className="mb-5 text-sm text-ink-soft">{t("One invoice per order. Open any invoice to view it, print it or save it as a PDF.")}</p>
      <ul className="space-y-3">
        {rows.map(({ b, inv }) => {
          const cat = getCategory(b.event.categorySlug);
          return (
            <li key={b.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand"><FileText className="h-6 w-6" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{inv.invoiceNo || t("Invoice")}</p>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", inv.status === "paid" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>{t(inv.status === "paid" ? "Paid" : inv.status === "submitted" ? "Payment submitted" : "Issued")}</span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {t("Order")} {b.code} · {cat ? localizeCategory(cat, lang).name : b.event.categorySlug} · {t("Event")} {formatDate(b.event.date, undefined, lang)} · {t("Issued")} {formatDate(inv.issuedAt, undefined, lang)}
                </p>
              </div>
              <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                <p className="font-display text-2xl font-semibold">{formatBDT(inv.amount || b.pricing.total)}</p>
                <Link href={`/invoice/${b.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-paper hover:bg-ink/90"><Printer className="h-3.5 w-3.5" /> {t("View / download invoice")}</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
