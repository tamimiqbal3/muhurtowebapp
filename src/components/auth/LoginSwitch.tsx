"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { AuthForm } from "./AuthForm";
import { AdminLoginForm } from "../admin/AdminLoginForm";
import { useT } from "../i18n/LanguageProvider";
import { cn } from "@/lib/utils";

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
    <div className="flex w-full flex-col items-center gap-5">
      <div role="tablist" className="inline-flex rounded-full border border-line bg-paper p-1 text-sm font-semibold">
        <button role="tab" aria-selected={!admin} onClick={() => go(false)} className={cn("rounded-full px-5 py-2 transition", !admin ? "bg-ink text-paper" : "text-ink-soft hover:text-ink")}>{t("Customer")}</button>
        <button role="tab" aria-selected={admin} onClick={() => go(true)} className={cn("rounded-full px-5 py-2 transition", admin ? "bg-ink text-paper" : "text-ink-soft hover:text-ink")}>{t("Admin")}</button>
      </div>
      {admin ? <AdminLoginForm /> : <AuthForm mode="login" />}
    </div>
  );
}
