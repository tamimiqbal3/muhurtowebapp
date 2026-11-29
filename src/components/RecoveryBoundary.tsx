"use client";

import { Component, type ReactNode } from "react";
import { isStaleVersionError, reloadOnce } from "@/lib/recover";
import { clearCatalogCaches } from "@/lib/store/catalog";

/** Sends the technical details to the server log only (Vercel → Logs), never to the screen. */
export function reportClientError(error: unknown) {
  try {
    const e = error as { name?: string; message?: string; stack?: string; digest?: string } | null;
    const body = JSON.stringify({ path: location.pathname, name: e?.name, message: e?.message, digest: e?.digest, stack: e?.stack?.slice(0, 1500) });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/client-error", new Blob([body], { type: "application/json" }));
    else void fetch("/api/client-error", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } });
  } catch {
    /* ignore */
  }
}

const isNextSignal = (error: unknown) => {
  const d = (error as { digest?: unknown } | null)?.digest;
  const m = (error as { message?: unknown } | null)?.message;
  return (typeof d === "string" && /^(NEXT_|BAILOUT_TO_CLIENT_SIDE_RENDERING|DYNAMIC_SERVER_USAGE)/.test(d)) || (typeof m === "string" && /^(NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR_FALLBACK)/.test(m));
};

/**
 * Last line of defence for the whole site: if anything fails while a page loads, the page simply loads
 * again (once). If it still fails, visitors see a calm message with a Reload button — no technical text.
 */
export class RecoveryBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(error: unknown) {
    // Next.js signals (redirect, not found, client-side render bailout) are not failures: pass them on.
    if (isNextSignal(error)) throw error;
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    if (isNextSignal(error)) return;
    console.error(error);
    reportClientError(error);
    // A saved copy from an older version can break a page: drop it, then load fresh from the server.
    clearCatalogCaches();
    if (isStaleVersionError(error)) reloadOnce();
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, textAlign: "center", fontFamily: "Arial, sans-serif", background: "#f4f7fc", color: "#0a1633" }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 600 }}>Loading MUHURTO…</h1>
          <p style={{ marginTop: 8 }}>If the page doesn't open, tap Reload.</p>
          <button onClick={() => window.location.reload()} style={{ marginTop: 16, padding: "10px 22px", borderRadius: 999, border: 0, background: "#015fff", color: "#fff", cursor: "pointer" }}>Reload</button>
        </div>
      </div>
    );
  }
}
