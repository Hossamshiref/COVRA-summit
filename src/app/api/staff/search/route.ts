import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isStaffAuthenticated } from "@/lib/staff-auth";
import { isAdminAuthenticated } from "@/lib/admin-auth";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

function sanitizeFilterInput(raw: string): string {
  // Strip PostgREST filter delimiters and wildcards
  return raw.replace(/[,()%\\*]/g, "").trim();
}

export async function POST(req: NextRequest) {
  try {
    const authed =
      (await isStaffAuthenticated()) || (await isAdminAuthenticated());
    if (!authed) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { query } = await req.json();
    const q = sanitizeFilterInput(String(query || ""));

    if (q.length < 4) {
      return NextResponse.json(
        { error: "Enter at least 4 characters (email or phone)" },
        { status: 400 },
      );
    }

    const { data: orders, error: ordersError } = await supabase
      .from("orders")
      .select("*")
      .or(
        `user_email.ilike.%${q}%,user_phone.ilike.%${q}%,user_name.ilike.%${q}%`,
      )
      .limit(20);

    if (ordersError) {
      return NextResponse.json({ error: ordersError.message }, { status: 500 });
    }

    const { data: matches } = await supabase
      .from("tickets")
      .select("order_id")
      .or(`guest_name.ilike.%${q}%,guest_email.ilike.%${q}%`)
      .limit(20);
    if (matches?.length && orders) {
      const { data: extra } = await supabase
        .from("orders")
        .select("*")
        .in(
          "id",
          matches.map((m) => m.order_id),
        );
      for (const o of extra || [])
        if (!orders.some((other) => other.id === o.id)) orders.push(o);
    }
    if (!orders || orders.length === 0) {
      return NextResponse.json({ results: [] });
    }

    const orderIds = orders.map((o) => o.id);
    const { data: tickets, error: ticketsError } = await supabase
      .from("tickets")
      .select("*")
      .in("order_id", orderIds);

    if (ticketsError) {
      return NextResponse.json(
        { error: ticketsError.message },
        { status: 500 },
      );
    }

    const orderMap = new Map(orders.map((o) => [o.id, o]));

    const results = (tickets || []).map((t) => {
      const order = orderMap.get(t.order_id);
      return {
        ticketId: t.id,
        ticketType: t.ticket_type,
        isUsed: t.is_used,
        usedAt: t.used_at,
        orderId: t.order_id,
        attendeeName: t.guest_name || order?.user_name || "—",
        attendeeEmail: String(t.guest_email || order?.user_email || "").replace(
          /^(.).+@/,
          "$1***@",
        ),
        attendeePhone: "••••" + String(order?.user_phone || "").slice(-4),
        ticketCountOnOrder:
          (order?.standard_count || 0) + (order?.premium_count || 0),
        paymentStatus: order?.payment_status || order?.status || "—",
      };
    });

    return NextResponse.json({ results });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
