import { NextRequest, NextResponse } from "next/server";
import {
  STAFF_SESSION_COOKIE,
  createStaffSessionToken,
  isStaffAuthConfigured,
  verifyStaffPassword,
} from "@/lib/staff-auth";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const limiter = await rateLimit({
      identifier: `staff-login:${ip}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (limiter.unavailable)
      return NextResponse.json(
        {
          error:
            "Login temporarily unavailable. Check Supabase settings and the summit migration.",
        },
        { status: 503 },
      );
    if (!limiter.success) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait a few minutes." },
        { status: 429 },
      );
    }

    if (!isStaffAuthConfigured()) {
      return NextResponse.json(
        { error: "Staff access is not configured on the server." },
        { status: 503 },
      );
    }

    const { password, user = "" } = await req.json();
    if (!password || !verifyStaffPassword(String(password), String(user))) {
      return NextResponse.json(
        { error: "Incorrect staff password." },
        { status: 401 },
      );
    }

    const token = createStaffSessionToken(String(user));
    const res = NextResponse.json({ success: true });
    res.cookies.set(STAFF_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24,
      path: "/",
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
