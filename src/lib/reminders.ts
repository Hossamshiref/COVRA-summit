import { createHash } from "node:crypto";
import { summit, venue } from "./event";
import { describe, type Schedule } from "./schedule";

export type Booking = {
  id: string;
  user_email: string;
  guests?: { locale?: string }[] | null;
  tickets: { id: string }[];
};
export function reminderKind(now: Date) {
  // Vercel cron is annual and runs in UTC. Only accept the noon Cairo window for this event.
  const start = Date.parse("2027-01-29T12:00:00+02:00");
  return now.getTime() >= start && now.getTime() < start + 3600000
    ? ("tomorrow" as const)
    : null;
}
export function reminderList(
  rows: Booking[],
  kind: "tomorrow",
  schedule: Schedule,
) {
  const seen = new Set<string>(),
    clock = describe(schedule);
  return rows.flatMap((row) => {
    const email = row.user_email.trim().toLowerCase();
    if (!row.tickets?.length || seen.has(email) || !email) return [];
    seen.add(email);
    // A stable, non-personal log ID allows the server to claim each reminder once.
    const id = createHash("sha256")
      .update(JSON.stringify(["summit-2027", kind, email]))
      .digest("hex")
      .slice(0, 32)
      .replace(/^(.{8})(.{4})(.{4})(.{4})(.*)$/, "$1-$2-$3-$4-$5");
    const ar = row.guests?.[0]?.locale === "ar";
    const subject = ar ? "قمة كوفرا بكرة" : "COVRA Summit is tomorrow";
    const text = ar
      ? [
          "قمة كوفرا · السبت ٣٠ يناير ٢٠٢٧",
          venue.addressAr,
          `الدخول ${clock.doorsAr} · البداية ${clock.startAr} بتوقيت القاهرة`,
          "افتح تذاكرك واحفظ نسخة لكل ضيف قبل الوصول. جهّز الكود على شاشة واضحة عند الدخول.",
        ]
      : [
          "COVRA Summit · Saturday 30 January 2027",
          venue.address,
          clock.times,
          "Save a pass for each guest before arrival. Show your own QR at the gate.",
        ];
    return [
      {
        claim: {
          id,
          order_id: row.id,
          kind: "reminder-" + kind,
          state: "queued",
        },
        message: {
          from:
            process.env.RESEND_FROM_EMAIL ||
            "COVRA Summit <tickets@mail.covra.site>",
          to: email,
          subject,
          text: [
            ...text,
            summit.base + "/my-tickets",
            venue.map,
            summit.base + "/calendar.ics",
          ].join("\n\n"),
        },
      },
    ];
  });
}
