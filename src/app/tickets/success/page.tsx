import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { initializePaymobPayment } from "@/lib/paymob";

const TICKET_PRICE = 650;

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const schema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(7),
  jobTitle: z.string().optional(),
  company: z.string().optional(),
  quantity: z.number().int().min(1).max(10),
  promoCode: z.string().nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse({
      ...body,
      quantity: Number(body.quantity),
      promoCode: body.promoCode || null,
    });

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }

    const { fullName, email, phone, jobTitle, company, quantity, promoCode } =
      parsed.data;

    const subtotal = quantity * TICKET_PRICE;
    let discountAmount = 0;
    let finalAmount = subtotal;
    let appliedCode: string | null = null;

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
      if (promo.max_uses != null && promo.used_count >= promo.max_uses) {
        return NextResponse.json({ error: "Promo code usage limit reached" }, { status: 400 });
      }

      if (promo.discount_type === "percentage") {
        discountAmount = Math.round((subtotal * Number(promo.discount_value)) / 100);
      } else {
        discountAmount = Math.round(Number(promo.discount_value));
      }
      discountAmount = Math.min(discountAmount, subtotal);
      finalAmount = Math.max(0, subtotal - discountAmount);
      appliedCode = promo.code;

      // زوّد الاستخدام
      await supabase
        .from("promo_codes")
        .update({ used_count: (promo.used_count || 0) + 1 })
        .eq("id", promo.id);
    }

    // مهم: أسماء الأعمدة حسب جدولك (user_name / user_email / ...)
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert([
        {
          user_name: fullName,
          user_email: email,
          user_phone: phone,
          job_title: jobTitle || null,
          company: company || null,
          standard_count: quantity,
          premium_count: 0,
          total_amount: finalAmount,
          payment_status: finalAmount === 0 ? "paid" : "pending",
          status: finalAmount === 0 ? "paid" : "pending",
        },
      ])
      .select()
      .single();

    if (orderError) {
      console.error(orderError);
      return NextResponse.json({ error: orderError.message }, { status: 500 });
    }

    // ===== مجاني: من غير Paymob =====
    if (finalAmount === 0) {
      // هنا لو عندك دالة توليد تذاكر، استدعيها
      // await createTicketsForOrder(order.id)

      return NextResponse.json({
        success: true,
        orderId: order.id,
        totalAmount: 0,
        freeCheckout: true,
        promoCode: appliedCode,
        successUrl: `/tickets/success?orderId=${order.id}`,
      });
    }

    // ===== مدفوع: Paymob أو Mock =====
    const payment = await initializePaymobPayment({
      orderId: order.id,
      amountEgp: finalAmount,
      userName: fullName,
      userEmail: email,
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
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
  }
}