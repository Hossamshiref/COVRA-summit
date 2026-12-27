import { randomUUID } from "crypto";
import { createSignedQRPayload } from "./qr";
import { db, supabaseAdmin } from "./supabase";
export { deliver, notifyOrder } from "./booking-mail";
import { deliver } from "./booking-mail";
import { Order, Ticket } from "@/types";
import type { Guest } from "./event";

export function makePasses(
  order: Pick<
    Order,
    "id" | "user_name" | "standard_count" | "premium_count"
  > & { guests?: Guest[] },
) {
  return Array.from(
    { length: Math.max(1, order.standard_count + order.premium_count) },
    (_, i) => {
      const id = randomUUID();
      const guest = order.guests?.[i];
      const name = guest?.name || order.user_name;
      const type = i < order.standard_count ? "standard" : "premium";
      return {
        id,
        guest_name: name,
        guest_email: guest?.email || null,
        ticket_type: type,
        qr_code: createSignedQRPayload(id, order.id, type, name),
      };
    },
  );
}
export async function confirmBooking(order: Order, actor: string, tx?: string) {
  const { data: created, error } = await supabaseAdmin!.rpc("confirm_booking", {
    booking: order.id,
    passes: makePasses(order),
    operator_name: actor,
    tx: tx || null,
  });
  if (error) throw error;
  const tickets = await db.getTicketsByOrderId(order.id);
  const delivery = created
    ? await deliver({ ...order, payment_status: "paid" }, tickets)
    : null;
  return {
    ticketsCount: tickets.length,
    emailed: delivery === null ? null : delivery === "sent",
    queued: delivery === "queued",
  };
}
