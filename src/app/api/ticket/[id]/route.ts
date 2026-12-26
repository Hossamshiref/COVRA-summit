import { NextRequest, NextResponse } from "next/server";
import { allowed } from "@/lib/access";
import { db } from "@/lib/supabase";
import { generateQRCodeDataURL } from "@/lib/qr";
import { wallets } from "@/lib/wallets";
export const dynamic = "force-dynamic";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const t = await db.getTicketById(id);
  if (
    !t ||
    !t.order ||
    t.order.payment_status !== "paid" ||
    (!(await allowed(req, "ticket", id)) &&
      !(await allowed(req, "order", t.order_id)))
  )
    return NextResponse.json({ error: "Recover your pass" }, { status: 403 });
  if (t.revoked_at) return new NextResponse(null, { status: 410 });
  if (!t.qr_code?.trim())
    return new NextResponse(null, {
      status: 503,
      headers: { "Cache-Control": "private, no-store" },
    });
  return NextResponse.json(
    {
      id,
      name: t.guest_name || t.order.user_name,
      used: t.is_used,
      qr: await generateQRCodeDataURL(t.qr_code),
      wallets,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export const fetchCache = "force-no-store";
