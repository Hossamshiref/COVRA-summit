import { wakeMail } from "@/lib/booking-mail";
import { mailReady, sendPulseReady } from "@/lib/mail-transport";
import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { supabaseAdmin as db } from "@/lib/supabase";
import { Resend } from "resend";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!(await isAdminAuthenticated()))
    return new NextResponse(null, { status: 401 });
  const [stats, activity, mail, failures, gates, pending, browserErrors] =
    await Promise.all([
      db!.rpc("summit_overview"),
      db!
        .from("activity")
        .select("*")
        .neq("action", "browser_error")
        .order("id", { ascending: false })
        .limit(25),
      db!
        .from("mail_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20),
      db!
        .from("mail_log")
        .select("*")
        .in("state", ["failed", "bounced", "complained"])
        .order("created_at", { ascending: false })
        .limit(30),
      db!.rpc("gate_snapshot"),
      db!
        .from("mail_log")
        .select("*", { count: "exact" })
        .eq("state", "waiting")
        .order("created_at")
        .limit(30),
      db!
        .from("activity")
        .select("created_at,subject,detail")
        .eq("action", "browser_error")
        .order("id", { ascending: false })
        .limit(25),
    ]);
  if (
    stats.error ||
    activity.error ||
    mail.error ||
    failures.error ||
    pending.error
  )
    return new NextResponse(null, { status: 503 });
  return NextResponse.json(
    {
      services: {
        instapay: !!(
          process.env.INSTAPAY_HANDLE?.trim() ||
          process.env.INSTAPAY_LINK?.trim().startsWith("https://")
        ),
        email: mailReady(),
        sendpulse: sendPulseReady(),
        resend: !!process.env.RESEND_API_KEY?.trim(),
        signing: !!(
          process.env.QR_SIGNING_SECRET || process.env.PAYMOB_HMAC_SECRET
        ),
        scanner: !!(process.env.STAFF_PASSWORD || process.env.STAFF_ACCOUNTS),
        reminders: !!(
          process.env.COVRA_REMINDERS_ENABLED === "true" &&
          process.env.RESEND_API_KEY?.trim() &&
          process.env.CRON_SECRET
        ),
      },
      stats: stats.data,
      gates: Array.isArray(gates.data) ? gates.data : null,
      activity: activity.data,
      browserErrors: browserErrors.data,
      waiting: pending.count ?? pending.data?.length ?? 0,
      mail: [
        ...new Map(
          [...failures.data!, ...pending.data!, ...mail.data!].map((m) => [
            m.id,
            m,
          ]),
        ).values(),
      ].map((m) => ({
        ...m,
        state: m.state?.startsWith("sending:") ? "sending" : m.state,
        kind: m.kind?.split(":")[0],
        provider_id: m.provider_id?.startsWith("pending:")
          ? null
          : m.provider_id,
      })),
      totp: !!process.env.ADMIN_TOTP_SECRET,
    },
    { headers: { "Cache-Control": "private,no-store" } },
  );
}
export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated()))
    return new NextResponse(null, { status: 401 });
  const { id, resolve, wake } = await req.json();
  if (wake === true) {
    if (
      req.headers.get("origin") !==
      new URL(process.env.NEXT_PUBLIC_BASE_URL || req.nextUrl.origin).origin
    )
      return new NextResponse(null, { status: 403 });
    await wakeMail(0);
    return new NextResponse(null, { status: 202 });
  }
  const { data: mail } = await db!
    .from("mail_log")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!mail) return new NextResponse(null, { status: 404 });
  if (
    mail.state === "waiting" ||
    mail.state === "queued" ||
    mail.state?.startsWith("sending:") ||
    mail.provider_id?.startsWith("pending:")
  )
    return new NextResponse(null, { status: 409 });
  let state = "resolved";
  if (!resolve) {
    if (
      !mail.provider_id ||
      mail.provider_id.startsWith("sp:") ||
      !process.env.RESEND_API_KEY
    )
      return new NextResponse(null, { status: 400 });
    const result = await new Resend(process.env.RESEND_API_KEY).emails.get(
      mail.provider_id,
    );
    if (!result.data) return new NextResponse(null, { status: 502 });
    state = result.data.last_event;
  }
  const { error } = await db!.from("mail_log").update({ state }).eq("id", id);
  return new NextResponse(null, { status: error ? 503 : 204 });
}
