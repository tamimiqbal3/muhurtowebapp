import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginSwitch } from "@/components/auth/LoginSwitch";
import { AuthStage } from "@/components/auth/AuthStage";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Sign in"), robots: { index: false } };
}

export default async function Page() {
  const { t } = await getT();
  return (
    <AuthStage eyebrow={t("Welcome back to MUHURTO")} title={<>{t("Every moment,")}<br /><em>{t("beautifully planned.")}</em></>} sub={t("Sign in to see your bookings, invoices and event updates — Muhu Bee is keeping everything ready for you.")}>
      <Suspense fallback={null}><LoginSwitch /></Suspense>
    </AuthStage>
  );
}
