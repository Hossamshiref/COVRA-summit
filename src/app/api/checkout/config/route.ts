import { NextResponse } from "next/server";
import { isPaymobConfigured } from "@/lib/paymob";

export const dynamic = "force-dynamic";

export async function GET() {
  const handle = process.env.INSTAPAY_HANDLE || "covra@instapay";
  const accountName = process.env.INSTAPAY_ACCOUNT_NAME || "COVRA Summit";
  const link = process.env.INSTAPAY_LINK || "";

  const allowPaymob =
    isPaymobConfigured ||
    process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_MOCK_PAYMOB === "true";

  return NextResponse.json({
    paymobEnabled: allowPaymob,
    paymobIsLive: isPaymobConfigured,
    instapayEnabled: Boolean(handle || link),
    instapay: {
      handle,
      accountName,
      link,
    },
  });
}
