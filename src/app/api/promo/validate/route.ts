import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const { code, subtotal } = await req.json();

    if (!code || typeof code !== "string") {
      return NextResponse.json({ error: "Promo code required" }, { status: 400 });
    }

    const amount = Number(subtotal);
    if (!amount || amount < 0) {
      return NextResponse.json({ error: "Invalid subtotal" }, { status: 400 });
    }

    const normalized = code.trim().toUpperCase();

    const { data: promo, error } = await supabase
      .from("promo_codes")
      .select("*")
      .eq("code", normalized)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!promo) {
      return NextResponse.json({ error: "Invalid or inactive promo code" }, { status: 404 });
    }

    if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
      return NextResponse.json({ error: "This promo code has expired" }, { status: 400 });
    }

    if (promo.max_uses != null && promo.used_count >= promo.max_uses) {
      return NextResponse.json({ error: "This promo code has reached its usage limit" }, { status: 400 });
    }

    let discountAmount = 0;
    if (promo.discount_type === "percentage") {
      discountAmount = Math.round((amount * Number(promo.discount_value)) / 100);
    } else {
      discountAmount = Math.round(Number(promo.discount_value));
    }

    discountAmount = Math.min(discountAmount, amount);
    const finalAmount = Math.max(0, amount - discountAmount);

    return NextResponse.json({
      valid: true,
      code: promo.code,
      discount_type: promo.discount_type,
      discount_value: promo.discount_value,
      discountAmount,
      finalAmount,
      freeCheckout: finalAmount === 0,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
  }
}