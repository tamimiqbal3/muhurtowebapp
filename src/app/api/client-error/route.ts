import { NextResponse } from "next/server";
import { adminRtdb, isAdminConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

const PATH = "diagnostics/clientErrors";
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");

/**
 * Browser errors are kept (last 30) so they can be found and fixed; nothing is ever shown to visitors.
 * Only the error text, the page path and the browser name are stored — no personal data.
 */
export async function POST(req: Request) {
  try {
    const raw = JSON.parse((await req.text()).slice(0, 6000) || "{}") as Record<string, unknown>;
    const entry = {
      at: new Date().toISOString(),
      path: clip(raw.path, 200),
      name: clip(raw.name, 80),
      message: clip(raw.message, 600),
      digest: clip(raw.digest, 80),
      stack: clip(raw.stack, 1500),
      ua: (req.headers.get("user-agent") ?? "").slice(0, 160),
    };
    console.error("[client-error]", JSON.stringify(entry));
    if (isAdminConfigured()) {
      const db = await adminRtdb();
      await db.ref(PATH).push(entry);
      const snap = await db.ref(PATH).orderByKey().once("value");
      const keys = Object.keys(snap.val() ?? {});
      if (keys.length > 30) await Promise.all(keys.slice(0, keys.length - 30).map((k) => db.ref(`${PATH}/${k}`).remove()));
    }
  } catch {
    /* ignore */
  }
  return new NextResponse(null, { status: 204 });
}

/** Latest browser errors (error text and page only), newest first. */
export async function GET() {
  try {
    if (!isAdminConfigured()) return NextResponse.json({ errors: [] });
    const db = await adminRtdb();
    const snap = await db.ref(PATH).orderByKey().limitToLast(30).once("value");
    const errors = Object.values((snap.val() ?? {}) as Record<string, unknown>).reverse();
    return NextResponse.json({ errors }, { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  } catch {
    return NextResponse.json({ errors: [] });
  }
}
