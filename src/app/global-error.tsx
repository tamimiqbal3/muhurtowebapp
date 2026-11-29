"use client";

import { useEffect } from "react";
import { isStaleVersionError, reloadOnce } from "@/lib/recover";
import { clearCatalogCaches } from "@/lib/store/catalog";
import { reportClientError } from "@/components/RecoveryBoundary";

// Rendered outside the root layout (no providers), so it reads the language cookie directly.
// Anything that reaches this screen broke the whole page, and the reliable cure is a fresh load of the
// latest version (most often a tab left open across a new deployment) — so we do that once automatically.
export default function GlobalError({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  const bn = typeof document !== "undefined" && /(?:^|;\s*)muhurto_lang=bn/.test(document.cookie);
  useEffect(() => {
    console.error(error);
    reportClientError(error);
    clearCatalogCaches();
    if (isStaleVersionError(error)) reloadOnce();
  }, [error]);
  return (
    <html lang={bn ? "bn" : "en"}>
      <body style={{ fontFamily: "Arial, sans-serif", background: "#f4f7fc", color: "#0a1633", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontFamily: "Arial, sans-serif", fontWeight: 600, fontSize: 22 }}>{bn ? "মুহূর্ত লোড হচ্ছে…" : "Loading MUHURTO…"}</h1>
          <p>{bn ? "না খুললে নিচের বোতাম চাপুন।" : "If it doesn't open, tap the button below."}</p>
          <button onClick={() => window.location.reload()} style={{ marginTop: 16, padding: "10px 22px", borderRadius: 999, border: 0, background: "#015fff", color: "#fff", cursor: "pointer" }}>{bn ? "আবার লোড করুন" : "Reload"}</button>
        </div>
      </body>
    </html>
  );
}
