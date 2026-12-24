import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { supabaseAdmin as serviceClient } from "@/lib/supabase";
import { z } from "zod";

const supabase = serviceClient!;

const createSchema = z.object({
  code: z.string().trim().min(2).max(40),
  discount_type: z.enum(["percentage", "fixed"]),
  discount_value: z.number().int().min(1),
  max_uses: z.number().int().min(1).nullable().optional(),
  is_active: z.boolean().optional(),
  expires_at: z.string().nullable().optional(),
});

export async function GET() {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("promo_codes")
    .select("*")
    .order("created_at", { ascending: false });

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ codes: data });
}

export async function POST(req: NextRequest) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse({
      ...body,
      discount_value: Number(body.discount_value),
      max_uses: body.max_uses ? Number(body.max_uses) : null,
      expires_at: body.expires_at || null,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid promo code fields" },
        { status: 400 },
      );
    }

    const v = parsed.data;
    if (v.discount_type === "percentage" && v.discount_value > 100) {
      return NextResponse.json(
        { error: "Percentage discount cannot exceed 100%" },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from("promo_codes")
      .insert([
        {
          code: v.code.toUpperCase(),
          discount_type: v.discount_type,
          discount_value: v.discount_value,
          max_uses: v.max_uses ?? null,
          is_active: v.is_active ?? true,
          expires_at: v.expires_at
            ? new Date(v.expires_at).toISOString()
            : null,
        },
      ])
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "This code already exists" },
          { status: 400 },
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ code: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { id } = body;
    if (!id)
      return NextResponse.json({ error: "ID required" }, { status: 400 });

    const updates: Record<string, unknown> = {};
    if (typeof body.is_active === "boolean") updates.is_active = body.is_active;
    if (body.discount_type === "percentage" || body.discount_type === "fixed") {
      updates.discount_type = body.discount_type;
    }
    if (body.discount_value !== undefined) {
      const val = Number(body.discount_value);
      if (!Number.isFinite(val) || val < 1) {
        return NextResponse.json(
          { error: "Invalid discount value" },
          { status: 400 },
        );
      }
      if (
        (body.discount_type || updates.discount_type) === "percentage" &&
        val > 100
      ) {
        return NextResponse.json(
          { error: "Percentage discount cannot exceed 100%" },
          { status: 400 },
        );
      }
      updates.discount_value = Math.round(val);
    }
    if (body.max_uses !== undefined) {
      updates.max_uses = body.max_uses ? Number(body.max_uses) : null;
    }
    if (body.expires_at !== undefined) {
      updates.expires_at = body.expires_at
        ? new Date(body.expires_at).toISOString()
        : null;
    }

    const { data, error } = await supabase
      .from("promo_codes")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ code: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  const { error } = await supabase.from("promo_codes").delete().eq("id", id);
  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
