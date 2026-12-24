import { NextRequest, NextResponse } from "next/server";
import { allowed } from "@/lib/access";
import { rateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase";
import { notifyOrder } from "@/lib/ticket-issuance";
import { transfer } from "@/lib/transfer";
import { discardReceipt } from "@/lib/receipts";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ orderId: string }> },
) {
  const { orderId: id } = await params;
  if (!(await allowed(req, "order", id)))
    return new NextResponse(null, { status: 403 });
  if (
    !(
      await rateLimit({
        identifier: "replace:" + id,
        limit: 4,
        windowMs: 300000,
      })
    ).success
  )
    return new NextResponse(null, { status: 429 });
  try {
    const proof = await transfer(await req.formData());
    const { data, error } = await supabaseAdmin!
      .from("orders")
      .update({
        ...proof,
        replacement_requested: false,
        review_note: null,
        reviewed_by: "customer",
      })
      .eq("id", id)
      .eq("payment_method", "instapay")
      .eq("payment_status", "pending")
      .eq("replacement_requested", true)
      .select()
      .maybeSingle();
    if (error || !data) {
      if (!error || error.code === "23505")
        await discardReceipt(proof.instapay_receipt_path);
      return NextResponse.json(
        { error: "Check reference or refresh the order." },
        { status: 409 },
      );
    }
    await notifyOrder(data, "receipt");
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Check the receipt details." },
      { status: 400 },
    );
  }
}
