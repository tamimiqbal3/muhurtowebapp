"use client";

import { useState } from "react";
import { remoteLogos, type PaymentMethod } from "@/data/payments";
import { useSiteSettings } from "../SiteSettingsProvider";
import { useLang } from "../i18n/LanguageProvider";
import { cn } from "@/lib/utils";

/**
 * Shows the provider's official logo: an admin-uploaded file first, then the file in
 * /public/payments, then the provider's own published file (served and cached via /api/logo). If none loads, the provider's
 * name is shown as plain text — a logo is never redrawn or approximated.
 */
export function PaymentLogo({ method, className, size = "md", fallback = "name", box }: { method: PaymentMethod; className?: string; size?: "sm" | "md" | "lg"; fallback?: "name" | "none"; /** Fixed frame (e.g. "h-8 w-20"): the logo is scaled to fit inside it, centred, never stretched. */ box?: string }) {
  const { payments } = useSiteSettings();
  const { lang } = useLang();
  // Admin upload first, then a file in /public/payments (only if it exists), then the cached copy we serve
  // from our own domain — one fast request instead of a chain of slow third-party fallbacks.
  const sources = [
    payments.logos[method.id],
    ...method.logo.filter((u) => u.startsWith("/")),
    remoteLogos(method).length ? `/api/logo/${method.id}` : undefined,
  ].filter(Boolean) as string[];
  const [idx, setIdx] = useState(0);
  const src = sources[idx];
  const h = size === "sm" ? "h-6" : size === "lg" ? "h-10" : "h-8";
  if (box) {
    return (
      <span className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden", box)}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={method.name} title={method.name} decoding="async" referrerPolicy="no-referrer" className={cn("block h-full w-full object-contain object-center", className)} onError={() => setIdx((i) => i + 1)} />
        ) : fallback === "name" ? (
          <span className="truncate text-[0.72rem] font-semibold text-ink-soft" title={method.name}>{lang === "bn" ? method.nameBn : method.name}</span>
        ) : null}
      </span>
    );
  }
  if (!src) {
    if (fallback === "none") return null;
    return <span className={cn("inline-flex items-center whitespace-nowrap text-[0.72rem] font-semibold text-ink-soft", h, className)} title={method.name}>{lang === "bn" ? method.nameBn : method.name}</span>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={method.name} title={method.name} decoding="async" width={120} height={40} referrerPolicy="no-referrer" className={cn("w-auto max-w-[120px] object-contain", h, className)} onError={() => setIdx((i) => i + 1)} />
  );
}
