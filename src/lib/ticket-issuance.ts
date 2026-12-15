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
        ticket_type: "standard",
        qr_code: createSignedQRPayload(ticketId, order.id, "standard", order.user_name),
        is_used: false,
        used_at: null,
      });
    }

    ticketsToDeliver = await db.createTickets(newTickets);

    if (order.promo_code && ticketsToDeliver.length > 0) {
      try {
        const supabase = getSupabaseAdmin();
        const { data: promoRow } = await supabase
          .from("promo_codes")
          .select("id, used_count")
          .eq("code", order.promo_code)
          .maybeSingle();

        if (promoRow) {
          await supabase
            .from("promo_codes")
            .update({
              used_count: (promoRow.used_count || 0) + ticketsToDeliver.length,
            })
            .eq("id", promoRow.id);
        }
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
    await sendTicketEmail({
      order,
      tickets: ticketsToDeliver,
      ticketLinks,
    });
  } catch (emailErr) {
    console.error("Ticket email failed:", emailErr);
  }

  return ticketsToDeliver;
}
