import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { initializePaymobPayment } from "@/lib/paymob";
import { issueTicketsAndNotify } from "@/lib/ticket-issuance";
import { rateLimit } from "@/lib/rate-limit";
import { Order } from "@/types";

const TICKET_PRICE = 650;

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().min(7).max(30),
  jobTitle: z.string().trim().max(120).optional(),
  company: z.string().trim().max(120).optional(),
  quantity: z.number().int().min(1).max(10),
  promoCode: z.string().trim().max(40).nullable().optional(),
  referralCode: z.string().trim().max(40).nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const limiter = rateLimit({
      identifier: `create-order:${ip}`,
      limit: 12,
      windowMs: 60_000,
    });
    if (!limiter.success) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse({
      ...body,
      quantity: Number(body.quantity),
      promoCode: body.promoCode || null,
      referralCode: body.referralCode || null,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check your registration details and try again." },
        { status: 400 }
      );
    }

    const {
      fullName,
      email,
      phone,
      jobTitle,
      company,
      quantity,
      promoCode,
      referralCode,
    } = parsed.data;

    const subtotal = quantity * TICKET_PRICE;
    let discountAmount = 0;
    let finalAmount = subtotal;
    let appliedCode: string | null = null;
    let appliedReferral: string | null = null;

    // Optional sales referral attribution (no discount)
    if (referralCode) {
      const normalizedRef = referralCode.trim().toLowerCase();
      if (/^[a-z0-9][a-z0-9_-]*$/i.test(normalizedRef)) {
        const { data: refLink } = await supabase
          .from("referral_links")
          .select("code, is_active")
          .eq("code", normalizedRef)
          .maybeSingle();
        // Accept code if it exists (even if later deactivated — historical sales stay attributed)
        // For brand-new visits we only auto-set active codes via /ref/[code], but still
        // store whatever was in session if the link existed at some point.
        if (refLink) {
          appliedReferral = refLink.code;
        } else {
          // Allow unknown codes too so attribution is never lost if admin deletes a link later
          // after the visitor already clicked. Prefer known codes when present.
          appliedReferral = normalizedRef;
        }
      }
    }

    if (promoCode) {
      const normalized = promoCode.trim().toUpperCase();
      const { data: promo } = await supabase
        .from("promo_codes")
        .select("*")
        .eq("code", normalized)
        .eq("is_active", true)
        .maybeSingle();

      if (!promo) {
        return NextResponse.json({ error: "Invalid promo code" }, { status: 400 });
      }
      if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
        return NextResponse.json({ error: "Promo code expired" }, { status: 400 });
      }
      if (promo.max_uses != null) {
        const remaining = Number(promo.max_uses) - Number(promo.used_count || 0);
        if (remaining <= 0) {
          return NextResponse.json(
            { error: "Promo code usage limit reached" },
            { status: 400 }
          );
        }
        if (quantity > remaining) {
          return NextResponse.json(
            {
              error: `This promo code only has ${remaining} ticket use${
                remaining === 1 ? "" : "s"
              } remaining.`,
            },
            { status: 400 }
          );
        }
      }

      if (promo.discount_type === "percentage") {
        discountAmount = Math.round(
          (subtotal * Number(promo.discount_value)) / 100
        );
      } else {
        discountAmount = Math.round(Number(promo.discount_value));
      }
      discountAmount = Math.min(discountAmount, subtotal);
      finalAmount = Math.max(0, subtotal - discountAmount);
      appliedCode = promo.code;
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert([
        {
          user_name: fullName,
          user_email: email.toLowerCase(),
          user_phone: phone,
          job_title: jobTitle || null,
          company: company || null,
          standard_count: quantity,
          premium_count: 0,
          total_amount: finalAmount,
          payment_status: finalAmount === 0 ? "paid" : "pending",
          status: finalAmount === 0 ? "paid" : "pending",
          promo_code: appliedCode,
          referral_code: appliedReferral,
        },
      ])
      .select()
      .single();

    if (orderError) {
      console.error(orderError);
      return NextResponse.json({ error: orderError.message }, { status: 500 });
    }

    // ===== Free checkout (100% promo or zero total): issue tickets immediately =====
    if (finalAmount === 0) {
      const tickets = await issueTicketsAndNotify(
        order as Order & { promo_code?: string | null }
      );

      return NextResponse.json({
        success: true,
        orderId: order.id,
        totalAmount: 0,
        freeCheckout: true,
        promoCode: appliedCode,
        ticketIds: tickets.map((t) => t.id),
        successUrl: `/order/${order.id}`,
        paymentUrl: `/order/${order.id}`,
      });
    }

    // ===== Paid: Paymob or Mock (dev only) =====
    const payment = await initializePaymobPayment({
      orderId: order.id,
      amountEgp: finalAmount,
      userName: fullName,
      userEmail: email.toLowerCase(),
      userPhone: phone,
    });

    if (payment.paymobOrderId) {
      await supabase
        .from("orders")
        .update({ paymob_order_id: payment.paymobOrderId })
        .eq("id", order.id);
    }

    return NextResponse.json({
      success: true,
      orderId: order.id,
      totalAmount: finalAmount,
      paymentUrl: payment.iframeUrl,
      isMock: payment.isMock,
      promoCode: appliedCode,
    });
  } catch (err: unknown) {
    console.error(err);
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
