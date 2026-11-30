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
    <AuthStage eyebrow={t("New to MUHURTO")} title={t("Create your account")} sub={t("Save your plans, book services and track every order in one place.")}>
      <Suspense fallback={null}><AuthForm mode="register" /></Suspense>
    </AuthStage>
  );
}
