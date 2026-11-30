import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthStage } from "@/components/auth/AuthStage";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Create account"), robots: { index: false } };
}

export default async function Page() {
  const { t } = await getT();
  return (
    <AuthStage eyebrow={t("Start planning with MUHURTO")} title={<>{t("Every moment,")}<br /><em>{t("beautifully planned.")}</em></>} sub={t("Create your account to save plans, book services and follow every step of your event with Muhu Bee.")}>
      <Suspense fallback={null}><AuthForm mode="register" /></Suspense>
    </AuthStage>
  );
}
