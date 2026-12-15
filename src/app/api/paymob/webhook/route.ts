import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { isPaymobConfigured, verifyPaymobHMAC } from "@/lib/paymob";
import { issueTicketsAndNotify } from "@/lib/ticket-issuance";
import { Order } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const hmacParam =
      url.searchParams.get("hmac") || req.headers.get("x-paymob-hmac") || "";
    const body = await req.json();

    const transactionObj = body.obj || body;

    const requireHmac =
      process.env.NODE_ENV === "production" ||
      isPaymobConfigured ||
      Boolean(hmacParam);

    if (requireHmac && !verifyPaymobHMAC(transactionObj, hmacParam)) {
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

    const paymobTxId = String(transactionObj.id || body.transactionId || "");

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

    if (!isSuccess || transactionObj.is_voided || transactionObj.is_refunded) {
      await db.updateOrderStatus(order.id, "failed", paymobTxId);
      return NextResponse.json({ received: true, status: "failed" });
    }

    // Verify paid amount & currency match order total
    const paidCents = Number(transactionObj.amount_cents);
    const expectedCents = Math.round(Number(order.total_amount || 0) * 100);
    if (
      Number.isFinite(paidCents) &&
      expectedCents > 0 &&
      Math.abs(paidCents - expectedCents) > 100
    ) {
      console.error("Paymob amount mismatch:", { paidCents, expectedCents });
      return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });
    }

    if (
      transactionObj.currency &&
      String(transactionObj.currency).toUpperCase() !== "EGP"
    ) {
      return NextResponse.json({ error: "Currency mismatch" }, { status: 400 });
    }

    const updatedOrder =
      (await db.updateOrderStatus(order.id, "paid", paymobTxId)) || order;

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
