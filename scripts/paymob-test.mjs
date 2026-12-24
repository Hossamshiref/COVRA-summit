// Node 24. No app env, Supabase, email or ticket issuance.
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const values = parseEnv(readFileSync(".env.paymob.local", "utf8"));
for (const key of [
  "SECRET_KEY",
  "PUBLIC_KEY",
  "INTEGRATION_ID",
  "HMAC_SECRET",
]) {
  const name = "PAYMOB_" + key;
  process.env[name] = values[name]?.trim() || "";
}
const port = 3227;
const base = "http://127.0.0.1:" + port;
Object.assign(process.env, {
  PAYMOB_ENABLED: "true",
  PAYMOB_ALLOW_LIVE: "false",
  NEXT_PUBLIC_BASE_URL: base,
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:39996",
});
const {
  isPaymobEnabled,
  paymobIsLive,
  initializePaymobPayment,
  verifyPaymobHMAC,
  configuredIntegration,
} = await import("../src/lib/paymob.ts");
if (!isPaymobEnabled || paymobIsLive) {
  console.error(
    "Check the four Paymob TEST credentials in .env.paymob.local. No request sent.",
  );
  process.exit(1);
}
const orderId = randomUUID();
const path = "/start/" + randomUUID();
let checkout, expectedOrder;
const server = createServer((req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (req.headers.host !== "127.0.0.1:" + port || req.method !== "GET")
    return res.writeHead(404).end();
  if (req.url === path && checkout)
    return res.writeHead(302, { Location: checkout }).end();
  if (req.url.startsWith("/checkout/complete?")) {
    // Diagnostics only. The website issues tickets exclusively via signed webhooks.
    const q = Object.fromEntries(new URL(req.url, base).searchParams);
    const signed = verifyPaymobHMAC(
      {
        ...q,
        order: { id: q.order },
        source_data: {
          pan: q["source_data.pan"],
          sub_type: q["source_data.sub_type"],
          type: q["source_data.type"],
        },
      },
      q.hmac,
    );
    const matches =
      signed &&
      q.order === expectedOrder &&
      q.amount_cents === "65000" &&
      q.currency === "EGP" &&
      configuredIntegration(q.integration_id);
    const success =
      matches &&
      q.success === "true" &&
      q.pending === "false" &&
      q.error_occured === "false";
    console.log("Sandbox return", { signed, matches, success });
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.end(
      "COVRA · Paymob Test Mode\n" +
        (success
          ? "Signed success response for 650 EGP."
          : "Success not verified. Check Transactions in Paymob Test.") +
        " No tickets issued.",
    );
  }
  res.writeHead(404).end();
});
server.listen(port, "127.0.0.1", async () => {
  try {
    const payment = await initializePaymobPayment({
      orderId,
      amountEgp: 650,
      userName: "COVRA Test",
      userEmail: "buyer@example.com",
      userPhone: "01000000000",
    });
    checkout = payment.checkoutUrl;
    expectedOrder = payment.paymobOrderId;
    console.log(
      "Paymob TEST intention created for 650 EGP. Local checkout:",
      base + path,
    );
    setTimeout(() => server.close(), 1200000);
  } catch (e) {
    console.error(
      /^Paymob intention failed: HTTP \d+$/.test(e.message)
        ? e.message
        : "Could not create a valid test intention.",
    );
    process.exitCode = 1;
    server.close();
  }
});
