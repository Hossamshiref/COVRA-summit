import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const codeSchema = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, {
    message:
      "Code must start with a letter or number and only contain letters, numbers, - or _",
  });

const createSchema = z.object({
  code: codeSchema,
  name: z.string().trim().min(1).max(120),
  notes: z.string().trim().max(500).nullable().optional(),
  is_active: z.boolean().optional(),
});

export async function GET() {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: links, error } = await supabase
    .from("referral_links")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Aggregate paid ticket counts per referral_code AND direct (no referral_code)
  const { data: orders } = await supabase
    .from("orders")
    .select("referral_code, standard_count, premium_count, payment_status, status, total_amount")
    .limit(10000);

  const stats: Record<
    string,
    { tickets: number; orders: number; revenue: number }
  > = {};
  const directStats = { tickets: 0, orders: 0, revenue: 0 };

  for (const o of orders || []) {
    const paid = String(o.payment_status || o.status || "").toLowerCase() === "paid";
    if (!paid) continue;
    const qty = Number(o.standard_count || 0) + Number(o.premium_count || 0);
    const amount = Number(o.total_amount || 0);
    const code = String(o.referral_code || "").trim().toLowerCase();

    if (!code) {
      directStats.tickets += qty;
      directStats.orders += 1;
      directStats.revenue += amount;
      continue;
    }

    if (!stats[code]) stats[code] = { tickets: 0, orders: 0, revenue: 0 };
    stats[code].tickets += qty;
    stats[code].orders += 1;
    stats[code].revenue += amount;
  }

  const enriched = (links || []).map((link) => {
    const key = String(link.code || "").toLowerCase();
    const s = stats[key] || { tickets: 0, orders: 0, revenue: 0 };
    return {
      ...link,
      tickets_sold: s.tickets,
      orders_count: s.orders,
      revenue: s.revenue,
    };
  });

  return NextResponse.json({ links: enriched, directStats });
}

export async function POST(req: NextRequest) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse({
      ...body,
      notes: body.notes || null,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid fields" },
        { status: 400 }
      );
    }

    const v = parsed.data;
    const code = v.code.toLowerCase();

    const { data, error } = await supabase
      .from("referral_links")
      .insert([
        {
          code,
          name: v.name,
          notes: v.notes ?? null,
          is_active: v.is_active ?? true,
        },
      ])
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "This referral code already exists" },
          { status: 400 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ link: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { id } = body;
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    const updates: Record<string, unknown> = {};

    if (typeof body.name === "string") {
      const name = body.name.trim();
      if (!name || name.length > 120) {
        return NextResponse.json({ error: "Invalid name" }, { status: 400 });
      }
      updates.name = name;
    }

    if (body.notes !== undefined) {
      updates.notes =
        body.notes === null || body.notes === ""
          ? null
          : String(body.notes).trim().slice(0, 500);
    }

    if (typeof body.is_active === "boolean") {
      updates.is_active = body.is_active;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("referral_links")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ link: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  const { error } = await supabase.from("referral_links").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
