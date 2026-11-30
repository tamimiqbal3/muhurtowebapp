"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { AuthForm } from "./AuthForm";
import { AdminLoginForm } from "../admin/AdminLoginForm";
import { useT } from "../i18n/LanguageProvider";

/** /login: customer sign-in and admin sign-in on the same page (?as=admin opens the admin form). */
export function LoginSwitch() {
  const sp = useSearchParams();
  const router = useRouter();
  const t = useT();
  const admin = sp.get("as") === "admin";
  const go = (a: boolean) => {
    const q = new URLSearchParams(sp.toString());
    if (a) q.set("as", "admin"); else q.delete("as");
    const s = q.toString();
    router.replace(`/login${s ? `?${s}` : ""}`, { scroll: false });
  };
  return (
    <div className="flex w-full flex-col items-center">
      <div role="tablist" className="auth-role">
        <button role="tab" aria-selected={!admin} onClick={() => go(false)}>{t("Customer")}</button>
        <button role="tab" aria-selected={admin} onClick={() => go(true)}>{t("Admin")}</button>
      </div>
      {admin ? <AdminLoginForm /> : <AuthForm mode="login" />}
    </div>
  );
}
