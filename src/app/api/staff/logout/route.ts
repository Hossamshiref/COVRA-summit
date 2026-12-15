import { NextResponse } from "next/server";
import { STAFF_SESSION_COOKIE } from "@/lib/staff-auth";

export async function POST() {
  const res = NextResponse.json({ success: true });
  res.cookies.set(STAFF_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: new Date(0),
    path: "/",
  });
  return res;
}
