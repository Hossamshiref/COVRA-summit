import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { bookingId, grant } from "@/lib/access";
import { supabaseAdmin as client, db } from "@/lib/supabase";
import { rateLimit } from "@/lib/rate-limit";
import { deliver, makePasses, notifyOrder } from "@/lib/ticket-issuance";
import { initializePaymobPayment, isPaymobEnabled } from "@/lib/paymob";
import { transfer } from "@/lib/transfer";
import { discardReceipt } from "@/lib/receipts";

const email = z.string().trim().email().max(254).toLowerCase();
const name = z.string().trim().min(2).max(90);
const details = z.object({
  id: z.string().uuid(),
  name,
  email,
  phone: z
    .string()
    .trim()
    .regex(/^(?:01[0125]\d{8}|\+[1-9]\d{7,14})$/),
  job: z.string().trim().max(100).optional(),
  company: z.string().trim().max(100).optional(),
  locale: z.enum(["ar", "en"]).default("en"),
  guests: z
    .array(
      z.object({
        name: name.or(z.literal("")),
        email: email.or(z.literal("")).optional(),
      }),
    )
    .max(10),
  ref: z.string().max(40).nullish(),
  method: z.enum(["instapay", "paymob"]),
});
const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });
export async function POST(req: NextRequest) {
  try {
    if (
      !client ||
      !(
        await rateLimit({
          identifier: "checkout:" + req.headers.get("x-forwarded-for"),
          limit: 12,
          windowMs: 300000,
        })
      ).success
    )
      return fail("busy", 429);
    const form = await req.formData();
    const input = details.safeParse(JSON.parse(String(form.get("booking"))));
    if (!input.success) return fail("details");
    const d = input.data,
      id = bookingId(d.id);
    const ok = (paymentUrl?: string) =>
      grant(
        NextResponse.json({
          orderId: id,
          paymentUrl: paymentUrl || "/order/" + id,
        }),
        "order",
        id,
      );
    if (await db.getOrderById(id)) return ok();
    const { data: h, error } = await client
      .from("seat_holds")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) return fail("retry", 503);
    if (!h || Date.parse(h.expires) <= Date.now()) return fail("expired", 409);
    if (d.guests.length !== h.qty) return fail("details");
    const method = h.amount === 0 ? "free" : d.method;
    if (
      (method === "paymob" && !isPaymobEnabled) ||
      (method === "instapay" &&
        !process.env.INSTAPAY_HANDLE &&
        !process.env.INSTAPAY_LINK)
    )
      return fail("unavailable");
    const referral = d.ref
      ? (
          await client
            .from("referral_links")
            .select("code")
            .eq("code", d.ref.toLowerCase())
            .eq("is_active", true)
            .maybeSingle()
        ).data?.code
      : null;
    const proof = method === "instapay" ? await transfer(form) : null;
    const payload = {
      id,
      user_name: d.name,
      user_email: d.email,
      user_phone: d.phone,
      job_title: d.job || null,
      company: d.company || null,
      // Keep the selected language with the guest data through asynchronous confirmation.
      guests: d.guests.map((guest) => ({ ...guest, locale: d.locale })),
      standard_count: h.qty,
      premium_count: 0,
      total_amount: h.amount,
      payment_method: method,
      promo_code: h.promo,
      referral_code: referral || null,
      ...proof,
    };
    const result = await client.rpc("submit_booking", {
      payload,
      passes: h.amount === 0 ? makePasses(payload) : [],
    });
    if (result.error || !result.data) {
      if (
        !result.error ||
        result.error.code === "23505" ||
        result.error.code === "P0001"
      )
        await discardReceipt(proof?.instapay_receipt_path);
      if (await db.getOrderById(id)) return ok();
      return fail(
        result.error?.code === "23505"
          ? "duplicate"
          : result.error?.message === "expired"
            ? "expired"
            : result.error?.message === "pending"
              ? "pending"
              : "retry",
        409,
      );
    }
    const order = await db.getOrderById(id);
    if (!order) return fail("retry", 503);
    if (method === "instapay") await notifyOrder(order, "receipt");
    if (method === "free")
      await deliver(order, await db.getTicketsByOrderId(id));
    if (method === "paymob") {
      try {
        const payment = await initializePaymobPayment({
          orderId: id,
          amountEgp: h.amount,
          expiresAt: h.expires,
          userName: d.name,
          userEmail: d.email,
          userPhone: d.phone,
        });
        const saved = await client
          .from("orders")
          .update({ paymob_order_id: payment.paymobOrderId })
          .eq("id", id)
          .eq("payment_status", "pending")
          .select("id")
          .single();
        if (saved.error || saved.data?.id !== id) throw Error();
        const session = await client
          .from("paymob_sessions")
          .insert({ order_id: id, checkout_url: payment.checkoutUrl });
        if (session.error) console.warn("Paymob resume unavailable");
        return ok(payment.checkoutUrl);
      } catch {
        await db.updatePendingOrderStatus(id, "failed");
      }
    }
    return ok();
  } catch (e) {
    const reason = e instanceof Error ? e.message : "";
    return ["image", "transfer"].includes(reason)
      ? fail(reason)
      : fail("retry", 503);
  }
}
