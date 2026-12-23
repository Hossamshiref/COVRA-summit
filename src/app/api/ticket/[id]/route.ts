import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { generateQRCodeDataURL } from "@/lib/qr";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    if (!id) {
      return NextResponse.json({ error: "Ticket ID is required" }, { status: 400 });
    }

    const ticketWithOrder = await db.getTicketById(id);
    if (!ticketWithOrder) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    if (!ticketWithOrder.order || ticketWithOrder.order.payment_status !== "paid") {
      return NextResponse.json(
        { error: "This ticket is not active yet because payment is pending." },
        { status: 403 }
      );
    }

    const qrDataUrl = await generateQRCodeDataURL(ticketWithOrder.qr_code);

    return NextResponse.json({
      ticket: {
        id: ticketWithOrder.id,
        orderId: ticketWithOrder.order_id,
        ticketType: ticketWithOrder.ticket_type,
        isUsed: ticketWithOrder.is_used,
        usedAt: ticketWithOrder.used_at,
        createdAt: ticketWithOrder.created_at,
        qrPayload: ticketWithOrder.qr_code,
        qrDataUrl,
      },
      order: ticketWithOrder.order
        ? {
            id: ticketWithOrder.order.id,
            userName: ticketWithOrder.order.user_name,
            userEmailMasked: maskEmail(ticketWithOrder.order.user_email),
            standardCount: ticketWithOrder.order.standard_count,
            premiumCount: ticketWithOrder.order.premium_count,
            totalAmount: ticketWithOrder.order.total_amount,
            paymentStatus: ticketWithOrder.order.payment_status,
          }
        : null,
      event: {
        name: "COVRA Summit",
        tagline: "Technology · Business · Entrepreneurship",
        venue: "Creativa Innovation Hub",
        location: "Dokki, Giza, Egypt",
        date: "30 January 2027",
        time: "Doors open 9:00 AM · Event starts 10:00 AM (Cairo time)",
      },
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error: unknown) {
    console.error("Get ticket error:", error);
    const msg = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
