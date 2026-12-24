import { adminImage } from "@/lib/admin-image";
import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function GET() {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("sponsors")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ sponsors: data });
}

export async function POST(req: NextRequest) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const formData = await req.formData();
    const name = formData.get("name") as string;
    const tier = (formData.get("tier") as string) || null;
    const website_url =
      String(formData.get("website_url") || "").trim() || null;
    if (
      website_url &&
      !(URL.canParse(website_url) && new URL(website_url).protocol === "https:")
    )
      return NextResponse.json(
        { error: "Enter an HTTPS website" },
        { status: 400 },
      );
    const sort_order = parseInt(
      (formData.get("sort_order") as string) || "0",
      10,
    );
    const is_active = formData.get("is_active") !== "false";
    const image = formData.get("image") as File | null;

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    let image_url: string | null = null;

    if (image && image.size > 0) {
      const img = await adminImage(image);
      if (!img)
        return NextResponse.json(
          { error: "Use JPEG, PNG or WebP up to 4 MB" },
          { status: 400 },
        );
      const { buffer, fileName } = img;

      const { error: uploadError } = await supabase.storage
        .from("sponsors")
        .upload(fileName, buffer, { contentType: "image/webp", upsert: false });

      if (uploadError) {
        return NextResponse.json(
          { error: "Image upload failed: " + uploadError.message },
          { status: 500 },
        );
      }

      const { data: urlData } = supabase.storage
        .from("sponsors")
        .getPublicUrl(fileName);
      image_url = urlData.publicUrl;
    }

    const { data, error } = await supabase
      .from("sponsors")
      .insert([{ name, tier, website_url, sort_order, is_active, image_url }])
      .select()
      .single();

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ sponsor: data });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Server error" },
      { status: 500 },
    );
  }
}

export async function PUT(req: NextRequest) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const formData = await req.formData();
    const id = formData.get("id") as string;
    const name = formData.get("name") as string;
    const tier = (formData.get("tier") as string) || null;
    const website_url =
      String(formData.get("website_url") || "").trim() || null;
    if (
      website_url &&
      !(URL.canParse(website_url) && new URL(website_url).protocol === "https:")
    )
      return NextResponse.json(
        { error: "Enter an HTTPS website" },
        { status: 400 },
      );
    const sort_order = parseInt(
      (formData.get("sort_order") as string) || "0",
      10,
    );
    const is_active = formData.get("is_active") !== "false";
    const image = formData.get("image") as File | null;

    if (!id || !name) {
      return NextResponse.json(
        { error: "ID and name are required" },
        { status: 400 },
      );
    }

    const updates: any = { name, tier, website_url, sort_order, is_active };

    if (image && image.size > 0) {
      const img = await adminImage(image);
      if (!img)
        return NextResponse.json(
          { error: "Use JPEG, PNG or WebP up to 4 MB" },
          { status: 400 },
        );
      const { buffer, fileName } = img;

      const { error: uploadError } = await supabase.storage
        .from("sponsors")
        .upload(fileName, buffer, { contentType: "image/webp", upsert: false });

      if (uploadError) {
        return NextResponse.json(
          { error: "Image upload failed: " + uploadError.message },
          { status: 500 },
        );
      }

      const { data: urlData } = supabase.storage
        .from("sponsors")
        .getPublicUrl(fileName);
      updates.image_url = urlData.publicUrl;
    }

    const { data, error } = await supabase
      .from("sponsors")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ sponsor: data });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  const { error } = await supabase.from("sponsors").delete().eq("id", id);
  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
