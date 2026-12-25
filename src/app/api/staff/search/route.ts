import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin as serviceClient } from "@/lib/supabase";
import { isStaffAuthenticated } from "@/lib/staff-auth";
import { isAdminAuthenticated } from "@/lib/admin-auth";

const supabase = serviceClient!;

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

    const ref = /^CV-([a-f0-9]{8})$/i.exec(q)?.[1];
    const queryBuilder = supabase.from("orders").select("*");
    const { data: orders, error: ordersError } = await (
      ref
        ? queryBuilder
            .gte("id", ref + "-0000-0000-0000-000000000000")
            .lte("id", ref + "-ffff-ffff-ffff-ffffffffffff")
        : queryBuilder.or(
            `user_email.ilike.%${q}%,user_phone.ilike.%${q}%,user_name.ilike.%${q}%`,
          )
    ).limit(20);

    if (ordersError) {
      return NextResponse.json(
        { error: "Search unavailable" },
        { status: 500 },
      );
    }

    const { data: matches } = ref
      ? { data: [] }
      : await supabase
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
        { error: "Search unavailable" },
        { status: 500 },
      );
    }

    const orderMap = new Map(orders.map((o) => [o.id, o]));

    const results = (tickets || []).map((t) => {
      const order = orderMap.get(t.order_id);
      return {
        ticketId: t.id,
        passNumber: t.ticket_index == null ? null : Number(t.ticket_index) + 1,
        ticketType: t.ticket_type,
        isUsed: t.is_used || !!t.revoked_at,
        revoked: !!t.revoked_at,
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
  } catch {
    const message = "Search unavailable";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
