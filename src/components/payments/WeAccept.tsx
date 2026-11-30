"use client";

import { getPaymentMethod } from "@/data/payments";
import { useSiteSettings } from "../SiteSettingsProvider";
import { useT } from "../i18n/LanguageProvider";
import { PaymentLogo } from "./PaymentLogo";
import { cn } from "@/lib/utils";

/** "We accept": the enabled providers' logos only — no tiles, boxes or backgrounds. */
export function WeAccept({ className, title = true, onDark = false }: { className?: string; title?: boolean; onDark?: boolean }) {
  const t = useT();
  const { payments } = useSiteSettings();
  const methods = payments.enabled.map((id) => getPaymentMethod(id)).filter((m) => m && m.kind !== "bank");
  return (
    <div className={cn("w-full", className)}>
      {title && <p className={cn("mb-4 text-center text-[0.68rem] font-semibold tracking-[0.22em] uppercase", onDark ? "text-paper/55" : "text-muted")}>{t("We accept")}</p>}
      <ul className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-6 gap-y-4" aria-label={t("Accepted payment methods")}>
        {methods.map((m) => (
          <li key={m!.id} className="opacity-90 transition hover:opacity-100">
            <PaymentLogo method={m!} box={cn("h-7 w-[72px] sm:h-8 sm:w-[84px]", onDark && "[&_span]:text-paper/80")} className={onDark ? "drop-shadow-[0_0_1px_rgb(255_255_255/.9)]" : undefined} />
          </li>
        ))}
      </ul>
    </div>
  );
}
