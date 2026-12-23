import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { rateLimit } from "@/lib/rate-limit";
import { sendTicketLookupEmail } from "@/lib/resend";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
  try {
    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json({ error: "Ticket email is temporarily unavailable. Please contact support." }, { status: 503 });
    }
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
    const emailLimit = rateLimit({ identifier: `ticket-lookup-email:${normalized}`, limit: 3, windowMs: 15 * 60_000 });
    if (!emailLimit.success) {
      return NextResponse.json({ success: true });
    }

    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select("id, payment_status, status")
      .eq("user_email", normalized);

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
      return NextResponse.json({ success: true });
    }

    const { data: tickets, error: ticketsError } = await supabase
      .from("tickets")
      .select("id, order_id, ticket_type, is_used, created_at")
      .in("order_id", paidOrderIds)
      .order("created_at", { ascending: true });

    if (ticketsError) {
      return NextResponse.json({ error: ticketsError.message }, { status: 500 });
    }

    try {
      const delivered = await sendTicketLookupEmail(normalized, (tickets || []).map((t) => t.id));
      if (!delivered) throw new Error("Email provider did not accept the message");
    } catch (error) {
      console.error("Ticket lookup email failed:", error);
      return NextResponse.json({ error: "Could not send the ticket email. Please try again shortly." }, { status: 503 });
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
