"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import type { Booking } from "@/lib/types";
import { formatBDT } from "@/lib/format";
import { Button } from "../ui/Button";
import { Notice, Spinner } from "../ui/misc";
import { useLang } from "../i18n/LanguageProvider";
import { useSiteSettings } from "../SiteSettingsProvider";
import { PaymentMethodPicker } from "../payments/PaymentMethodPicker";
import { PaymentLogo } from "../payments/PaymentLogo";
import { getPaymentMethod, type PaymentMethodId } from "@/data/payments";

/**
 * Select a payment method → Pay Now → order confirmed. No gateway page and no extra details:
 * the order and the chosen method go straight to Admin → Payments and our team contacts the customer.
 */
export function PayButton({ booking }: { booking: Booking }) {
  const { t, lang } = useLang();
  const router = useRouter();
  const { payments } = useSiteSettings();
  const [method, setMethod] = useState<PaymentMethodId | null>(null);
  const chosen = method ?? payments.enabled[0] ?? null;
  const selected = getPaymentMethod(chosen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function payNow() {
    if (!chosen) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/payments/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ bookingId: booking.id, method: chosen }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not confirm the order.");
      router.push(`/payment/success?booking=${booking.id}`);
    } catch (e) {
      setError(t(e instanceof Error ? e.message : "Could not confirm the order."));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PaymentMethodPicker value={chosen} onChange={setMethod} />
      {selected && (
        <div className="flex items-center gap-4 rounded-2xl border border-brand/40 bg-paper p-4">
          <div className="grid h-14 w-20 shrink-0 place-items-center rounded-xl border border-line bg-paper p-2">
            <PaymentLogo method={selected} box="h-full w-full" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">{t("Paying with")}</p>
            <p className="truncate text-lg font-semibold">{lang === "bn" ? selected.nameBn : selected.name}</p>
          </div>
          <CheckCircle2 className="h-6 w-6 shrink-0 text-brand" />
        </div>
      )}
      {error && <Notice tone="warning">{error}</Notice>}
      <Button variant="accent" size="lg" className="w-full" disabled={busy || !chosen} onClick={payNow}>
        {busy ? <Spinner /> : t("Pay Now · {amount}", { amount: formatBDT(booking.pricing.total) })}
      </Button>
    </div>
  );
}
