import { NextRequest } from "next/server";
import { initializePaymobPayment, showPaymobPreview } from "@/lib/paymob";
import { rateLimit } from "@/lib/rate-limit";
import { summit } from "@/lib/event";

// Sandbox only. No booking, personal details, receipt or pass is created.
export async function POST(req: NextRequest) {
  if (
    !showPaymobPreview ||
    req.headers.get("origin") !== "https://summit.covra.site"
  )
    return new Response(null, { status: 403 });
  const { success } = await rateLimit({
    identifier: "sandbox:" + req.headers.get("x-forwarded-for"),
    limit: 5,
    windowMs: 600000,
  });
  if (!success) return new Response(null, { status: 429 });
  const amount = (await req.json().catch(() => null))?.amount;
  if (
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > summit.price * summit.maxQuantity
  )
    return new Response(null, { status: 400 });
  try {
    const payment = await initializePaymobPayment({
      sandbox: true,
      orderId: crypto.randomUUID(),
      amountEgp: amount,
      userName: "COVRA Test",
      userEmail: "buyer@example.com",
      userPhone: "01000000000",
    });
    return Response.json(
      { url: payment.checkoutUrl },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return new Response(null, { status: 502 });
  }
}
