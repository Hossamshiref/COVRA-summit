import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { rateLimit } from "@/lib/rate-limit";
import { browsers, causes, screens } from "@/lib/browser-events";
import { z } from "zod";

const browserReport = z
  .object({
    screen: z.enum(screens),
    kind: z.enum(["Script", "Promise"]),
    cause: z.enum(causes),
    browser: z.enum(browsers),
    layout: z.enum(["Mobile", "Desktop"]),
    language: z.enum(["ar", "en"]),
    source: z.enum(["Site", "External", "Unknown"]),
    chunk: z
      .string()
      .regex(/^[a-f0-9]{16}$/)
      .optional(),
    line: z.number().int().min(0).max(10000000),
    column: z.number().int().min(0).max(10000000),
  })
  .strict();

export async function POST(req: NextRequest) {
  const empty = () => new Response(null, { status: 204 });
  if (
    req.headers.get("dnt") === "1" ||
    req.headers.get("sec-fetch-site") === "cross-site" ||
    Number(req.headers.get("content-length")) > 512
  )
    return empty();
  const step = await req.text();
  if (step.length > 512) return empty();
  if (req.headers.get("content-type")?.split(";")[0] === "application/json") {
    let parsed;
    try {
      parsed = browserReport.safeParse(JSON.parse(step));
    } catch {
      return empty();
    }
    if (!parsed.success) return empty();
    const limit = await rateLimit({
      identifier: "browser-report:" + req.headers.get("x-forwarded-for"),
      limit: 12,
    });
    if (!limit.success) return empty();
    const e = parsed.data;
    const detail = [
      e.kind + " · " + e.cause,
      e.browser + " / " + e.layout + " / " + e.language,
      e.source +
        (e.chunk ? " " + e.chunk : "") +
        (e.line ? " " + e.line + ":" + e.column : ""),
      process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7),
    ]
      .filter(Boolean)
      .join(" · ");
    await Promise.all([
      supabaseAdmin!.rpc("count_visit", { step: "error" }),
      supabaseAdmin!.from("activity").insert({
        actor: "browser",
        action: "browser_error",
        subject: e.screen,
        detail,
      }),
    ]);
    return empty();
  }
  if (
    ["home", "register", "checkout", "error"].includes(step) &&
    (
      await rateLimit({
        identifier: "metrics:" + req.headers.get("x-forwarded-for"),
        limit: 60,
      })
    ).success
  )
    await supabaseAdmin!.rpc("count_visit", { step });
  return empty();
}
