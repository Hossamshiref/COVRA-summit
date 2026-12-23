import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { createSignedQRPayload } from "@/lib/qr";
import { db } from "@/lib/supabase";
import { sendTicketEmail } from "@/lib/resend";
import { Order, Ticket } from "@/types";

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

/**
 * Issues tickets idempotently for a paid order, increments promo usage once,
 * and dispatches the ticket email.
 */
export async function issueTicketsAndNotify(
  order: Order & { promo_code?: string | null }
): Promise<Ticket[]> {
  if (order.payment_status !== "paid") {
    throw new Error("Tickets can only be issued for paid orders");
  }
  const existing = await db.getTicketsByOrderId(order.id);
  let ticketsToDeliver: Ticket[] = existing;

  if (existing.length === 0) {
    const newTickets: Omit<Ticket, "created_at">[] = [];
    const standardCount = Math.max(0, Number(order.standard_count || 0));
    const premiumCount = Math.max(0, Number(order.premium_count || 0));

    for (let i = 0; i < standardCount; i++) {
      const ticketId = crypto.randomUUID();
      newTickets.push({
        id: ticketId,
        order_id: order.id,
        ticket_index: i,
        ticket_type: "standard",
        qr_code: createSignedQRPayload(ticketId, order.id, "standard", order.user_name),
        is_used: false,
        used_at: null,
      });
    }

    for (let i = 0; i < premiumCount; i++) {
      const ticketId = crypto.randomUUID();
      newTickets.push({
        id: ticketId,
        order_id: order.id,
        ticket_index: standardCount + i,
        ticket_type: "premium",
        qr_code: createSignedQRPayload(ticketId, order.id, "premium", order.user_name),
        is_used: false,
        used_at: null,
      });
    }

    if (newTickets.length === 0) {
      const ticketId = crypto.randomUUID();
      newTickets.push({
        id: ticketId,
        order_id: order.id,
        ticket_index: 0,
        ticket_type: "standard",
        qr_code: createSignedQRPayload(ticketId, order.id, "standard", order.user_name),
        is_used: false,
        used_at: null,
      });
    }

    const createdTickets = await db.createTickets(newTickets);
    ticketsToDeliver = await db.getTicketsByOrderId(order.id);

    if (order.promo_code && createdTickets.length > 0) {
      try {
        const supabase = getSupabaseAdmin();
        const { error } = await supabase.rpc("increment_promo_usage", {
          p_code: order.promo_code,
          p_count: createdTickets.length,
        });
        if (error) throw error;
      } catch (promoErr) {
        console.error("Promo usage update failed:", promoErr);
      }
    }
  }

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const ticketLinks = ticketsToDeliver.map((t) => ({
    ticketId: t.id,
    type: t.ticket_type,
    url: `${baseUrl}/ticket/${t.id}`,
  }));

  try {
    const delivery = await sendTicketEmail({
      order,
      tickets: ticketsToDeliver,
      ticketLinks,
    });
    if (!delivery.success) console.error("Ticket email failed:", delivery.error);
  } catch (emailErr) {
    console.error("Ticket email failed:", emailErr);
  }

  return ticketsToDeliver;
}
