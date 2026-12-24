import { NextRequest } from "next/server";
import {
  configuredIntegration,
  showPaymobPreview,
  verifyPaymobHMAC,
} from "@/lib/paymob";

export async function POST(req: NextRequest) {
  if (!showPaymobPreview) return new Response(null, { status: 404 });
  const obj = (await req.json().catch(() => null))?.obj;
  if (
    !obj ||
    !configuredIntegration(obj.integration_id) ||
    !verifyPaymobHMAC(
      obj,
      req.nextUrl.searchParams.get("hmac") ||
        req.headers.get("x-paymob-hmac") ||
        "",
    )
  )
    return new Response(null, { status: 401 });
  // Acknowledge only. A sandbox callback cannot create an admission.
  return Response.json({ received: true });
}
