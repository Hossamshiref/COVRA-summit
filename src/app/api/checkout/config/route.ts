import { NextResponse } from "next/server";
import { isPaymobEnabled, paymobIsLive, showPaymobPreview } from "@/lib/paymob";

export const dynamic = "force-dynamic";

export async function GET() {
  const handle = process.env.INSTAPAY_HANDLE?.trim() || "";
  const accountName = process.env.INSTAPAY_ACCOUNT_NAME || "";
  const raw = process.env.INSTAPAY_LINK?.trim() || "";
  const link =
    URL.canParse(raw) && new URL(raw).protocol === "https:" ? raw : "";

  return NextResponse.json({
    paymobEnabled: isPaymobEnabled || showPaymobPreview,
    paymobPreview: showPaymobPreview,
    paymobIsLive: isPaymobEnabled && paymobIsLive,
    instapayEnabled: Boolean(handle || link),
    instapay: {
      handle,
      accountName,
      link,
    },
  });
}
