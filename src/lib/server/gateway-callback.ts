import "server-only";
import { NextResponse } from "next/server";
import { SITE_URL } from "../config";

export async function readGatewayForm(req: Request): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  try {
    const form = await req.formData();
    form.forEach((v, k) => {
      if (typeof v === "string") out[k] = v;
    });
  } catch {
    const url = new URL(req.url);
    url.searchParams.forEach((v, k) => (out[k] = v));
  }
  return out;
}

/** 303 so the browser follows the gateway's POST with a GET, back to the domain the customer paid on. */
export function redirectTo(path: string, req?: Request) {
  const origin = req ? new URL(req.url).origin : SITE_URL;
  return NextResponse.redirect(`${origin}${path}`, 303);
}
