import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { initializePaymobPayment } from "@/lib/paymob";
import { createSignedQRPayload } from "@/lib/qr";
import { db } from "@/lib/supabase";
import { sendTicketEmail } from "@/lib/resend";
import { Ticket } from "@/types";
import crypto from "crypto";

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

async function issueTicketsForOrder(order: {
  id: string;
  user_name: string;
  user_email: string;
  user_phone: string;
  job_title: string | null;
  company: string | null;
  standard_count: number;
  premium_count: number;
  total_amount: number;
  payment_status: "pending" | "paid" | "failed";
  paymob_order_id: string | null;
  created_at?: string;
}) {
  const existing = await db.getTicketsByOrderId(order.id);
  if (existing.length > 0) return existing;

  const newTickets: Omit<Ticket, "created_at">[] = [];
  const totalQty = Math.max(
    1,
    (order.standard_count || 0) + (order.premium_count || 0)
  );

  for (let i = 0; i < totalQty; i++) {
    const ticketId = crypto.randomUUID();
    const qrString = createSignedQRPayload(
      ticketId,
      order.id,
      "standard",
      order.user_name
    );
    newTickets.push({
      id: ticketId,
      order_id: order.id,
      ticket_type: "standard",
      qr_code: qrString,
      is_used: false,
      used_at: null,
    });
  }

  const created = await db.createTickets(newTickets);

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const ticketLinks = created.map((t) => ({
    ticketId: t.id,
    type: t.ticket_type,
    url: `${baseUrl}/ticket/${t.id}`,
  }));

  try {
    await sendTicketEmail({
      order: {
        ...order,
        created_at: order.created_at || new Date().toISOString(),
        paymob_order_id: order.paymob_order_id,
      },
      tickets: created,
      ticketLinks,
    });
  } catch (emailErr) {
    console.error("Free/paid ticket email failed:", emailErr);
  }

  return created;
}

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
        return NextResponse.json(
          { error: "Promo code usage limit reached" },
          { status: 400 }
        );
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
      // used_count is increased only when tickets are actually issued (below / webhook)
    }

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
          promo_code: appliedCode,
        },
      ])
      .select()
      .single();

    if (orderError) {
      console.error(orderError);
      return NextResponse.json({ error: orderError.message }, { status: 500 });
    }

    // ===== Free checkout (100% promo or zero total): issue tickets, no Paymob =====
    if (finalAmount === 0) {
      const tickets = await issueTicketsForOrder({
        id: order.id,
        user_name: fullName,
        user_email: email,
        user_phone: phone,
        job_title: jobTitle || null,
        company: company || null,
        standard_count: quantity,
        premium_count: 0,
        total_amount: 0,
        payment_status: "paid",
        paymob_order_id: null,
        created_at: order.created_at,
      });

      // Usage = tickets issued with this promo (not pending orders)
      if (appliedCode && tickets.length > 0) {
        const { data: promoRow } = await supabase
          .from("promo_codes")
          .select("id, used_count")
          .eq("code", appliedCode)
          .maybeSingle();
        if (promoRow) {
          await supabase
            .from("promo_codes")
            .update({
              used_count: (promoRow.used_count || 0) + tickets.length,
            })
            .eq("id", promoRow.id);
        }
      }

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

    // ===== Paid: Paymob or Mock =====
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
  } catch (err: unknown) {
    console.error(err);
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
