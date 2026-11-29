import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/server/auth";
import { handle, readJson } from "@/lib/server/api";
import { placeOrder } from "@/lib/server/payments";
import { str } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Pay Now: confirms the order with the chosen payment method and logs it for the admin panel. */
export const POST = handle(async (req: Request) => {
  const user = await requireApiUser();
  const body = await readJson(req);
  const bookingId = str(body.bookingId, "Booking", { max: 64 });
  const method = str(body.method, "Payment method", { max: 20 });
  const { paymentId } = await placeOrder(bookingId, user, method);
  return NextResponse.json({ ok: true, bookingId, paymentId });
});
