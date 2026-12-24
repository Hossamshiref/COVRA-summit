import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { supabaseAdmin as db } from "@/lib/supabase";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!(await isAdminAuthenticated()))
    return new NextResponse(null, { status: 401 });
  const snapshot: Record<string, unknown[]> = {};
  for (const table of [
    "orders",
    "tickets",
    "promo_codes",
    "referral_links",
    "summit_settings",
    "speakers",
    "sponsors",
    "sponsor_inquiries",
    "activity",
    "mail_log",
  ]) {
    snapshot[table] = [];
    for (let i = 0; ; i += 250) {
      const { data, error } = await db!
        .from(table)
        .select("*")
        .order(table === "summit_settings" ? "singleton" : "id")
        .range(i, i + 249);
      if (error) return new NextResponse(null, { status: 503 });
      snapshot[table].push(...data);
      if (data.length < 250) break;
    }
  }
  await db!.from("activity").insert({ actor: "admin", action: "export" });
  return NextResponse.json(snapshot, {
    headers: {
      "Cache-Control": "private,no-store",
      "Content-Disposition":
        "attachment; filename=covra-" +
        new Date().toISOString().slice(0, 10) +
        ".json",
    },
  });
}
