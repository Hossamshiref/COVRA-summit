import { randomUUID } from "node:crypto";
import { send } from "@vercel/queue";
import { db, supabaseAdmin } from "./supabase";
import { sendNotice, sendTicketEmail } from "./resend";
import type { Delivery } from "./mail-transport";
import { privateLink } from "./access";
import { reference } from "./event";
import type { Order, Ticket } from "@/types";

type Notice = "receipt" | "replace" | "rejected";
type Job = { id: string; order_id: string; kind: string };
type Outcome = "sent" | "queued" | "failed" | "obsolete";
const log = () => supabaseAdmin!.from("mail_log");
const active = (ticket: Ticket) =>
  !ticket.revoked_at && !!ticket.qr_code?.trim();

async function sendOrderNotice(order: Order, kind: Notice) {
  const text = {
    receipt:
      "We received your InstaPay receipt. Our team will check it within 1–2 hours. Please do not transfer again.",
    rejected:
      "We could not confirm your transfer. Open your order to see the reason and contact support.",
    replace:
      "Please open your order to upload a clearer receipt. No additional payment is needed.",
  };
  return sendNotice(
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
}

// Rebuild private links at delivery time. No address, URL or bearer token in a job.
async function dispatch(
  kind: string,
  order: Order,
  tickets: Ticket[],
): Promise<Delivery | null> {
  if (kind === "receipt" || kind === "replace" || kind === "rejected") {
    if (order.payment_method !== "instapay" || order.payment_status === "paid")
      return null;
    const current =
      order.payment_status === "failed"
        ? "rejected"
        : order.replacement_requested
          ? "replace"
          : "receipt";
    return current === kind ? sendOrderNotice(order, kind) : null;
  }
  if (order.payment_status !== "paid") return null;
  const valid = tickets.filter(active);
  if (!valid.length) return null;
  if (kind === "tickets") {
    return sendTicketEmail({
      order,
      tickets: valid,
      ticketLinks: valid.map((t) => ({
        ticketId: t.id,
        type: t.ticket_type,
        url: privateLink("ticket", t.id),
      })),
    });
  }
  const [type, id] = kind.split(":");
  const pass = valid.find((t) => t.id === id);
  if (!pass || !["guest", "pass"].includes(type)) return null;
  if (
    type === "guest" &&
    (!pass.guest_email || pass.guest_email === order.user_email)
  )
    return null;
  return sendNotice(
    pass.guest_email || order.user_email,
    "Your COVRA Summit pass",
    "Your ticket is ready. Keep the link private.\nتذكرتك جاهزة. احتفظ بالرابط لنفسك.",
    privateLink("ticket", pass.id),
  );
}

// The queue carries a wake-up only. Supabase owns the backlog even if a wake expires.
export async function wakeMail(delaySeconds = 120, continuation = "") {
  if (process.env.VERCEL_ENV !== "production") return;
  const bucket = Math.floor(Date.now() / 30000);
  await send(
    "booking-mail",
    { wake: true },
    {
      delaySeconds,
      retentionSeconds: 604800,
      idempotencyKey:
        "booking-mail-" + delaySeconds + "-" + bucket + "-" + continuation,
    },
  );
}

async function attempt(
  job: Job,
  order: Order | null,
  tickets: Ticket[],
): Promise<Outcome> {
  const lease = "sending:" + Date.now();
  const lock = await log()
    .update({ state: lease })
    .eq("id", job.id)
    .eq("state", "waiting")
    .select("id");
  if (lock.error) throw Error("Cannot claim email");
  if (!lock.data?.length) return "obsolete";
  let result: Delivery | null;
  try {
    result = order ? await dispatch(job.kind, order, tickets) : null;
  } catch {
    // Delivery may have occurred. Do not automatically send a second copy.
    result = { success: false, error: "Unknown delivery state" };
  }
  const state = !result
    ? "obsolete"
    : result.success
      ? "accepted"
      : result.retryable
        ? "waiting"
        : "failed";
  const saved = await log()
    .update({
      state,
      ...(state === "waiting" ? {} : { provider_id: result?.id || null }),
    })
    .eq("id", job.id)
    .eq("state", lease);
  if (saved.error) throw Error("Cannot save mail status");
  return state === "accepted" ? "sent" : state === "waiting" ? "queued" : state;
}

async function submit(
  order: Order,
  tickets: Ticket[],
  kinds: string[],
): Promise<Outcome> {
  if (!kinds.length) return "failed";
  try {
    // A unique provider_id reserves each pending recipient until we learn the real provider ID.
    const backlog = await log().select("id").eq("state", "waiting").limit(1);
    if (backlog.error) throw Error("Cannot read mail queue");
    const jobs = kinds.map((kind) => ({
      id: randomUUID(),
      order_id: order.id,
      kind,
      state: "waiting",
      provider_id: "pending:" + order.id + ":" + kind,
    }));
    const insert = await log()
      .upsert(jobs, { onConflict: "provider_id", ignoreDuplicates: true })
      .select("id,order_id,kind");
    if (insert.error) throw Error("Cannot reserve mail");
    // Schedule before network I/O so a function timeout cannot strand unsent guests.
    let scheduled = false;
    try {
      await wakeMail();
      scheduled = true;
    } catch {
      console.warn("Booking mail wake delayed");
    }
    if (backlog.data?.length && scheduled) return "queued";
    let outcome: Outcome =
      insert.data.length === jobs.length ? "sent" : "queued";
    for (const job of insert.data) {
      const status = await attempt(job, order, tickets);
      if (status === "failed") outcome = "failed";
      if (status === "queued")
        return outcome === "failed" ? "failed" : "queued";
    }
    return outcome;
  } catch {
    console.error("Check booking mail log");
    return "failed";
  }
}

export function deliver(order: Order, tickets: Ticket[]) {
  const valid = tickets.filter(active);
  return submit(
    order,
    valid,
    valid.length
      ? [
          "tickets",
          ...valid
            .filter((t) => t.guest_email && t.guest_email !== order.user_email)
            .map((t) => "guest:" + t.id),
        ]
      : [],
  );
}
export function notifyOrder(order: Order, kind: Notice) {
  return submit(order, [], [kind]);
}
export function resendPass(order: Order, ticket: Ticket) {
  return submit(order, [ticket], ["pass:" + ticket.id]);
}

export async function drainMail() {
  const started = Date.now();
  // Timed-out deliveries need human review because SMTP may already have accepted them.
  const stale = await log()
    .update({ state: "failed", provider_id: null })
    .like("state", "sending:%")
    .lt("state", "sending:" + (started - 600000));
  if (stale.error) throw Error("Cannot check interrupted mail");
  const batch = await log()
    .select("id,order_id,kind")
    .eq("state", "waiting")
    .order("created_at")
    .order("id")
    .limit(13);
  if (batch.error) throw Error("Cannot read booking queue");
  let processed = 0;
  for (const job of batch.data.slice(0, 12)) {
    if (Date.now() - started > 45000) break;
    const order = await db.getOrderById(job.order_id);
    const tickets =
      order?.payment_status === "paid"
        ? await db.getTicketsByOrderId(order.id)
        : [];
    const status = await attempt(job, order, tickets);
    if (status === "queued") {
      await wakeMail(120);
      return;
    }
    processed++;
  }
  if (processed < batch.data.length)
    await wakeMail(5, batch.data[processed].id);
}
