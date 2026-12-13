import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { rateLimit } from "@/lib/rate-limit";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const limiter = rateLimit({
      identifier: `ticket-lookup:${ip}`,
      limit: 8,
      windowMs: 60000,
    });
    if (!limiter.success) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const { email } = await req.json();
    const normalized = String(email || "").trim().toLowerCase();
    if (!normalized || !normalized.includes("@")) {
      return NextResponse.json({ error: "Valid email required" }, { status: 400 });
    }

    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select("id, payment_status, status")
      .ilike("user_email", normalized);

    if (ordersError) {
      return NextResponse.json({ error: ordersError.message }, { status: 500 });
    }

    const paidOrderIds = (orders || [])
      .filter((o) => {
        const s = String(o.payment_status || o.status || "").toLowerCase();
        return s === "paid";
      })
      .map((o) => o.id);

    if (paidOrderIds.length === 0) {
      return NextResponse.json({ tickets: [] });
    }

    const { data: tickets, error: ticketsError } = await supabase
      .from("tickets")
      .select("id, order_id, ticket_type, is_used, created_at")
      .in("order_id", paidOrderIds)
      .order("created_at", { ascending: true });

    if (ticketsError) {
      return NextResponse.json({ error: ticketsError.message }, { status: 500 });
    }

    return NextResponse.json({
      tickets: (tickets || []).map((t) => ({
        id: t.id,
        orderId: t.order_id,
        ticketType: t.ticket_type,
        isUsed: t.is_used,
        createdAt: t.created_at,
      })),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
