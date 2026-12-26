import { randomUUID } from "crypto";
import { createSignedQRPayload } from "./qr";
import { db, supabaseAdmin } from "./supabase";
import { sendTicketEmail, sendNotice } from "./resend";
import { Order, Ticket } from "@/types";
import { Guest, reference } from "./event";
import { privateLink } from "./access";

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
export async function deliver(order: Order, tickets: Ticket[]) {
  tickets = tickets.filter((t) => !t.revoked_at && t.qr_code?.trim());
  if (!tickets.length) return false;
  const links = tickets.map((t) => ({
    ticketId: t.id,
    type: t.ticket_type,
    url: privateLink("ticket", t.id),
  }));
  const result = await sendTicketEmail({ order, tickets, ticketLinks: links });
  await recordMail(order.id, "tickets", result);
  let ok = result.success;
  for (const t of tickets) {
    if (t.guest_email && t.guest_email !== order.user_email) {
      const sent = await sendNotice(
        t.guest_email,
        "Your COVRA Summit pass",
        "Your ticket is ready. Keep the link private.\nتذكرتك جاهزة. احتفظ بالرابط لنفسك.",
        privateLink("ticket", t.id),
      );
      await recordMail(order.id, "guest", sent);
      ok = ok && sent.success;
    }
  }
  return ok;
}
export async function recordMail(
  order_id: string,
  kind: string,
  result: { success: boolean; id?: string },
) {
  await supabaseAdmin?.from("mail_log").insert({
    order_id,
    kind,
    state: result.success ? "accepted" : "failed",
    provider_id: result.id,
  });
}
export async function notifyOrder(
  order: Order,
  kind: "receipt" | "rejected" | "replace",
) {
  const text = {
    receipt:
      "We received your InstaPay receipt. Our team will check it within 1–2 hours. Please do not transfer again.",
    rejected:
      "We could not confirm your transfer. Open your order to see the reason and contact support.",
    replace:
      "Please open your order to upload a clearer receipt. No additional payment is needed.",
  };
  const sent = await sendNotice(
    order.user_email,
    "COVRA Summit · " + reference(order.id) + " · " + kind,
    text[kind] +
      "\n" +
      {
        receipt:
          "استلمنا إيصال إنستا باي. الفريق هيراجعه خلال ساعة لساعتين. ما تحوّلش تاني.",
        rejected:
          "مقدرناش نأكد التحويل. افتح طلبك لمعرفة السبب وتواصل مع الدعم.",
        replace: "ارفع إيصال أوضح على نفس الطلب من غير أي تحويل إضافي.",
      }[kind],
    privateLink("order", order.id),
  );
  await recordMail(order.id, kind, sent);
  return sent.success;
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
  const emailed = created
    ? await deliver({ ...order, payment_status: "paid" }, tickets)
    : null;
  return { ticketsCount: tickets.length, emailed };
}
