import { NextResponse } from "next/server";
import { isStaffAuthenticated } from "@/lib/staff-auth";
import { isAdminAuthenticated } from "@/lib/admin-auth";

export async function GET() {
  const ok = (await isStaffAuthenticated()) || (await isAdminAuthenticated());
  return NextResponse.json(
    { authenticated: ok, requiresId: Boolean(process.env.STAFF_ACCOUNTS) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
