import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { supabaseAdmin as db } from "@/lib/supabase";
import { reminderKind, reminderList, type Booking } from "@/lib/reminders";
import { readSchedule } from "@/lib/schedule-server";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
export async function GET(req: NextRequest) {
  const { CRON_SECRET, RESEND_API_KEY, COVRA_REMINDERS_ENABLED } = process.env;
  if (
    COVRA_REMINDERS_ENABLED !== "true" ||
    !CRON_SECRET ||
    req.headers.get("authorization") !== "Bearer " + CRON_SECRET
  )
    return new NextResponse(null, { status: 404 });
  const kind = reminderKind(new Date());
  if (!kind) return new NextResponse(null, { status: 204 });
  if (!db || !RESEND_API_KEY) return new NextResponse(null, { status: 503 });
  const api = new Resend(RESEND_API_KEY);
  let sent = 0,
    failed = 0;
  try {
    const rows: Booking[] = [];
    for (let i = 0; ; i += 250) {
      const { data, error } = await db
        .from("orders")
        .select("id,user_email,guests,tickets!inner(id)")
        .eq("payment_status", "paid")
        .is("tickets.revoked_at", null)
        .eq("tickets.is_used", false)
        .order("id")
        .range(i, i + 249);
      if (error || !data) throw Error();
      rows.push(...data);
      if (data.length < 250) break;
    }
    const messages = reminderList(rows, kind, await readSchedule());
    for (let i = 0; i < messages.length; i += 100) {
      const batch = messages.slice(i, i + 100);
      const { data, error } = await db
        .from("mail_log")
        .upsert(
          batch.map((m) => m.claim),
          { onConflict: "id", ignoreDuplicates: true },
        )
        .select("id");
      if (error || !data) throw Error();
      const claimed = new Set(data.map((r) => r.id));
      const fresh = batch.filter((m) => claimed.has(m.claim.id));
      if (!fresh.length) continue;
      const response = await api.batch.send(
        fresh.map((m) => m.message),
        { idempotencyKey: "covra-" + kind + "-" + fresh[0].claim.id },
      );
      const logs = fresh.map((m, index) => {
        const provider_id = response.data?.data[index]?.id;
        if (provider_id) sent++;
        else failed++;
        return {
          ...m.claim,
          provider_id: provider_id || null,
          state: provider_id ? "accepted" : "failed",
        };
      });
      if ((await db.from("mail_log").upsert(logs, { onConflict: "id" })).error)
        throw Error();
      if (response.error) break;
      await new Promise((resolve) => setTimeout(resolve, 650));
    }
    return NextResponse.json({ sent, failed }, { status: failed ? 502 : 200 });
  } catch {
    return NextResponse.json({ sent, failed }, { status: 503 });
  }
}
