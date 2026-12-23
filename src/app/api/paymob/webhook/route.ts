import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isPaymobEnabled, verifyPaymobHMAC } from "@/lib/paymob";
import { issueTicketsAndNotify } from "@/lib/ticket-issuance";
import { Order } from "@/types";

export async function POST(req: NextRequest) {
  try {
    if (!isPaymobEnabled) {
      return NextResponse.json({ error: "Online payment is not enabled" }, { status: 503 });
    }
    const url = new URL(req.url);
    const hmacParam =
      url.searchParams.get("hmac") || req.headers.get("x-paymob-hmac") || "";
    const body = await req.json();

    const transactionObj = body.obj || body;

    if (!verifyPaymobHMAC(transactionObj, hmacParam)) {
      console.warn("Paymob Webhook HMAC verification failed or missing!");
      return NextResponse.json(
        { error: "Invalid or missing HMAC signature" },
        { status: 401 }
      );
    }

    const orderData = transactionObj.order || {};
    const merchantOrderId =
      orderData.merchant_order_id ||
      transactionObj.merchant_order_id ||
      body.merchant_order_id ||
      body.orderId;

    const isSuccess = Boolean(
      transactionObj.success === true ||
        transactionObj.success === "true" ||
        body.success === true
    );

    const paymobOrderId = String(orderData.id || "");

    if (!merchantOrderId) {
      return NextResponse.json(
        { error: "Missing merchant order ID" },
        { status: 400 }
      );
    }

    const order = await db.getOrderById(merchantOrderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.payment_method !== "paymob" || !paymobOrderId ||
        String(order.paymob_order_id || "") !== paymobOrderId) {
      return NextResponse.json({ error: "Payment order mismatch" }, { status: 400 });
    }

    const paidCents = Number(transactionObj.amount_cents);
    const expectedCents = Math.round(Number(order.total_amount || 0) * 100);
    if (!Number.isSafeInteger(paidCents) || paidCents !== expectedCents ||
        String(transactionObj.currency || "").toUpperCase() !== "EGP") {
      return NextResponse.json({ error: "Payment amount or currency mismatch" }, { status: 400 });
    }

    if (order.payment_status === "paid") {
      if ((await db.getTicketsByOrderId(order.id)).length === 0) {
        await issueTicketsAndNotify(order as Order & { promo_code?: string | null });
      }
      return NextResponse.json({ received: true, status: "paid" });
    }
    if (order.payment_status !== "pending") {
      return NextResponse.json({ received: true, status: order.payment_status });
    }

    if (!isSuccess || transactionObj.is_voided || transactionObj.is_refunded) {
      await db.updatePendingOrderStatus(order.id, "failed");
      return NextResponse.json({ received: true, status: "failed" });
    }
    const updatedOrder = await db.updatePendingOrderStatus(order.id, "paid");
    if (!updatedOrder) return NextResponse.json({ received: true, status: "already_processed" });

    const ticketsToDeliver = await issueTicketsAndNotify(
      updatedOrder as Order & { promo_code?: string | null }
    );

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

    return NextResponse.json({
      received: true,
      orderId: order.id,
      status: "paid",
      ticketsCount: ticketsToDeliver.length,
      ticketIds: ticketsToDeliver.map((t) => t.id),
      redirectUrl: `${baseUrl}/order/${order.id}`,
    });
  } catch (error: unknown) {
    console.error("Paymob Webhook error:", error);
    const msg = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
