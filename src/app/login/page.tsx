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
    <AuthStage eyebrow={t("Welcome back")} title={t("Sign in to your account")} sub={t("Use your email and password, or continue with Google.")}>
      <Suspense fallback={null}><LoginSwitch /></Suspense>
    </AuthStage>
  );
}
