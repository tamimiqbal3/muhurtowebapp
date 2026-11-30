import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { Logo } from "@/components/layout/Logo";
import { AuthCard } from "./AuthCard";
import { AuthVisual } from "./AuthVisual";

// rising pollen: [left %, size px, rise s, delay s] — fixed so server and browser match
const POLLEN: [number, number, number, number][] = [
  [5, 3, 16, 0], [13, 4, 13, 4], [22, 3, 18, 7], [33, 4, 15, 2], [44, 3, 19, 9], [56, 4, 14, 5],
  [67, 3, 17, 1], [76, 4, 13, 6], [85, 3, 18, 3], [94, 4, 15, 8],
];

/**
 * Full-screen sign-in / sign-up: one centred card on MUHURTO night blue. The background moves slowly and
 * evenly (soft aurora light, drifting honeycomb, rising pollen); all attention is on the animated card.
 */
export async function AuthStage({ eyebrow, title, sub, children }: { eyebrow: string; title: ReactNode; sub: string; children: ReactNode }) {
  const { t, lang } = await getT();
  return (
    <div className="auth-dark relative h-dvh overflow-hidden bg-[#061334] text-paper">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <span className="auth-aurora a1" /><span className="auth-aurora a2" /><span className="auth-aurora a3" />
        <div className="auth-comb absolute -inset-16" />
        {POLLEN.map((p, i) => (
          <span key={i} className="auth-pollen" style={{ left: `${p[0]}%`, width: p[1], height: p[1], animationDuration: `${p[2]}s`, animationDelay: `${p[3]}s` }} />
        ))}
      </div>
      <div className="relative z-10 flex h-dvh flex-col overflow-y-auto">
        <header className="flex items-center justify-between px-5 py-4 sm:px-8">
          <Logo lang={lang} light />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-paper/70 hover:text-paper"><ArrowLeft className="h-4 w-4" /> {t("Back to home")}</Link>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-4 sm:px-8">
          <AuthCard eyebrow={eyebrow} title={title} sub={sub}>{children}</AuthCard>
          {/* Muhu Bee hovers below the card */}
          <div className="mt-2 h-28 w-full max-w-[440px]"><AuthVisual compact /></div>
        </div>
        <p className="px-5 pb-4 text-center text-xs text-paper/45 sm:px-8">© {new Date().getFullYear()} MUHURTO · <Link href="/privacy" className="hover:text-paper">{t("Privacy")}</Link> · <Link href="/terms" className="hover:text-paper">{t("Terms")}</Link></p>
      </div>
    </div>
  );
}
