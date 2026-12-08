import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { initializePaymobPayment } from "@/lib/paymob";

const TICKET_PRICE = 625;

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
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse({
      ...body,
      quantity: Number(body.quantity),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { fullName, email, phone, jobTitle, company, quantity } = parsed.data;
    const totalAmount = quantity * TICKET_PRICE;

const { data: order, error: orderError } = await supabase
  .from("orders")
  .insert([
    {
      user_name: fullName,
      user_email: email,
      user_phone: phone,
      attendee_name: fullName,
      attendee_email: email,
      attendee_phone: phone,
      job_title: jobTitle || null,
      company: company || null,
      standard_count: quantity,
      premium_count: 0,
      total_amount: totalAmount,
      status: "pending",
    },
  ])
  .select()
  .single();

    if (orderError) {
      console.error("Order insert error:", orderError);
      return NextResponse.json(
        { error: orderError.message || "Failed to create order" },
        { status: 500 }
      );
    }

    const payment = await initializePaymobPayment({
      orderId: order.id,
      amountEgp: totalAmount,
      userName: fullName,
      userEmail: email,
      userPhone: phone,
    });

    return NextResponse.json({
      success: true,
      orderId: order.id,
      totalAmount,
      paymentUrl: payment.iframeUrl,
      isMock: payment.isMock,
    });
  } catch (err: any) {
    console.error("Create order error:", err);
    return NextResponse.json(
      { error: err.message || "Server error" },
      { status: 500 }
    );
  }
}