import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin as serviceClient } from "@/lib/supabase";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { confirmBooking, notifyOrder, deliver } from "@/lib/ticket-issuance";
import { db } from "@/lib/supabase";

import { Order } from "@/types";

const supabase = serviceClient!;

export async function GET(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const orderId = req.nextUrl.searchParams.get("orderId");
  if (!orderId) {
    return NextResponse.json({ error: "orderId required" }, { status: 400 });
  }

  const [
    { data: order, error: orderErr },
    { data: tickets, error: ticketsErr },
  ] = await Promise.all([
    supabase.from("orders").select("*").eq("id", orderId).maybeSingle(),
    supabase
      .from("tickets")
      .select(
        "id, ticket_type, guest_name, revoked_at, scanned_by, gate, is_used, used_at, created_at",
      )
      .eq("order_id", orderId)
      .order("created_at", { ascending: true }),
  ]);

  if (orderErr)
    return NextResponse.json({ error: orderErr.message }, { status: 500 });
  if (ticketsErr)
    return NextResponse.json({ error: ticketsErr.message }, { status: 500 });
  if (!order)
    return NextResponse.json({ error: "Order not found" }, { status: 404 });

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

    if (
      !orderId ||
      ![
        "revoke_refunded",
        "mark_paid",
        "mark_failed",
        "request_replacement",
        "resend_email",
      ].includes(action)
    ) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const { data: order, error: fetchErr } = await supabase
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .maybeSingle();

    if (fetchErr)
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    if (!order)
      return NextResponse.json({ error: "Order not found" }, { status: 404 });

    if (order.payment_method === "paymob" && order.payment_status !== "paid")
      return NextResponse.json(
        { error: "Waiting for verified Paymob confirmation." },
        { status: 409 },
      );
    if (action === "revoke_refunded") {
      if (
        req.headers.get("origin") !==
        new URL(process.env.NEXT_PUBLIC_BASE_URL || req.nextUrl.origin).origin
      )
        return new NextResponse(null, { status: 403 });
      const { data, error } = await supabase.rpc("revoke_refunded_pass", {
        booking: orderId,
        pass_id: String(body.ticketId),
        receipt: String(body.receipt || ""),
      });
      return data === true && !error
        ? NextResponse.json({ success: true })
        : NextResponse.json(
            {
              error:
                "Not revoked. Refresh and verify the ticket and refund reference.",
            },
            { status: 409 },
          );
    }
    if (action === "mark_paid")
      return NextResponse.json({
        success: true,
        ...(await confirmBooking(order, "admin")),
      });
    if (action === "resend_email") {
      const emailed =
        order.payment_status === "paid"
          ? await deliver(order, await db.getTicketsByOrderId(order.id))
          : await notifyOrder(
              order,
              order.payment_status === "failed"
                ? "rejected"
                : order.replacement_requested
                  ? "replace"
                  : "receipt",
            );
      return NextResponse.json(
        {
          success: emailed !== "failed",
          queued: emailed === "queued",
          error: emailed === "failed" ? "Delivery failed" : undefined,
        },
        { status: emailed === "failed" ? 503 : 200 },
      );
    }
    const replace = action === "request_replacement";
    const note = String(body.note || "").trim();
    if (!note || note.length > 400 || order.payment_method !== "instapay")
      return NextResponse.json(
        { error: "Provide a reason (1–400 characters)." },
        { status: 400 },
      );
    const status = replace ? "pending" : "failed";
    const { data, error } = await supabase
      .from("orders")
      .update({
        payment_status: status,
        status,
        replacement_requested: replace,
        review_note: note,
        reviewed_by: "admin",
      })
      .eq("id", orderId)
      .eq("payment_status", "pending")
      .eq("replacement_requested", false)
      .select()
      .maybeSingle();
    if (error || !data)
      return NextResponse.json(
        { error: "Refresh this order before reviewing it." },
        { status: 409 },
      );
    const delivery = await notifyOrder(data, replace ? "replace" : "rejected");
    return NextResponse.json({
      success: true,
      queued: delivery === "queued",
      emailed: delivery === "sent",
    });
  } catch {
    return NextResponse.json(
      { error: "Check the current order and receipt before trying again." },
      { status: 409 },
    );
  }
}
