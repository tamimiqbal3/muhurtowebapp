import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Browser errors land in the server log (Vercel → Logs) so they can be fixed; nothing is shown to visitors. */
export async function POST(req: Request) {
  try {
    const text = (await req.text()).slice(0, 4000);
    console.error("[client-error]", text);
  } catch {
    /* ignore */
  }
  return new NextResponse(null, { status: 204 });
}
