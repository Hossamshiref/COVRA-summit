import { NextRequest, NextResponse } from "next/server";
import { bookingId, grant } from "@/lib/access";
import { z } from "zod";
import { summit, reference } from "@/lib/event";
import { supabaseAdmin } from "@/lib/supabase";
import { rateLimit } from "@/lib/rate-limit";
export async function POST(req: NextRequest) {
  const data = z
    .object({
      id: z.string().uuid(),
      quantity: z.number().int().min(1).max(summit.maxQuantity),
      code: z.string().trim().max(40).optional(),
    })
    .safeParse(await req.json().catch(() => null));
  if (!data.success)
    return NextResponse.json(
      { error: "Invalid booking details." },
      { status: 400 },
    );
  const { id, quantity, code } = data.data;
  const ip = req.headers.get("x-forwarded-for") || "local";
  const limit = await rateLimit({
    identifier: "hold:" + ip,
    limit: 6,
    windowMs: 1200000,
  });
  if (
    limit.unavailable ||
    (process.env.TICKET_ACCESS_SECRET || process.env.ADMIN_AUTH_SECRET || "")
      .length < 16
  )
    return NextResponse.json({ error: "Booking unavailable" }, { status: 503 });
  if (!limit.success)
    return NextResponse.json(
      { error: "Please wait before reserving again." },
      { status: 429 },
    );
  const { data: hold, error } = await supabaseAdmin!
    .rpc("hold_seats", {
      hold_id: bookingId(id),
      quantity,
      discount_code: code?.toUpperCase() || null,
      unit_price: summit.price,
    })
    .single<{ amount: number; expires: string }>();
  if (error?.message === "submitted") {
    const orderId = bookingId(id);
    return grant(NextResponse.json({ orderId }), "order", orderId);
  }
  if (error || !hold)
    return NextResponse.json(
      {
        error:
          error?.message === "capacity"
            ? "This quantity is currently unavailable."
            : error?.message === "promo"
              ? "This code is unavailable for this quantity."
              : "Could not hold your seats. Try again.",
      },
      { status: 409 },
    );
  return NextResponse.json({
    amount: hold.amount,
    expires: hold.expires,
    reference: reference(bookingId(id)),
  });
}
export async function DELETE(req: NextRequest) {
  const id = z
    .string()
    .uuid()
    .safeParse((await req.json().catch(() => null))?.id);
  if (!id.success) return new NextResponse(null, { status: 400 });
  const { error } = await supabaseAdmin!
    .from("seat_holds")
    .delete()
    .eq("id", bookingId(id.data));
  return new NextResponse(null, { status: error ? 503 : 204 });
}
