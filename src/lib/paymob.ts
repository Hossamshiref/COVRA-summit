import { mailReady } from "./mail-transport";
import crypto from "node:crypto";

const secret = process.env.PAYMOB_SECRET_KEY?.trim() || "";
const publicKey = process.env.PAYMOB_PUBLIC_KEY?.trim() || "";
const PAYMOB_HMAC_SECRET = process.env.PAYMOB_HMAC_SECRET?.trim() || "";
const ids = (process.env.PAYMOB_INTEGRATION_ID || "")
  .split(",")
  .map((s) => s.trim());
const integrations = [...new Set(ids.map(Number))];
const base = process.env.NEXT_PUBLIC_BASE_URL || "";
const local = (url: string) =>
  URL.canParse(url) &&
  ["127.0.0.1", "localhost"].includes(new URL(url).hostname);
const test =
  /^(egy_)?sk_test_./.test(secret) && /^(egy_)?pk_test_./.test(publicKey);
const live =
  /^(egy_)?sk_live_./.test(secret) && /^(egy_)?pk_live_./.test(publicKey);

// Test credentials must never reserve seats or issue passes against the event database.
const isolated =
  !process.env.VERCEL &&
  local(base) &&
  local(process.env.NEXT_PUBLIC_SUPABASE_URL || "");
export const paymobIsLive =
  live && base.replace(/\/$/, "") === "https://summit.covra.site";
const configured = Boolean(
  PAYMOB_HMAC_SECRET &&
  ids.every((s) => /^[1-9]\d*$/.test(s) && Number.isSafeInteger(Number(s))),
);
export const adminSandbox =
  test && configured && base.replace(/\/$/, "") === "https://summit.covra.site";
export const showPaymobPreview =
  adminSandbox && process.env.PAYMOB_SHOW_TEST === "true";
export const isPaymobEnabled = Boolean(
  process.env.PAYMOB_ENABLED === "true" &&
  configured &&
  ((test && isolated) ||
    (paymobIsLive && process.env.PAYMOB_ALLOW_LIVE === "true")),
);

export function paymentStatus() {
  return {
    state:
      showPaymobPreview || (isPaymobEnabled && test)
        ? "Test"
        : isPaymobEnabled && paymobIsLive
          ? "Live"
          : "Off",
    count: configured ? integrations.length : 0,
    checks: [
      ["Live key pair", live],
      ["HMAC configured", Boolean(PAYMOB_HMAC_SECRET)],
      ["Integration ID format", configured && integrations.length > 0],
      [
        "Production domain",
        base.replace(/\/$/, "") === "https://summit.covra.site",
      ],
      ["PAYMOB_ENABLED", process.env.PAYMOB_ENABLED === "true"],
      ["PAYMOB_ALLOW_LIVE", process.env.PAYMOB_ALLOW_LIVE === "true"],
      ["Email configured", mailReady()],
    ] as const,
  };
}
export function configuredIntegration(id: unknown) {
  return integrations.some((n) => String(n) === String(id));
}

export async function initializePaymobPayment({
  orderId,
  amountEgp,
  userName,
  userEmail,
  userPhone,
  expiresAt,
  sandbox = false,
}: {
  orderId: string;
  amountEgp: number;
  userName: string;
  userEmail: string;
  userPhone: string;
  expiresAt?: string;
  sandbox?: boolean;
}) {
  const amount = Math.round(amountEgp * 100);
  const expiration = expiresAt
    ? Math.min(1200, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000))
    : 1200;
  if (!(expiration > 0)) throw Error("Reservation expired");
  if (
    !(sandbox ? adminSandbox : isPaymobEnabled) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw Error("Invalid Paymob configuration or amount");
  const [first, ...rest] = userName.trim().split(/\s+/);
  const redirect = new URL(
    sandbox ? "/checkout?preview=returned" : "/checkout/complete",
    base,
  );
  if (!sandbox) redirect.searchParams.set("orderId", orderId);
  const response = await fetch("https://accept.paymob.com/v1/intention/", {
    method: "POST",
    headers: {
      Authorization: "Token " + secret,
      "Content-Type": "application/json",
    },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      amount,
      currency: "EGP",
      payment_methods: integrations,
      special_reference: orderId,
      expiration,
      notification_url: new URL(
        sandbox ? "/api/paymob/preview/notify" : "/api/paymob/webhook",
        base,
      ).href,
      redirection_url: redirect.href,
      billing_data: {
        first_name: first,
        last_name: rest.join(" ") || "Attendee",
        email: userEmail,
        phone_number: userPhone.startsWith("01") ? "+2" + userPhone : userPhone,
        country: "EG",
        apartment: "NA",
        street: "NA",
        building: "NA",
        city: "NA",
        floor: "NA",
        state: "NA",
      },
    }),
  });
  if (!response.ok)
    throw Error("Paymob intention failed: HTTP " + response.status);
  const data = await response.json();
  const id = String(data.intention_order_id ?? "");
  if (
    !/^[1-9]\d*$/.test(id) ||
    typeof data.client_secret !== "string" ||
    !data.client_secret ||
    (data.special_reference && data.special_reference !== orderId)
  )
    throw Error("Unexpected Paymob response");
  const checkout = new URL("https://accept.paymob.com/unifiedcheckout/");
  checkout.searchParams.set("publicKey", publicKey);
  checkout.searchParams.set("clientSecret", data.client_secret);
  return { paymobOrderId: id, checkoutUrl: checkout.href };
}

export function verifyPaymobHMAC(
  obj: Record<string, unknown>,
  receivedHmac: string,
): boolean {
  if (!PAYMOB_HMAC_SECRET || !receivedHmac) {
    return false;
  }

  try {
    const concatenatedString = [
      obj.amount_cents,
      obj.created_at,
      obj.currency,
      obj.error_occured,
      obj.has_parent_transaction,
      obj.id,
      obj.integration_id,
      obj.is_3d_secure,
      obj.is_auth,
      obj.is_capture,
      obj.is_refunded,
      obj.is_standalone_payment,
      obj.is_voided,
      (obj.order as Record<string, unknown>)?.id ?? "",
      obj.owner,
      obj.pending,
      (obj.source_data as Record<string, unknown>)?.pan ?? "",
      (obj.source_data as Record<string, unknown>)?.sub_type ?? "",
      (obj.source_data as Record<string, unknown>)?.type ?? "",
      obj.success,
    ].join("");

    const calculatedHmac = crypto
      .createHmac("sha512", PAYMOB_HMAC_SECRET)
      .update(concatenatedString)
      .digest("hex");

    const calcBuf = Buffer.from(calculatedHmac.toLowerCase(), "utf8");
    const recBuf = Buffer.from(receivedHmac.toLowerCase(), "utf8");
    if (calcBuf.length !== recBuf.length) return false;
    return crypto.timingSafeEqual(calcBuf, recBuf);
  } catch (err) {
    console.error("HMAC calculation error:", err);
    return false;
  }
}
