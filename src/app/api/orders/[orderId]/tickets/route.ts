import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderId: string }> | { orderId: string } }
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

    const order = await db.getOrderById(orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const tickets = await db.getTicketsByOrderId(orderId);

    return NextResponse.json(
      {
        order: {
          id: order.id,
          user_name: order.user_name,
          payment_status: order.payment_status,
          payment_method: order.payment_method || null,
          total_amount: order.total_amount,
        },
        tickets: tickets.map((t) => ({
          id: t.id,
          ticket_type: t.ticket_type,
          is_used: t.is_used,
          used_at: t.used_at,
        })),
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (err: unknown) {
    console.error(err);
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
