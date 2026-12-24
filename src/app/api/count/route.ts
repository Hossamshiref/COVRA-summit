import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { rateLimit } from "@/lib/rate-limit";
export async function POST(req: NextRequest) {
  const step = await req.text();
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
  return new Response(null, { status: 204 });
}
