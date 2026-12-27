import { mailReady } from "@/lib/mail-transport";
import { NextRequest, NextResponse } from "next/server";
import {
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import { privateLink } from "@/lib/access";
import {
  recoverablePasses,
  recoverableReviews,
} from "@/lib/recoverable-passes";
import { rateLimit } from "@/lib/rate-limit";
import { sendTicketLookupEmail, sendCode } from "@/lib/resend";

async function links(email: string) {
  // Only buyers can access their pending order. Guests can recover just their own confirmed passes.
  const [ids, reviews] = await Promise.all([
    recoverablePasses({ email }),
    recoverableReviews({ email }),
  ]);
  return { urls: ids.map((id) => privateLink("ticket", id)), reviews };
}
function mac(email: string, nonce: string, expires: string, code: string) {
  const key = process.env.TICKET_ACCESS_SECRET || process.env.ADMIN_AUTH_SECRET;
  if (!key || key.length < 16) throw Error();
  return createHmac("sha256", key)
    .update(JSON.stringify(["recovery", email, nonce, expires, code]))
    .digest("hex");
}
export async function POST(req: NextRequest) {
  const fail = (status: number) =>
    NextResponse.json(
      { error: "Please check the email or code and try again." },
      { status },
    );
  try {
    if (!mailReady()) return fail(503);
    const input = z
      .object({
        email: z.string().trim().email().max(254).toLowerCase(),
        action: z.enum(["links", "send", "check"]).default("links"),
        code: z.string().max(10).optional(),
      })
      .safeParse(await req.json());
    if (!input.success) return fail(400);
    const { email, action, code } = input.data;
    const check = action === "check";
    const ip = req.headers.get("x-forwarded-for") || "local";
    for (const [key, limit] of [
      ["ip:" + ip, check ? 24 : 12],
      ["email:" + email, check ? 6 : 3],
    ] as const) {
      if (
        !(
          await rateLimit({
            identifier: "email-recovery:" + check + key,
            limit,
            windowMs: 600000,
          })
        ).success
      )
        return fail(429);
    }
    if (check) {
      const [nonce, expires, signature] = (
        req.cookies.get("cv_recovery")?.value || ""
      ).split(".");
      if (
        !code ||
        !signature ||
        !(+expires > Date.now()) ||
        signature.length !== 64 ||
        !timingSafeEqual(
          Buffer.from(signature),
          Buffer.from(mac(email, nonce, expires, code)),
        )
      )
        return fail(400);
      if (
        !(
          await rateLimit({
            identifier: "redeemed:" + nonce,
            limit: 1,
            windowMs: 600000,
          })
        ).success
      )
        return fail(400);
      const response = NextResponse.json(await links(email), {
        headers: { "Cache-Control": "private,no-store" },
      });
      response.cookies.delete("cv_recovery");
      return response;
    }
    const response = NextResponse.json({ success: true });
    const { urls, reviews } = await links(email);
    const found = urls.length || reviews.length;
    if (action === "links") {
      if (found) await sendTicketLookupEmail(email, urls, reviews);
    } else {
      const nonce = randomUUID(),
        expires = String(Date.now() + 600000),
        pin = String(randomInt(100000, 1000000));
      response.cookies.set(
        "cv_recovery",
        [nonce, expires, mac(email, nonce, expires, pin)].join("."),
        {
          httpOnly: true,
          sameSite: "strict",
          secure: process.env.NODE_ENV === "production",
          maxAge: 600,
          path: "/",
        },
      );
      if (found) await sendCode(email, pin);
    }
    return response;
  } catch {
    return fail(503);
  }
}
