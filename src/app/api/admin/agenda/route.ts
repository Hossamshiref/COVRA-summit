import sharp from "sharp";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin as db } from "@/lib/supabase";
import { isAdminAuthenticated } from "@/lib/admin-auth";

const agenda = z
  .array(
    z.object({
      time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      title: z.string().trim().min(1).max(140),
      titleAr: z.string().trim().max(140).optional(),
      speaker: z.string().trim().max(120).optional(),
      details: z.string().trim().max(500).optional(),
      detailsAr: z.string().trim().max(500).optional(),
    }),
  )
  .max(80);
export async function GET() {
  if (!(await isAdminAuthenticated()))
    return new NextResponse(null, { status: 401 });
  const { data, error } = await db!
    .from("summit_settings")
    .select("agenda,published,poster")
    .single();
  return NextResponse.json(data, {
    status: error ? 503 : 200,
    headers: { "Cache-Control": "private,no-store" },
  });
}
export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated()))
    return new NextResponse(null, { status: 401 });
  try {
    const form = await req.formData();
    const sessions = agenda
      .parse(JSON.parse(String(form.get("agenda"))))
      .sort((a, b) => a.time.localeCompare(b.time));
    const file = form.get("poster");
    const { data: current, error } = await db!
      .from("summit_settings")
      .select("poster")
      .single();
    if (error) throw error;
    let poster = form.has("remove") ? null : current.poster;
    if (file instanceof File && file.size) {
      if (file.size > 4000000) throw Error();
      const image = sharp(Buffer.from(await file.arrayBuffer()), {
        limitInputPixels: 24000000,
      });
      if (
        !["jpeg", "png", "webp"].includes((await image.metadata()).format || "")
      )
        throw Error();
      const bytes = await image
        .rotate()
        .resize({
          width: 2000,
          height: 3200,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 88 })
        .toBuffer();
      if (bytes.length > 1500000) throw Error();
      poster = "data:image/webp;base64," + bytes.toString("base64");
    }
    const published =
      form.get("published") === "yes" && !!(sessions.length || poster);
    const saved = await db!
      .from("summit_settings")
      .update({ agenda: sessions, poster, published })
      .eq("singleton", true)
      .select("agenda,published,poster")
      .single();
    if (saved.error) throw saved.error;
    return NextResponse.json(saved.data);
  } catch {
    return NextResponse.json(
      {
        error: "Check session times, titles, and image size. No changes saved.",
      },
      { status: 400 },
    );
  }
}
