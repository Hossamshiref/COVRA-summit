import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { sendNotice } from "@/lib/resend";
import { allowed, privateLink } from "@/lib/access";
import { recordMail } from "@/lib/ticket-issuance";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const limiter = await rateLimit({
      identifier: `send-email:${ip}`,
      limit: 3,
      windowMs: 60000,
    });
    if (!limiter.success) {
      return NextResponse.json(
        { error: "Please wait a minute before requesting another email." },
        { status: 429 },
      );
    }

    const { ticketId } = await req.json();
    if (!ticketId) {
      return NextResponse.json(
        { error: "Ticket ID is required" },
        { status: 400 },
      );
    }

    const ticketWithOrder = await db.getTicketById(ticketId);
    if (!ticketWithOrder || !ticketWithOrder.order) {
      return NextResponse.json(
        { error: "Ticket or order not found" },
        { status: 404 },
      );
    }

    const order = ticketWithOrder.order;
    if (
      order.payment_status !== "paid" ||
      ticketWithOrder.revoked_at ||
      !ticketWithOrder.qr_code?.trim()
    ) {
      return NextResponse.json(
        { error: "This ticket is not active yet." },
        { status: 403 },
      );
    }
    const targetLimit = await rateLimit({
      identifier: `send-email-ticket:${ticketId}`,
      limit: 2,
      windowMs: 15 * 60_000,
    });
    if (!targetLimit.success) {
      return NextResponse.json(
        {
          error:
            "A ticket email was recently requested. Please check your inbox.",
        },
        { status: 429 },
      );
    }

    if (
      !(await allowed(req, "ticket", ticketId)) &&
      !(await allowed(req, "order", order.id))
    )
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const result = await sendNotice(
      ticketWithOrder.guest_email || order.user_email,
      "Your COVRA Summit pass",
      "Keep this pass private.\nاحتفظ بتذكرتك لنفسك.",
      privateLink("ticket", ticketId),
    );
    await recordMail(order.id, "pass", result);
    return NextResponse.json(
      { success: result.success },
      { status: result.success ? 200 : 503 },
    );
  } catch {
    return NextResponse.json({ error: "Try again later." }, { status: 503 });
  }
}
