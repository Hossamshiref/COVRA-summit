import { NextRequest, NextResponse } from "next/server";
import { allowed } from "@/lib/access";
import { supabaseAdmin as db } from "@/lib/supabase";
import { isPaymobEnabled } from "@/lib/paymob";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orderId: string }> },
) {
  const { orderId } = await context.params;
  if (
    !db ||
    !isPaymobEnabled ||
    req.headers.get("origin") !==
      new URL(process.env.NEXT_PUBLIC_BASE_URL || req.nextUrl.origin).origin ||
    !(await allowed(req, "order", orderId))
  )
    return new NextResponse(null, { status: 403 });
  const { data, error } = await db.rpc("resume_paymob", { booking: orderId });
  if (error) return new NextResponse(null, { status: 503 });
  if (data?.wait)
    return new NextResponse(null, {
      status: 429,
      headers: { "Retry-After": String(data.wait) },
    });
  if (!data?.url) return new NextResponse(null, { status: 409 });
  const u = new URL(data.url);
  if (
    u.origin !== "https://accept.paymob.com" ||
    u.pathname !== "/unifiedcheckout/" ||
    u.searchParams.get("publicKey") !== process.env.PAYMOB_PUBLIC_KEY?.trim()
  )
    return new NextResponse(null, { status: 409 });
  return NextResponse.json(
    { url: u.href },
    { headers: { "Cache-Control": "private,no-store" } },
  );
}
