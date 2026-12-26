import { currentSchedule } from "@/lib/schedule-server";
import { describe } from "@/lib/schedule";
import { Resend } from "resend";
import { Order, Ticket } from "@/types";

const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

const MAPS_URL = "https://maps.app.goo.gl/5X8kghvh6QyU7oDJ8";
const EVENT_NAME = "COVRA Summit";
const EVENT_DATE = "30 January 2027";

const VENUE = "Creative Innovation Hub";
const CITY = "Giza, Egypt";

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
  const EVENT_TIME = describe(await currentSchedule()).times;
  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL || "https://summit.covra.site";
  const safeName = escapeHtml(order.user_name || "Guest");
  const amountLabel =
    !order.total_amount || order.total_amount === 0
      ? "Free"
      : `${order.total_amount} EGP`;

  const emailHtml = `
  <!DOCTYPE html>
  <html>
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
                  <div style="margin-top:6px;font-size:13px;color:#5eead4;">Technology · Business · Entrepreneurship</div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px 24px;">
                  <h1 style="margin:0 0 8px 0;font-size:20px;color:#0f2744;">Your tickets are ready</h1>
                  <p style="margin:0 0 20px 0;font-size:15px;line-height:1.55;color:#4b5563;">
                    Hello <strong style="color:#0f2744;">${safeName}</strong>,
                    your registration for <strong>${EVENT_NAME}</strong> is confirmed.
                  </p>

                  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:20px;">
                    <tr>
                      <td style="padding:16px 18px;">
                        <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;color:#334155;">
                          <tr>
                            <td style="padding:6px 0;color:#64748b;">Event</td>
                            <td style="padding:6px 0;text-align:right;font-weight:600;color:#0f2744;">${EVENT_NAME}</td>
                          </tr>
                          <tr>
                            <td style="padding:6px 0;color:#64748b;">Date</td>
                            <td style="padding:6px 0;text-align:right;font-weight:600;color:#0f2744;">${EVENT_DATE}</td>
                          </tr>
                          <tr>
                            <td style="padding:6px 0;color:#64748b;">Time</td>
                            <td style="padding:6px 0;text-align:right;font-weight:600;color:#0f2744;">${EVENT_TIME}</td>
                          </tr>
                          <tr>
                            <td style="padding:6px 0;color:#64748b;">Venue</td>
                            <td style="padding:6px 0;text-align:right;font-weight:600;">
                              <a href="${MAPS_URL}" style="color:#0d9488;text-decoration:underline;">${VENUE}, ${CITY}</a>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:6px 0;color:#64748b;">Amount</td>
                            <td style="padding:6px 0;text-align:right;font-weight:700;color:#0f2744;">${amountLabel}</td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>

                  <p style="margin:0 0 12px 0;font-size:14px;font-weight:700;color:#0f2744;">
                    Your digital pass${ticketLinks.length > 1 ? "es" : ""} (${ticketLinks.length})
                  </p>

                  ${ticketLinks
                    .map(
                      (t, idx) => `
                    <div style="border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin:0 0 12px 0;background:#ffffff;">
                      <div style="font-size:12px;color:#0d9488;font-weight:700;margin-bottom:6px;">
                        TICKET ${idx + 1} · SUMMIT PASS
                      </div>
                      <div style="font-size:14px;color:#0f2744;font-weight:600;margin-bottom:12px;">
                        ${escapeHtml(tickets[idx]?.guest_name || order.user_name)}
                      </div>
                      <a href="${escapeHtml(t.url)}" style="display:inline-block;background:#0f2744;color:#ffffff;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:10px;font-size:13px;">
                        Open ticket &amp; QR code
                      </a>
                    </div>
                  `,
                    )
                    .join("")}

                  <p style="margin:16px 0 0 0;font-size:13px;line-height:1.5;color:#64748b;">
                    Open each private link within 7 days to save your QR code.
                    You can also find your tickets later on the website via
                    <a href="${escapeHtml(baseUrl)}/my-tickets" style="color:#0d9488;">Find my tickets</a>.
                  </p>
                </td>
              </tr>
              <tr>
                <td style="background:#0f2744;padding:18px 24px;text-align:center;">
                  <div style="font-size:12px;color:#94a3b8;line-height:1.6;">
                    ${EVENT_NAME} · ${EVENT_DATE}<br/>
                    <a href="${MAPS_URL}" style="color:#5eead4;">${VENUE}, ${CITY} — Open in Maps</a><br/>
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
      subject: `Your ${EVENT_NAME} ticket${ticketLinks.length > 1 ? "s" : ""} — ${EVENT_DATE}`,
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
      html: `<div style="font:16px Arial;color:#102b46;max-width:540px;margin:auto"><h2>COVRA Summit · 30 Jan 2027</h2><p>${escapeHtml(text)}</p><p><a style="display:inline-block;padding:16px;background:#116e67;color:white;border-radius:10px" href="${escapeHtml(url)}">Open securely · افتح الرابط</a></p><p>Private link valid for 7 days. <a href="${escapeHtml(process.env.NEXT_PUBLIC_BASE_URL || "https://summit.covra.site")}/my-tickets">Find confirmed tickets</a></p></div>`,
    });
    return { success: !result.error, id: result.data?.id };
  } catch {
    return { success: false };
  }
}
export async function sendTicketLookupEmail(email: string, urls: string[]) {
  if (!resend || !urls.length) return;
  const links = urls
    .map(
      (url, i) =>
        `<p><a href="${escapeHtml(url)}">Pass · التذكرة ${i + 1}</a></p>`,
    )
    .join("");
  await resend.emails.send({
    from:
      process.env.RESEND_FROM_EMAIL || "COVRA Summit <tickets@mail.covra.site>",
    to: email,
    subject: "Your confirmed COVRA Summit tickets",
    html: `<p>Private links · valid for 7 days</p>${links}`,
  });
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
