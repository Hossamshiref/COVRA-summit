import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isAdminAuthenticated } from "@/lib/admin-auth";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(req: NextRequest) {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const orderId = req.nextUrl.searchParams.get("orderId");
  if (!orderId) {
    return NextResponse.json({ error: "orderId required" }, { status: 400 });
  }

  const { data: order, error } = await supabase
    .from("orders")
    .select("instapay_receipt_path")
    .eq("id", orderId)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!order?.instapay_receipt_path) {
    return NextResponse.json({ error: "No receipt found" }, { status: 404 });
  }

  const { data: fileData, error: dlError } = await supabase.storage
    .from("receipts")
    .download(order.instapay_receipt_path);

  if (dlError || !fileData) {
    return NextResponse.json(
      { error: dlError?.message || "Failed to load receipt image" },
      { status: 404 }
    );
  }

  const arrayBuffer = await fileData.arrayBuffer();
  const ext = order.instapay_receipt_path.split(".").pop()?.toLowerCase() || "png";
  const contentType =
    ext === "jpg" || ext === "jpeg"
      ? "image/jpeg"
      : ext === "webp"
      ? "image/webp"
      : "image/png";

  return new NextResponse(Buffer.from(arrayBuffer), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, no-store",
    },
  });
}
