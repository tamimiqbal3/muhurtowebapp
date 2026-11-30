import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { IMG } from "@/data/images";
import { getT } from "@/lib/i18n/server";
import { Logo } from "@/components/layout/Logo";
import { AuthVisual } from "./AuthVisual";
import { AuthCard } from "./AuthCard";

/**
 * Full-screen sign-in / sign-up: the 3D photo panel on the left (large screens) and the form column on the
 * right, each exactly one screen tall — the form column scrolls on its own only if a phone is very short.
 */
export async function AuthStage({ eyebrow, title, sub, children }: { eyebrow: string; title: ReactNode; sub: string; children: ReactNode }) {
  const { t, lang } = await getT();
  return (
    <div className="grid h-dvh overflow-hidden bg-ivory lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden lg:block">
        <AuthVisual src={IMG.wStageArch.src} alt={IMG.wStageArch.alt} kicker="MUHURTO" headline={t("Plan, book and manage your event in one place.")}
          cards={[
            { title: t("Booking confirmed"), detail: t("Your agent will contact you shortly") },
            { title: t("Invoice issued"), detail: t("Available in your dashboard anytime") },
            { title: t("Secure sign-in"), detail: t("Your details stay private") },
          ]} />
      </aside>
      <div className="flex h-dvh flex-col overflow-y-auto">
        <header className="flex items-center justify-between px-5 py-4 sm:px-8">
          <Logo lang={lang} />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="h-4 w-4" /> {t("Back to home")}</Link>
        </header>
        <div className="flex flex-1 items-center justify-center px-5 py-6 sm:px-8">
          <AuthCard eyebrow={eyebrow} title={title} sub={sub}>{children}</AuthCard>
        </div>
        <p className="px-5 pb-5 text-center text-xs text-muted sm:px-8">© {new Date().getFullYear()} MUHURTO · <Link href="/privacy" className="hover:text-ink">{t("Privacy")}</Link> · <Link href="/terms" className="hover:text-ink">{t("Terms")}</Link></p>
      </div>
    </div>
  );
}
