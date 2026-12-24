import { NextRequest, NextResponse } from "next/server";
import { db, supabaseAdmin } from "@/lib/supabase";
import {
  isPaymobEnabled,
  verifyPaymobHMAC,
  configuredIntegration,
} from "@/lib/paymob";
import { confirmBooking } from "@/lib/ticket-issuance";

export async function POST(req: NextRequest) {
  try {
    if (!isPaymobEnabled) {
      return NextResponse.json(
        { error: "Online payment is not enabled" },
        { status: 503 },
      );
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
        { status: 401 },
      );
    }

    if (!configuredIntegration(transactionObj.integration_id))
      return NextResponse.json(
        { error: "Payment integration mismatch" },
        { status: 400 },
      );
    const orderData = transactionObj.order || {};
    const merchantOrderId =
      orderData.merchant_order_id ||
      transactionObj.merchant_order_id ||
      body.merchant_order_id ||
      body.orderId;

    const yes = (x: unknown) => x === true || x === "true";
    const paymobOrderId = String(orderData.id || "");

    if (!merchantOrderId) {
      return NextResponse.json(
        { error: "Missing merchant order ID" },
        { status: 400 },
      );
    }

    const order = await db.getOrderById(merchantOrderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (
      order.payment_method !== "paymob" ||
      !paymobOrderId ||
      String(order.paymob_order_id || "") !== paymobOrderId
    ) {
      return NextResponse.json(
        { error: "Payment order mismatch" },
        { status: 400 },
      );
    }

    const paidCents = Number(transactionObj.amount_cents);
    const expectedCents = Math.round(Number(order.total_amount || 0) * 100);
    if (
      !Number.isSafeInteger(paidCents) ||
      paidCents !== expectedCents ||
      String(transactionObj.currency || "").toUpperCase() !== "EGP"
    ) {
      return NextResponse.json(
        { error: "Payment amount or currency mismatch" },
        { status: 400 },
      );
    }

    if (order.payment_status === "paid" || yes(transactionObj.pending))
      return NextResponse.json({ received: true });
    // A declined attempt can be retried in the same hosted checkout.
    if (
      !yes(transactionObj.success) ||
      (yes(transactionObj.is_auth) && !yes(transactionObj.is_capture)) ||
      yes(transactionObj.is_refunded) ||
      yes(transactionObj.is_voided) ||
      yes(transactionObj.error_occured) ||
      !transactionObj.id
    ) {
      return NextResponse.json({ received: true });
    }
    if (order.payment_status === "failed") {
      // The seat may already have been resold. Keep evidence, never issue another pass.
      const { error } = await supabaseAdmin!
        .from("orders")
        .update({
          transaction_id: String(transactionObj.id),
          reviewed_by: "paymob-late",
          review_note:
            "Payment received after the reservation closed. Contact support with your reference. Do not pay again.",
        })
        .eq("id", order.id)
        .eq("payment_status", "failed")
        .is("transaction_id", null);
      if (error) throw error;
      return NextResponse.json({ received: true });
    }
    await confirmBooking(order, "paymob", String(transactionObj.id));
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Processing failed" }, { status: 503 });
  }
}
