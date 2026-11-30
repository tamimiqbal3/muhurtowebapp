import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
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
    <div className="auth-dark grid h-dvh overflow-hidden bg-[#061334] text-paper lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden lg:block">
        <AuthVisual kicker="MUHURTO" headline={t("Plan, book and manage your event in one place.")}
          cards={[
            { title: t("Booking confirmed"), detail: t("Your agent will contact you shortly") },
            { title: t("Invoice issued"), detail: t("Available in your dashboard anytime") },
            { title: t("Secure sign-in"), detail: t("Your details stay private") },
          ]} />
      </aside>
      <div className="flex h-dvh flex-col overflow-y-auto border-white/10 bg-[linear-gradient(180deg,#081a45,#061334)] lg:border-l">
        <header className="flex items-center justify-between px-5 py-4 sm:px-8">
          <Logo lang={lang} light />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-paper/70 hover:text-paper"><ArrowLeft className="h-4 w-4" /> {t("Back to home")}</Link>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-6 sm:px-8">
          <div className="mb-2 h-36 w-full lg:hidden"><AuthVisual compact /></div>
          <AuthCard eyebrow={eyebrow} title={title} sub={sub}>{children}</AuthCard>
        </div>
        <p className="px-5 pb-5 text-center text-xs text-paper/45 sm:px-8">© {new Date().getFullYear()} MUHURTO · <Link href="/privacy" className="hover:text-paper">{t("Privacy")}</Link> · <Link href="/terms" className="hover:text-paper">{t("Terms")}</Link></p>
      </div>
    </div>
  );
}
