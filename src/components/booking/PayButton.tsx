"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import type { Booking } from "@/lib/types";
import { formatBDT } from "@/lib/format";
import { Button } from "../ui/Button";
import { Notice, Spinner } from "../ui/misc";
import { useLang } from "../i18n/LanguageProvider";
import { useSiteSettings } from "../SiteSettingsProvider";
import { PaymentMethodPicker } from "../payments/PaymentMethodPicker";
import { getPaymentMethod, type PaymentMethodId } from "@/data/payments";

/**
 * Select a method → Confirm payment. The payment is opened directly in the chosen provider (bKash, Nagad,
 * card…), recorded on our server, confirmed with SSLCOMMERZ and shown in the admin panel automatically.
 */
export function PayButton({ booking }: { booking: Booking }) {
  const { t, lang } = useLang();
  const { bankTransfer, payments } = useSiteSettings();
  const [method, setMethod] = useState<PaymentMethodId | null>(null);
  const chosen = method ?? payments.enabled[0] ?? null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isBank = getPaymentMethod(chosen)?.kind === "bank";

  async function pay() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/payments/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ bookingId: booking.id, method: chosen }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error ?? "Could not start payment.");
      window.location.assign(data.url);
    } catch (e) {
      setError(t(e instanceof Error ? e.message : "Could not start payment."));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PaymentMethodPicker value={chosen} onChange={setMethod} />
      {isBank && <Notice tone="info" title={t("Pay by bank transfer")}>{lang === "bn" ? bankTransfer.instructionsBn : bankTransfer.instructions}</Notice>}
      {error && <Notice tone="warning">{error}</Notice>}
      {!isBank && (
        <Button variant="accent" size="lg" className="w-full" disabled={busy || !chosen} onClick={pay}>
          {busy ? <Spinner /> : <><Lock className="h-4 w-4" /> {t("Confirm payment · {amount}", { amount: formatBDT(booking.pricing.total) })}</>}
        </Button>
      )}
      <p className="text-center text-xs text-muted">{t("Secured by SSLCOMMERZ. MUHURTO never sees your card number or wallet PIN.")}</p>
    </div>
  );
}
