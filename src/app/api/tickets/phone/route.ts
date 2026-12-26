import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  recoverablePasses,
  recoverableReviews,
} from "@/lib/recoverable-passes";
import { privateLink } from "@/lib/access";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const service = process.env.TWILIO_VERIFY_SERVICE_SID;
  const fail = (error: string, status: number) =>
    NextResponse.json({ error }, { status });
  if (!sid || !token || !service || !supabaseAdmin)
    return fail("SMS is unavailable. Try email.", 503);
  try {
    const { phone, code, action } = await req.json();
    let number = String(phone)
      .trim()
      .replace(/[\s()-]/g, "")
      .replace(/^00/, "+");
    if (/^01[0125]\d{8}$/.test(number)) number = "+2" + number;
    if (/^201[0125]\d{8}$/.test(number)) number = "+" + number;
    if (!/^\+[1-9]\d{7,14}$/.test(number))
      return fail("Enter a mobile number including the country code.", 400);
    const check = action === "check";
    if (!check && action !== "send") return fail("Invalid request.", 400);
    if (check && !/^\d{4,10}$/.test(String(code)))
      return fail("Enter the code from your text message.", 400);
    const ip = req.headers.get("x-forwarded-for") || "local";
    for (const [key, limit] of [
      [ip, 20],
      [number, check ? 8 : 3],
    ] as const) {
      if (
        !(
          await rateLimit({
            identifier: `recovery:${action}:${key}`,
            limit,
            windowMs: 600000,
          })
        ).success
      )
        return fail("Too many attempts. Try again later.", 429);
    }
    const { data, error } = await supabaseAdmin.rpc("recovery_ticket_ids", {
      mobile: number,
    });
    if (error) return fail("Ticket recovery is unavailable. Try email.", 503);
    const [tickets, reviews] = await Promise.all([
      recoverablePasses({
        ids: (data || []).map((row: { id: string }) => row.id),
      }),
      recoverableReviews({ mobile: number }),
    ]);
    if (!tickets.length && !reviews.length)
      return check
        ? fail("Incorrect or expired code.", 400)
        : NextResponse.json({ ok: true });
    const params = new URLSearchParams({ To: number });
    if (check) params.set("Code", String(code));
    else params.set("Channel", "sms");
    const response = await fetch(
      `https://verify.twilio.com/v2/Services/${service}/${check ? "VerificationCheck" : "Verifications"}`,
      {
        method: "POST",
        headers: {
          Authorization:
            "Basic " + Buffer.from(sid + ":" + token).toString("base64"),
        },
        body: params,
        cache: "no-store",
      },
    );
    if (!response.ok)
      return check
        ? fail("Incorrect or expired code. Request a new one if needed.", 400)
        : fail("SMS could not be sent. Try email.", 503);
    if (!check) return NextResponse.json({ ok: true });
    const result = await response.json();
    if (result.status !== "approved" || result.to !== number)
      return fail("Incorrect or expired code.", 400);
    return NextResponse.json(
      {
        reviews,
        tickets: tickets.map((id) => ({
          id,
          url: privateLink("ticket", id),
        })),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return fail("Ticket recovery is unavailable. Please try again.", 503);
  }
}
