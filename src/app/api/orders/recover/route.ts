import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { bookingId, grant } from "@/lib/access";
import { rateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase";

// A lost create response must not start another payment. Accept only the
// original tab's private submission key, never a public order ID or CV reference.
export async function POST(req: NextRequest) {
  const empty = (status: number) => new NextResponse(null, { status });
  if (
    req.headers.get("origin") !==
    new URL(process.env.NEXT_PUBLIC_BASE_URL || req.url).origin
  )
    return empty(403);
  const input = z
    .object({ id: z.string().uuid() })
    .strict()
    .safeParse(await req.json().catch(() => null));
  if (!input.success) return empty(400);
  try {
    const limit = await rateLimit({
      identifier: "checkout-recovery:" + req.headers.get("x-forwarded-for"),
      limit: 20,
    });
    if (!supabaseAdmin || limit.unavailable) return empty(503);
    if (!limit.success) return empty(429);
    const id = bookingId(input.data.id);
    const { data, error } = await supabaseAdmin
      .from("orders")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (error) return empty(503);
    if (data?.id !== id) return empty(204);
    return grant(
      NextResponse.json(
        { orderId: id },
        { headers: { "Cache-Control": "private, no-store" } },
      ),
      "order",
      id,
    );
  } catch {
    return empty(503);
  }
}
