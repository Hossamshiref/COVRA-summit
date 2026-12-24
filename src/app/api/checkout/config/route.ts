import { NextResponse } from "next/server";
import { isPaymobEnabled } from "@/lib/paymob";

export const dynamic = "force-dynamic";

export async function GET() {
  const handle = process.env.INSTAPAY_HANDLE || "";
  const accountName = process.env.INSTAPAY_ACCOUNT_NAME || "";
  const raw = process.env.INSTAPAY_LINK?.trim() || "";
  const link = raw.startsWith("https://") ? raw : "";

  return NextResponse.json({
    paymobEnabled: isPaymobEnabled,
    paymobIsLive: isPaymobEnabled,
    instapayEnabled: Boolean(handle || link),
    instapay: {
      handle,
      accountName,
      link,
    },
  });
}
