import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { issueTicketsAndNotify } from "@/lib/ticket-issuance";
import { db } from "@/lib/supabase";
import { sendTicketEmail } from "@/lib/resend";
import { Order } from "@/types";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const orderId = req.nextUrl.searchParams.get("orderId");
  if (!orderId) {
    return NextResponse.json({ error: "orderId required" }, { status: 400 });
  }

  const [{ data: order, error: orderErr }, { data: tickets, error: ticketsErr }] =
    await Promise.all([
      supabase.from("orders").select("*").eq("id", orderId).maybeSingle(),
      supabase
        .from("tickets")
        .select("id, ticket_type, is_used, used_at, created_at")
        .eq("order_id", orderId)
        .order("created_at", { ascending: true }),
    ]);

  if (orderErr) return NextResponse.json({ error: orderErr.message }, { status: 500 });
  if (ticketsErr) return NextResponse.json({ error: ticketsErr.message }, { status: 500 });
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  // Compute anti-fraud signals for InstaPay orders
  let duplicateHashCount = 0;
  let duplicateRefCount = 0;
  let sameSenderOtherOrders = 0;

  if (order.instapay_receipt_hash) {
    const { count } = await supabase
      .from("orders")
      .select("*", { count: "exact", head: true })
      .eq("instapay_receipt_hash", order.instapay_receipt_hash)
      .neq("id", orderId);
    duplicateHashCount = count ?? 0;
  }

  if (order.instapay_reference) {
    const { count } = await supabase
      .from("orders")
      .select("*", { count: "exact", head: true })
      .eq("instapay_reference", order.instapay_reference)
      .neq("id", orderId);
    duplicateRefCount = count ?? 0;
  }

  if (order.instapay_sender) {
    const { count } = await supabase
      .from("orders")
      .select("*", { count: "exact", head: true })
      .eq("instapay_sender", order.instapay_sender)
      .neq("id", orderId);
    sameSenderOtherOrders = count ?? 0;
  }

  return NextResponse.json({
    order,
    tickets: tickets || [],
    fraudSignals: {
      duplicateHashCount,
      duplicateRefCount,
      sameSenderOtherOrders,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const orderId = String(body.orderId || "");
    const action = String(body.action || "");

    if (!orderId || !["mark_paid", "mark_failed", "resend_email"].includes(action)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const { data: order, error: fetchErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .maybeSingle();

    if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    if (action === "mark_failed") {
      if (order.payment_status === "paid") {
        return NextResponse.json({ error: "Paid orders cannot be rejected after tickets are issued." }, { status: 409 });
      }
      const { data: rejected, error } = await supabase
        .from("orders")
        .update({ payment_status: "failed", status: "failed" })
        .eq("id", orderId)
        .eq("payment_status", "pending")
        .select("id")
        .maybeSingle();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (!rejected) return NextResponse.json({ error: "Order was already processed." }, { status: 409 });
      return NextResponse.json({ success: true, status: "failed" });
    }

    if (action === "mark_paid") {
      if (order.payment_status === "paid") {
        const existingTickets = await db.getTicketsByOrderId(orderId);
        const tickets = existingTickets.length > 0
          ? existingTickets
          : await issueTicketsAndNotify(order as Order & { promo_code?: string | null });
        return NextResponse.json({ success: true, status: "paid", ticketsCount: tickets.length });
      }
      if (order.payment_status !== "pending") {
        return NextResponse.json({ error: "This order is no longer pending." }, { status: 409 });
      }
      const { data: updated, error } = await supabase
        .from("orders")
        .update({ payment_status: "paid", status: "paid" })
        .eq("id", orderId)
        .eq("payment_status", "pending")
        .select()
        .maybeSingle();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (!updated) return NextResponse.json({ error: "Order was already processed." }, { status: 409 });

      const tickets = await issueTicketsAndNotify(
        updated as Order & { promo_code?: string | null }
      );
      return NextResponse.json({
        success: true,
        status: "paid",
        ticketsCount: tickets.length,
      });
    }

    // resend_email
    const tickets = await db.getTicketsByOrderId(orderId);
    if (tickets.length === 0) {
      return NextResponse.json(
        { error: "No tickets exist for this order yet. Mark it paid first." },
        { status: 400 }
      );
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const result = await sendTicketEmail({
      order: order as Order,
      tickets,
      ticketLinks: tickets.map((t) => ({
        ticketId: t.id,
        type: t.ticket_type,
        url: `${baseUrl}/ticket/${t.id}`,
      })),
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Failed to send email" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
