import { createTransport } from "nodemailer";
import { Resend } from "resend";

type Message = { to: string; subject: string } & (
  { html: string } | { text: string }
);
export type Delivery =
  | { success: true; id: string }
  | { success: false; error: string; id?: undefined; retryable?: boolean };

export function sendPulseReady() {
  return Boolean(
    process.env.SENDPULSE_SMTP_USER?.trim() &&
    process.env.SENDPULSE_SMTP_PASSWORD &&
    process.env.SENDPULSE_FROM_EMAIL?.trim() === "tickets@notify.covra.site",
  );
}

export function mailReady() {
  return sendPulseReady() || Boolean(process.env.RESEND_API_KEY?.trim());
}

// A lost acknowledgement after DATA can mean the provider already queued the
// message. Don't duplicate it or route around permanent recipient rejections.
function safeToRetry(error: unknown) {
  const e = error as {
    responseCode?: number;
    response?: string;
    command?: string;
    code?: string;
    timeoutType?: string;
    errno?: string;
  };
  if (!e) return false;
  if (e.responseCode === 554 && /^554 5\.9\.3\b/.test(e.response || ""))
    return true;
  if (e.responseCode && e.responseCode >= 400 && e.responseCode < 500)
    return true;
  return (
    ["EDNS", "EAUTH", "ETLS"].includes(e.code || "") ||
    ["CONNECT_TIMEOUT", "GREETING_TIMEOUT"].includes(e.timeoutType || "") ||
    e.errno === "ECONNREFUSED" ||
    ["EHLO", "HELO", "MAIL FROM"].includes(e.command || "")
  );
}

export async function sendMail(message: Message): Promise<Delivery> {
  const { to, subject } = message;
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(to) || /[\r\n]/.test(subject))
    return { success: false, error: "Invalid mail headers" };
  const body =
    "html" in message ? { html: message.html } : { text: message.text };
  const key = process.env.RESEND_API_KEY?.trim();
  if (sendPulseReady()) {
    try {
      const smtp = createTransport({
        host: "smtp-pulse.com",
        port: 465,
        secure: true,
        auth: {
          user: process.env.SENDPULSE_SMTP_USER!.trim(),
          pass: process.env.SENDPULSE_SMTP_PASSWORD,
        },
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 10000,
        disableFileAccess: true,
        disableUrlAccess: true,
      });
      const info = await smtp.sendMail({
        from: {
          name: "COVRA Summit",
          address: process.env.SENDPULSE_FROM_EMAIL!.trim(),
        },
        replyTo: "covra.team@gmail.com",
        to: { name: "", address: to },
        subject,
        ...body,
      });
      if (info.accepted.length && info.messageId)
        return { success: true, id: "sp:" + info.messageId };
      return { success: false, error: "SendPulse did not confirm acceptance" };
    } catch (err) {
      if (!key || !safeToRetry(err))
        return {
          success: false,
          error: "Check SendPulse sending history before retrying",
          retryable: safeToRetry(err),
        };
    }
  }
  if (!key) return { success: false, error: "Email service not configured" };
  try {
    const result = await new Resend(key).emails.send({
      from:
        process.env.RESEND_FROM_EMAIL ||
        "COVRA Summit <tickets@mail.covra.site>",
      to,
      subject,
      ...body,
    });
    if (
      result.error &&
      (result.error.statusCode === 429 ||
        [
          "daily_quota_exceeded",
          "monthly_quota_exceeded",
          "rate_limit_exceeded",
          "email_above_quota",
        ].includes(result.error.name))
    )
      return {
        success: false,
        retryable: true,
        error: "Email quota or rate limit reached",
      };
    if (!result.error && result.data?.id)
      return { success: true, id: result.data.id };
  } catch {
    // Never log credentials or private ticket URLs returned in provider errors.
  }
  return { success: false, error: "Resend did not confirm acceptance" };
}
