import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin as serviceClient } from "@/lib/supabase";
import { rateLimit } from "@/lib/rate-limit";
import { summit } from "@/lib/event";

const supabase = serviceClient!;
const unavailable = () =>
  NextResponse.json({ error: "Validation unavailable" }, { status: 503 });

async function reservedUses(code: string, pending: boolean) {
  let total = 0;
  for (let offset = 0; ; offset += 500) {
    const query = pending
      ? supabase
          .from("orders")
          .select("standard_count,premium_count")
          .eq("payment_status", "pending")
          .eq("promo_code", code)
      : supabase
          .from("seat_holds")
          .select("qty")
          .eq("promo", code)
          .gt("expires", new Date().toISOString());
    const { data, error } = await query.order("id").range(offset, offset + 499);
    if (error || !data) throw Error();
    for (const row of data)
      total +=
        "qty" in row
          ? Number(row.qty)
          : Number(row.standard_count) + Number(row.premium_count || 0);
    if (data.length < 500) return total;
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const limiter = await rateLimit({
      identifier: `promo-validate:${ip}`,
      limit: 20,
      windowMs: 60_000,
    });
    if (limiter.unavailable) return unavailable();
    if (!limiter.success) {
      return NextResponse.json(
        { error: "Too many promo attempts. Please wait a minute." },
        { status: 429 },
      );
    }

    const { code, quantity, preview } = await req.json();

    if (typeof code !== "string" || !code.trim() || code.length > 40) {
      return NextResponse.json(
        { error: "Promo code required" },
        { status: 400 },
      );
    }

    const qty = Number(quantity);
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > summit.maxQuantity) {
      return NextResponse.json(
        { error: "Invalid ticket quantity" },
        { status: 400 },
      );
    }
    const amount = qty * summit.price;
    const normalized = code.trim().toUpperCase();

    const { data: promo, error } = await supabase
      .from("promo_codes")
      .select("*")
      .eq("code", normalized)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      return unavailable();
    }

    if (!promo) {
      // A partial code is expected while typing. Keep the legacy response
      // for checkouts that were already open before this deployment.
      if (preview === true) return NextResponse.json({ valid: false });
      return NextResponse.json(
        { error: "Invalid or inactive promo code" },
        { status: 404 },
      );
    }

    if (promo.expires_at && new Date(promo.expires_at) <= new Date()) {
      return NextResponse.json(
        { error: "This promo code has expired" },
        { status: 400 },
      );
    }

    if (promo.max_uses != null) {
      const [pending, held] = await Promise.all([
        reservedUses(normalized, true),
        reservedUses(normalized, false),
      ]);
      const remaining =
        Number(promo.max_uses) - Number(promo.used_count || 0) - pending - held;
      if (remaining <= 0) {
        return NextResponse.json(
          { error: "This promo code has reached its usage limit" },
          { status: 400 },
        );
      }
      if (qty > remaining) {
        return NextResponse.json(
          {
            error: `Only ${remaining} ticket use${
              remaining === 1 ? "" : "s"
            } left on this promo code`,
          },
          { status: 400 },
        );
      }
    }

    let discountAmount = 0;
    if (promo.discount_type === "percentage") {
      discountAmount = Math.round(
        (amount * Number(promo.discount_value)) / 100,
      );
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
  } catch {
    return unavailable();
  }
}
