import { NextRequest, NextResponse } from "next/server";
import { isStaffAuthenticated } from "@/lib/staff-auth";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { supabaseAdmin as db } from "@/lib/supabase";
import { createHash } from "node:crypto";
export async function GET(req: NextRequest) {
  if (!(await isStaffAuthenticated()) && !(await isAdminAuthenticated()))
    return new NextResponse(null, { status: 401 });
  const { count, error } = await db!
    .from("tickets")
    .select("id", { head: true, count: "exact" })
    .eq("is_used", true);
  if (error) return new NextResponse(null, { status: 503 });
  const hashes: Record<string, string> = {};
  if (req.nextUrl.searchParams.has("offline")) {
    for (let i = 0; ; i += 250) {
      const { data, error } = await db!
        .from("tickets")
        .select("id,qr_code,orders!inner(payment_status)")
        .eq("orders.payment_status", "paid")
        .eq("is_used", false)
        .is("revoked_at", null)
        .order("id")
        .range(i, i + 249);
      if (error) return new NextResponse(null, { status: 503 });
      for (const item of data)
        hashes[createHash("sha256").update(item.qr_code).digest("hex")] =
          item.id;
      if (data.length < 250) break;
    }
  }
  return NextResponse.json(
    { count, hashes },
    { headers: { "Cache-Control": "private,no-store" } },
  );
}
