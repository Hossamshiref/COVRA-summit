import { venue } from "@/lib/event";
import { NextRequest } from "next/server";
import { Resend } from "resend";
import {
  adminSandbox,
  configuredIntegration,
  verifyPaymobHMAC,
} from "@/lib/paymob";
import { generateQRCodeDataURL } from "@/lib/qr";

// One pre-authorized Paymob sandbox order. Never call the live booking or gate APIs.
export async function POST(req: NextRequest) {
  const [id, reference, expiry, recipient] = (
    process.env.PAYMOB_TEST_ORDER || ""
  )
    .trim()
    .split("|");
  if (
    !adminSandbox ||
    !id ||
    !reference ||
    !recipient ||
    !(Number(expiry) > Date.now())
  )
    return new Response(null, { status: 404 });
  const obj = (await req.json().catch(() => null))?.obj;
  const signature =
    req.nextUrl.searchParams.get("hmac") ||
    req.headers.get("x-paymob-hmac") ||
    "";
  if (!obj || !verifyPaymobHMAC(obj, signature))
    return new Response(null, { status: 401 });
  if (
    !configuredIntegration(obj.integration_id) ||
    String(obj.order?.id) !== id ||
    obj.order?.merchant_order_id !== reference ||
    Number(obj.amount_cents) !== 65000 ||
    obj.currency !== "EGP"
  )
    return new Response(null, { status: 400 });
  if (
    !obj.id ||
    obj.success !== true ||
    obj.pending !== false ||
    obj.error_occured !== false ||
    obj.is_refunded !== false ||
    obj.is_voided !== false ||
    (obj.is_auth && !obj.is_capture)
  )
    return Response.json({ received: true });
  const png = await generateQRCodeDataURL(
    "COVRA TEST ONLY - NOT VALID FOR ENTRY - " + id,
  );
  const { data, error } = await new Resend(
    process.env.RESEND_API_KEY,
  ).emails.send(
    {
      from:
        process.env.RESEND_FROM_EMAIL ||
        "COVRA Summit <tickets@mail.covra.site>",
      to: [recipient],
      subject: "[TEST] COVRA Summit · Paymob payment confirmed",
      html: `<h1>COVRA Summit · TEST</h1><p>Paymob sandbox payment confirmed · 650 EGP</p><p>30 January 2027 · ${venue.label}</p><p>Test QR attached. No money charged. Not valid for admission.</p>`,
      attachments: [
        { filename: "COVRA-TEST-QR.png", content: png.split(",")[1] },
      ],
    },
    { idempotencyKey: "covra-test-" + id },
  );
  console.info(
    "Paymob test receipt",
    data?.id ? "accepted" : "failed",
    error?.name,
  );
  return Response.json(
    { received: !!data?.id },
    { status: data?.id ? 200 : 503 },
  );
}
