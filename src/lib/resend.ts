import { venue, reference, type ReviewLink } from "@/lib/event";
import { currentSchedule } from "@/lib/schedule-server";
import { describe } from "@/lib/schedule";
import { Resend } from "resend";
import { Order, Ticket } from "@/types";

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

const MAPS_URL = escapeHtml(venue.map);
const EVENT_NAME = "COVRA Summit";
const EVENT_DATE = "30 January 2027";

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendTicketEmail({
  order,
  tickets,
  ticketLinks,
}: {
  order: Order;
  tickets: Ticket[];
  ticketLinks: { ticketId: string; type: string; url: string }[];
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const clock = describe(await currentSchedule());
  const ar = order.guests?.[0]?.locale === "ar";
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const EVENT_TIME = t(
    clock.times,
    `الدخول ${clock.doorsAr} · البرنامج من ${clock.startAr} إلى ${clock.endAr} بتوقيت القاهرة`,
  );
  const VENUE = escapeHtml(t(venue.address, venue.addressAr));
  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL || "https://summit.covra.site";
  const safeName = escapeHtml(order.user_name || "Guest");
  const amountLabel =
    !order.total_amount || order.total_amount === 0
      ? t("Free", "مجانًا")
      : t(`${order.total_amount} EGP`, `${order.total_amount} جنيه`);

  const emailHtml = `
  <!DOCTYPE html>
  <html lang="${t("en", "ar")}" dir="${t("ltr", "rtl")}">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
    </head>
    <body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 12px;">
        <tr>
          <td align="center">
            <table width="100%" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
              <tr>
                <td style="background:#0f2744;padding:28px 24px;text-align:center;">
                  <div style="font-size:22px;font-weight:800;letter-spacing:1.2px;color:#ffffff;">COVRA SUMMIT</div>
                  <div style="margin-top:6px;font-size:13px;color:#5eead4;">${t("Technology · Business · Entrepreneurship", "تكنولوجيا · أعمال · ريادة أعمال")}</div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px 24px;">
                  <h1 style="margin:0 0 8px 0;font-size:20px;color:#0f2744;">${t("Your tickets are ready", "تذاكرك جاهزة")}</h1>
                  <p style="margin:0 0 20px 0;font-size:15px;line-height:1.55;color:#4b5563;">
                    ${t("Hello", "أهلًا")} <strong style="color:#0f2744;">${safeName}</strong>,
                    ${t("Your booking is confirmed.", "تم تأكيد حجزك في القمة.")}
                    ${order.id ? `<br/>${t("Booking reference", "رقم الحجز")} <strong dir="ltr">${escapeHtml(reference(order.id))}</strong>` : ""}
                  </p>

                  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:20px;">
                    <tr>
                      <td style="padding:16px 18px;">
                        <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;color:#334155;">
                          <tr>
                            <td style="padding:6px 0;color:#64748b;">${t("Event", "الفعالية")}</td>
                            <td style="padding:6px 0;text-align:${t("right", "left")};font-weight:600;color:#0f2744;">${EVENT_NAME}</td>
                          </tr>
                          <tr>
                            <td style="padding:6px 0;color:#64748b;">${t("Date", "التاريخ")}</td>
                            <td style="padding:6px 0;text-align:${t("right", "left")};font-weight:600;color:#0f2744;">${t(EVENT_DATE, "٣٠ يناير ٢٠٢٧")}</td>
                          </tr>
                          <tr>
                            <td style="padding:6px 0;color:#64748b;">${t("Time", "المواعيد")}</td>
                            <td style="padding:6px 0;text-align:${t("right", "left")};font-weight:600;color:#0f2744;">${EVENT_TIME}</td>
                          </tr>
                          <tr>
                            <td style="padding:6px 0;color:#64748b;">${t("Venue", "المكان")}</td>
                            <td style="padding:6px 0;text-align:${t("right", "left")};font-weight:600;">
                              <a href="${MAPS_URL}" style="color:#0d9488;text-decoration:underline;">${VENUE}</a>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:6px 0;color:#64748b;">${t("Amount", "المبلغ")}</td>
                            <td style="padding:6px 0;text-align:${t("right", "left")};font-weight:700;color:#0f2744;">${amountLabel}</td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>

                  <p style="margin:0 0 12px 0;font-size:14px;font-weight:700;color:#0f2744;">
                    ${t(ticketLinks.length > 1 ? "Your digital passes" : "Your digital pass", "تذاكر الدخول")} (${ticketLinks.length})
                  </p>

                  ${ticketLinks
                    .map(
                      (ticket, idx) => `
                    <div style="border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:0 0 12px 0;background:#ffffff;">
                      <div style="font-size:12px;color:#0d9488;font-weight:700;margin-bottom:6px;">
                        ${t("TICKET", "تذكرة")} ${idx + 1} · COVRA SUMMIT
                      </div>
                      <div style="font-size:14px;color:#0f2744;font-weight:600;margin-bottom:12px;">
                        ${escapeHtml(tickets[idx]?.guest_name || order.user_name)}
                      </div>
                      <a href="${escapeHtml(ticket.url)}" style="display:inline-block;background:#0f2744;color:#ffffff;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:10px;font-size:13px;">
                        ${t("Open ticket &amp; QR code", "افتح التذكرة وكود الدخول")}
                      </a>
                    </div>
                  `,
                    )
                    .join("")}

                  <p style="margin:16px 0 0 0;font-size:13px;line-height:1.5;color:#64748b;">
                    ${t("Open the private link within 7 days and save the QR before arrival. Need a fresh link?", "افتح الرابط الخاص خلال ٧ أيام واحفظ الكود قبل الحضور. محتاج رابط جديد؟")}
                    <a href="${escapeHtml(baseUrl)}/my-tickets" style="color:#006e64;">${t("Find my tickets", "استرجع تذاكري")}</a>
                  </p>
                  <p style="font-size:14px;line-height:2">
                  <a href="${escapeHtml(clock.calendarURL)}" style="color:#006e64">${t("Google Calendar", "تقويم جوجل")}</a> ·
                  <a href="${escapeHtml(baseUrl)}/calendar.ics" style="color:#006e64">${t("Apple Calendar / ICS", "تقويم آبل / ICS")}</a> ·
                  <a href="${MAPS_URL}" style="color:#006e64">${t("Directions", "الاتجاهات")}</a>
                  </p>
                </td>
              </tr>
              <tr>
                <td style="background:#0f2744;padding:18px 24px;text-align:center;">
                  <div style="font-size:12px;color:#94a3b8;line-height:1.6;">
                    ${EVENT_NAME} · ${EVENT_DATE}<br/>
                    <a href="${MAPS_URL}" style="color:#5eead4;">${VENUE} · ${t("Open in Maps", "افتح الخريطة")}</a><br/>
                    covra.team@gmail.com · +201029465591
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>
  `;

  if (!resend) {
    console.warn("RESEND_API_KEY not set — email skipped");
    return {
      success: false,
      error: "Email service not configured (RESEND_API_KEY)",
    };
  }

  try {
    const fromAddress =
      process.env.RESEND_FROM_EMAIL || "COVRA Summit <tickets@mail.covra.site>";

    const result = await resend.emails.send({
      from: fromAddress,
      to: order.user_email,
      subject: ar
        ? "تذاكرك جاهزة · COVRA Summit · ٣٠ يناير ٢٠٢٧"
        : `Your ${EVENT_NAME} ticket${ticketLinks.length > 1 ? "s" : ""} — ${EVENT_DATE}`,
      html: emailHtml,
    });

    if (result.error) {
      return { success: false, error: result.error.message };
    }

    return { success: true, id: result.data?.id };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to send email";
    return { success: false, error: message };
  }
}

export async function sendNotice(
  to: string,
  subject: string,
  text: string,
  url: string,
) {
  try {
    if (!resend) return { success: false };
    const result = await resend.emails.send({
      to,
      from:
        process.env.RESEND_FROM_EMAIL ||
        "COVRA Summit <tickets@mail.covra.site>",
      subject,
      html: `<div style="font:16px/1.65 Arial;color:#102b46;max-width:560px;margin:auto"><h2 style="padding:20px;background:#0a263a;color:white;border-radius:12px">COVRA Summit · 30 Jan 2027</h2>${text
        .split("\n")
        .map((line) => '<p dir="auto">' + escapeHtml(line) + "</p>")
        .join("")}
      <p><a style="display:inline-block;padding:13px 18px;background:#006c61;color:white;border-radius:10px;text-decoration:none" href="${escapeHtml(url)}">Open securely · افتح الرابط</a></p>
      <p>Private links expire in 7 days · صلاحية الروابط ٧ أيام</p>
      <p><a href="${escapeHtml(process.env.NEXT_PUBLIC_BASE_URL || "https://summit.covra.site")}/my-tickets">My tickets · تذاكري</a></p></div>`,
    });
    return { success: !result.error, id: result.data?.id };
  } catch {
    return { success: false };
  }
}
export async function sendTicketLookupEmail(
  email: string,
  urls: string[],
  reviews: ReviewLink[] = [],
) {
  if (!resend || (!urls.length && !reviews.length)) return;
  const link = (href: string, label: string) =>
    `<p><a style="display:block;background:#075f55;color:white;padding:14px;border-radius:10px;text-decoration:none" href="${escapeHtml(href)}">${escapeHtml(label)}</a></p>`;
  const result = await resend.emails.send({
    from:
      process.env.RESEND_FROM_EMAIL || "COVRA Summit <tickets@mail.covra.site>",
    to: email,
    subject: reviews.length
      ? "COVRA Summit · My tickets & InstaPay · تذاكري"
      : "Your confirmed COVRA Summit tickets",
    html: `<div style="margin:auto;font:16px/1.65 Arial;color:#102b46;max-width:540px"><h2>COVRA Summit · 30 Jan 2027</h2>
 ${urls.length ? "<h3>Confirmed tickets · التذاكر المؤكدة</h3>" + urls.map((url, i) => link(url, "Open ticket " + (i + 1) + " · افتح التذكرة")).join("") : ""}
 ${reviews.length ? "<h3>InstaPay · تحت المراجعة</h3><p>Do not pay again. Tickets appear after approval.</p><p dir='rtl'>ما تحوّلش تاني. التذاكر بتظهر بعد الموافقة.</p>" + reviews.map((r) => link(r.url, r.reference + (r.replace ? " · Replace receipt · حدّث الإيصال" : " · Under review · تابع الطلب"))).join("") : ""}
 <p>Private links expire in 7 days · صلاحية الروابط ٧ أيام</p></div>`,
  });
  if (result.error) console.warn("Recovery delivery failed");
}

export async function sendCode(to: string, code: string) {
  if (!resend) return;
  const result = await resend.emails.send({
    from:
      process.env.RESEND_FROM_EMAIL || "COVRA Summit <tickets@mail.covra.site>",
    to,
    subject: "Your COVRA verification code",
    text:
      "Your code is " +
      code +
      ". Valid for 10 minutes. Do not share this code.\nكود التأكيد صالح لمدة ١٠ دقايق. ما تشاركوش مع حد.",
  });
  if (result.error) console.warn("Code delivery failed");
}
