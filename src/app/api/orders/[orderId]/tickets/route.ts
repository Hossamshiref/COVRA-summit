import { NextRequest, NextResponse } from "next/server";
import { allowed } from "@/lib/access";
import { db, supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

async function readOrder(id: string) {
  if (!supabaseAdmin) {
    const order = await db.getOrderById(id);
    return order && { ...order, tickets: await db.getTicketsByOrderId(id) };
  }

  // Read the payment and its tickets from the same database snapshot.
  const { data, error } = await supabaseAdmin
    .from("orders")
    .select(
      "id,user_name,payment_status,payment_method,total_amount,standard_count,premium_count,created_at,review_note,replacement_requested,tickets(id,guest_name,ticket_type,is_used,used_at)",
    )
    .eq("id", id)
    .order("ticket_index", { referencedTable: "tickets", ascending: true })
    .order("id", { referencedTable: "tickets", ascending: true })
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderId: string }> | { orderId: string } },
) {
  try {
    const rawParams = context.params;
    const params =
      typeof (rawParams as Promise<{ orderId: string }>).then === "function"
        ? await (rawParams as Promise<{ orderId: string }>)
        : (rawParams as { orderId: string });

    const orderId = params.orderId;
    if (!orderId) {
      return NextResponse.json({ error: "orderId required" }, { status: 400 });
    }

    if (!(await allowed(_req, "order", orderId)))
      return NextResponse.json(
        { error: "Recover your order" },
        { status: 403 },
      );
    const order = await readOrder(orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const tickets = order.payment_status === "paid" ? order.tickets : [];

    return NextResponse.json(
      {
        order: {
          id: order.id,
          user_name: order.user_name,
          created_at: order.created_at,
          review_note: order.review_note,
          replacement_requested: order.replacement_requested,
          payment_status: order.payment_status,
          payment_method: order.payment_method || null,
          total_amount: order.total_amount,
          ticket_count: Math.max(1, order.standard_count + order.premium_count),
        },
        tickets: tickets.map((t) => ({
          id: t.id,
          guest_name: t.guest_name,
          ticket_type: t.ticket_type,
          is_used: t.is_used,
          used_at: t.used_at,
        })),
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      },
    );
  } catch (err: unknown) {
    console.error("Order status unavailable", err);
    return NextResponse.json(
      { error: "Could not refresh your order." },
      { status: 503 },
    );
  }
}
