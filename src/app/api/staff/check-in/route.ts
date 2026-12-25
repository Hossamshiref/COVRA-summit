import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { gateInfo, isStaffAuthenticated } from "@/lib/staff-auth";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  try {
    const authed =
      (await isStaffAuthenticated()) || (await isAdminAuthenticated());
    if (!authed) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { ticketId, gate } = await req.json();
    if (!ticketId) {
      return NextResponse.json({ error: "ticketId required" }, { status: 400 });
    }

    const ticketWithOrder = await db.getTicketById(ticketId);
    if (!ticketWithOrder) {
      return NextResponse.json(
        {
          success: false,
          status: "NOT_FOUND",
          message: "Ticket not found",
        },
        { status: 404 },
      );
    }

    if (
      ticketWithOrder.revoked_at ||
      !ticketWithOrder.order ||
      ticketWithOrder.order.payment_status !== "paid"
    ) {
      return NextResponse.json(
        {
          success: false,
          status: "INVALID",
          message: ticketWithOrder.revoked_at
            ? "Cancelled · تذكرة ملغاة"
            : "Order payment is not confirmed.",
          attendeeName:
            ticketWithOrder.guest_name || ticketWithOrder.order?.user_name,
          ticketType: ticketWithOrder.ticket_type,
          ticketId: ticketWithOrder.id,
        },
        { status: 402 },
      );
    }

    if (ticketWithOrder.is_used) {
      return NextResponse.json(
        {
          success: false,
          status: "ALREADY_USED",
          message: "This guest was already checked in.",
          usedAt: ticketWithOrder.used_at,
          attendeeName:
            ticketWithOrder.guest_name || ticketWithOrder.order?.user_name,
          ticketType: ticketWithOrder.ticket_type,
          ticketId: ticketWithOrder.id,
        },
        { status: 409 },
      );
    }

    const result = await db.markTicketAsUsed(ticketId, await gateInfo(gate));
    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          status: result.alreadyUsed ? "ALREADY_USED" : "ERROR",
          message: result.alreadyUsed
            ? "This guest was already checked in."
            : "Failed to check in",
          usedAt: result.ticket?.used_at,
          attendeeName:
            ticketWithOrder.guest_name || ticketWithOrder.order?.user_name,
          ticketType: ticketWithOrder.ticket_type,
          ticketId,
        },
        { status: result.alreadyUsed ? 409 : 500 },
      );
    }

    return NextResponse.json({
      success: true,
      status: "VERIFIED",
      message: "Check-in confirmed. Welcome to COVRA Summit!",
      attendeeName:
        ticketWithOrder.guest_name || ticketWithOrder.order?.user_name,
      ticketType: ticketWithOrder.ticket_type,
      ticketId,
      verifiedAt: result.ticket?.used_at || new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
