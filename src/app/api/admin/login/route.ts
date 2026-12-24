import { NextRequest, NextResponse } from "next/server";
import {
  verifyCredentials,
  createSessionToken,
  isAdminAuthConfigured,
} from "@/lib/admin-auth";
import { TOTP } from "otpauth";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const limiter = await rateLimit({
      identifier: `admin-login:${ip}`,
      limit: 8,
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
        { error: "Too many login attempts. Please try again in 15 minutes." },
        { status: 429 },
      );
    }

    if (!isAdminAuthConfigured()) {
      return NextResponse.json(
        { error: "Admin authentication is not configured on the server." },
        { status: 503 },
      );
    }

    const { email, password, otp } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password required" },
        { status: 400 },
      );
    }

    if (!verifyCredentials(String(email), String(password))) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 },
      );
    }

    if (process.env.ADMIN_TOTP_SECRET) {
      const totp = new TOTP({ secret: process.env.ADMIN_TOTP_SECRET });
      const timestamp = Date.now();
      const delta = totp.validate({
        token: String(otp || ""),
        window: 1,
        timestamp,
      });
      if (
        delta === null ||
        !(
          await rateLimit({
            identifier: "admin-otp:" + (Math.floor(timestamp / 30000) + delta),
            windowMs: 120000,
            limit: 1,
          })
        ).success
      )
        return NextResponse.json(
          { error: "Enter a fresh authenticator code." },
          { status: 401 },
        );
    }
    const token = createSessionToken();

    const response = NextResponse.json({ success: true });
    response.cookies.set("covra_admin_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return response;
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
