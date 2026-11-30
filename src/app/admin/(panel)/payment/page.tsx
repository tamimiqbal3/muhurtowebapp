"use client";

import { useState } from "react";
import { CheckCircle2, FileText } from "lucide-react";
import { PageHead, Pill, Stat, Table, bdt } from "@/components/admin/ui";
import { useLocalOps } from "@/components/admin/useLocal";
import { PaymentLogo } from "@/components/payments/PaymentLogo";
import { getPaymentMethod } from "@/data/payments";
import { formatDateTime } from "@/lib/format";

export default function AdminPayments() {
  const { payments, ready, markReceived } = useLocalOps();
  const [busy, setBusy] = useState<string | null>(null);
  const paid = payments.filter((p) => p.status === "paid");
  const waiting = payments.filter((p) => p.status === "awaiting_collection");
  const total = paid.reduce((s, p) => s + p.amount, 0);
  const due = waiting.reduce((s, p) => s + p.amount, 0);
  const byMethod = new Map<string, number>();
  for (const p of [...paid, ...waiting]) byMethod.set(p.method || p.cardType || "Other", (byMethod.get(p.method || p.cardType || "Other") ?? 0) + 1);
  const top = [...byMethod.entries()].sort((a, b) => b[1] - a[1])[0];

  async function received(id: string) {
    const ref = window.prompt("Payment received. Transaction ID / reference (optional):", "");
    if (ref === null) return;
    setBusy(id);
    await markReceived(id, ref.trim());
    setBusy(null);
  }

  return (
    <>
      <PageHead title="Payments" subtitle="Every order placed with Pay Now, with the payment method the customer chose." />
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Stat label="Received" value={bdt(total)} />
        <Stat label="To collect" value={bdt(due)} />
        <Stat label="Orders" value={paid.length + waiting.length} />
        <Stat label="Most used method" value={top ? getPaymentMethod(top[0])?.name ?? top[0] : "—"} />
      </div>
      <Table head={["Transaction", "Booking", "Customer", "Method", "Amount", "Status", "Invoice"]} empty={ready ? "No payments yet." : "Loading…"}>
        {payments.map((p) => {
          const m = getPaymentMethod(p.method);
          return (
            <tr key={p.id}>
              <td className="px-4 py-3"><p className="font-mono text-xs">{p.bankTranId || p.id}</p><p className="text-xs text-muted">{formatDateTime(p.paidAt)}</p></td>
              <td className="px-4 py-3 font-semibold">{p.bookingCode}</td>
              <td className="px-4 py-3">
                <p>{p.customerName}</p>
                {p.customerPhone && <a href={`tel:${p.customerPhone}`} className="block text-xs text-brand">{p.customerPhone}</a>}
                {p.customerEmail && <a href={`mailto:${p.customerEmail}`} className="block text-xs text-muted">{p.customerEmail}</a>}
              </td>
              <td className="px-4 py-3 text-xs">
                <div className="flex items-center gap-2">{m && <PaymentLogo method={m} fallback="none" box="h-6 w-14" />}<span>{m?.name ?? (p.method || "—")}</span></div>
                {p.cardType && <span className="text-muted">{p.cardType}</span>}
              </td>
              <td className="px-4 py-3 font-semibold">{bdt(p.amount)}</td>
              <td className="px-4 py-3">
                {p.status === "paid" ? <Pill tone="success">Received</Pill>
                  : p.status === "awaiting_collection" ? (
                    <div className="space-y-1.5">
                      <Pill tone="warning">To collect</Pill>
                      <button type="button" disabled={busy === p.id} onClick={() => received(p.id)} className="flex items-center gap-1 text-xs font-semibold text-brand disabled:opacity-50">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {busy === p.id ? "Saving…" : "Mark as received"}
                      </button>
                    </div>
                  ) : <Pill tone="danger">{p.status}</Pill>}
              </td>
              <td className="px-4 py-3">{(p.status === "paid" || p.status === "awaiting_collection") && p.invoiceNo && <a className="inline-flex items-center gap-1 text-xs font-semibold text-brand" href={`/invoice/${p.bookingId}`} target="_blank" rel="noreferrer"><FileText className="h-4 w-4" /> {p.invoiceNo}</a>}</td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
