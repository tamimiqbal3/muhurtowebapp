"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";
import { AuthSubmit } from "../auth/AuthSubmit";
import { announce } from "../auth/authPhase";

/** Admin panel sign-in (shown at /login). After signing in the admin returns to the exact admin page they asked for. */
export function AdminLoginForm() {
  const sp = useSearchParams();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"idle" | "busy" | "error" | "success">("idle");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setPhase("busy");
    announce({ phase: "busy" });
    try {
      const res = await fetch("/api/admin-auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "The username or password is incorrect.");
      const next = sp.get("next") ?? "";
      setPhase("success");
      announce({ phase: "success", title: "Welcome back", sub: "Opening the admin panel…" });
      // Same in-app navigation the admin sign-in always used (no full page reload), after the welcome animation.
      setTimeout(() => { router.replace(/^\/admin(\/[\w-]+)*$/.test(next) ? next : "/admin"); router.refresh(); }, 2400);
    } catch (err) {
      setError((err as Error).message);
      setPhase("error");
      announce({ phase: "error" });
      setTimeout(() => setPhase((p) => (p === "error" ? "idle" : p)), 600);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="auth-stagger w-full">
      <p className="text-center text-xs font-semibold tracking-[0.16em] text-white/55 uppercase">Admin panel</p>
      <label className="mt-4 block"><span className="label">Username</span><input className="field" type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required /></label>
      <label className="mt-4 block"><span className="label">Password</span><input className="field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
      {error && <p className="mt-4 rounded-xl bg-danger/15 px-3 py-2 text-sm text-red-200" role="alert">{error}</p>}
      <div className="mt-6"><AuthSubmit phase={phase} disabled={busy}><Lock className="h-4 w-4" /> Sign in</AuthSubmit></div>
    </form>
  );
}
