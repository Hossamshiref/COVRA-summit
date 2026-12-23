import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { initializePaymobPayment, isPaymobEnabled } from "@/lib/paymob";
import { issueTicketsAndNotify } from "@/lib/ticket-issuance";
import { rateLimit } from "@/lib/rate-limit";
import { Order } from "@/types";

const TICKET_PRICE = 650;
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/heic",
]);

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().min(7).max(30),
  jobTitle: z.string().trim().max(120).optional(),
  company: z.string().trim().max(120).optional(),
  quantity: z.number().int().min(1).max(10),
  promoCode: z.string().trim().max(40).nullable().optional(),
  referralCode: z.string().trim().max(40).nullable().optional(),
  paymentMethod: z.enum(["paymob", "instapay"]).optional(),
  instapaySender: z.string().trim().max(120).nullable().optional(),
  instapayReference: z.string().trim().max(80).nullable().optional(),
});

async function uploadReceiptImage(
  file: File
): Promise<{ path: string; hash: string } | { error: string }> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    return { error: "Please upload a valid image (PNG, JPG, or WEBP)." };
  }
  if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) {
    return { error: "Receipt image must be under 5 MB." };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const safeExt = ["png", "jpg", "jpeg", "webp", "heic"].includes(ext) ? ext : "png";
  const filePath = `${Date.now()}-${Math.random().toString(36).slice(2)}.${safeExt}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const hash = crypto.createHash("sha256").update(buffer).digest("hex");

  // Reject exact duplicate receipt screenshots already used on paid/pending orders
  const { data: existingHashOrder } = await supabase
    .from("orders")
    .select("id")
    .eq("instapay_receipt_hash", hash)
    .in("payment_status", ["paid", "pending"])
    .limit(1)
    .maybeSingle();

  if (existingHashOrder) {
    return {
      error:
        "This transfer screenshot has already been submitted for another order. Please upload the new transfer receipt.",
    };
  }

  let { error: uploadError } = await supabase.storage
    .from("receipts")
    .upload(filePath, buffer, {
      contentType: file.type || "image/png",
      upsert: false,
    });

  // Auto-create private receipts bucket if missing
  if (
    uploadError &&
    (uploadError.message.toLowerCase().includes("not found") ||
      uploadError.message.toLowerCase().includes("bucket"))
  ) {
    await supabase.storage.createBucket("receipts", { public: false });
    const retry = await supabase.storage
      .from("receipts")
      .upload(filePath, buffer, {
        contentType: file.type || "image/png",
        upsert: false,
      });
    uploadError = retry.error;
  }

  if (uploadError) {
    console.error("Receipt upload failed:", uploadError);
    return { error: "Could not upload the receipt. Please try again." };
  }

  return { path: filePath, hash };
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const limiter = rateLimit({
      identifier: `create-order:${ip}`,
      limit: 12,
      windowMs: 60_000,
    });
    if (!limiter.success) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    let rawBody: Record<string, unknown> = {};
    let receiptFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      rawBody = {
        fullName: formData.get("fullName"),
        email: formData.get("email"),
        phone: formData.get("phone"),
        jobTitle: formData.get("jobTitle") || "",
        company: formData.get("company") || "",
        quantity: Number(formData.get("quantity")),
        promoCode: formData.get("promoCode") || null,
        referralCode: formData.get("referralCode") || null,
        paymentMethod: formData.get("paymentMethod") || "instapay",
        instapaySender: formData.get("instapaySender") || null,
        instapayReference: formData.get("instapayReference") || null,
      };
      const maybeFile = formData.get("receipt");
      if (maybeFile instanceof File && maybeFile.size > 0) {
        receiptFile = maybeFile;
      }
    } else {
      const body = await req.json();
      rawBody = {
        ...body,
        quantity: Number(body.quantity),
        promoCode: body.promoCode || null,
        referralCode: body.referralCode || null,
      };
    }

    const parsed = schema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check your registration details and try again." },
        { status: 400 }
      );
    }

    const {
      fullName,
      email,
      phone,
      jobTitle,
      company,
      quantity,
      promoCode,
      referralCode,
      paymentMethod = "instapay",
      instapaySender,
      instapayReference,
    } = parsed.data;

    if (paymentMethod === "paymob" && !isPaymobEnabled) {
      return NextResponse.json({ error: "Card payment is not available yet. Please use InstaPay." }, { status: 400 });
    }
    if (paymentMethod === "instapay" && !process.env.INSTAPAY_HANDLE && !process.env.INSTAPAY_LINK) {
      return NextResponse.json({ error: "InstaPay is temporarily unavailable." }, { status: 503 });
    }

    const subtotal = quantity * TICKET_PRICE;
    let discountAmount = 0;
    let finalAmount = subtotal;
    let appliedCode: string | null = null;
    let appliedReferral: string | null = null;

    if (referralCode) {
      const normalizedRef = referralCode.trim().toLowerCase();
      if (/^[a-z0-9][a-z0-9_-]*$/i.test(normalizedRef)) {
        const { data: refLink } = await supabase
          .from("referral_links")
          .select("code, is_active")
          .eq("code", normalizedRef)
          .maybeSingle();
        appliedReferral = refLink ? refLink.code : normalizedRef;
      }
    }

    if (promoCode) {
      const normalized = promoCode.trim().toUpperCase();
      const { data: promo } = await supabase
        .from("promo_codes")
        .select("*")
        .eq("code", normalized)
        .eq("is_active", true)
        .maybeSingle();

      if (!promo) {
        return NextResponse.json({ error: "Invalid promo code" }, { status: 400 });
      }
      if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
        return NextResponse.json({ error: "Promo code expired" }, { status: 400 });
      }
      if (promo.max_uses != null) {
        const remaining = Number(promo.max_uses) - Number(promo.used_count || 0);
        if (remaining <= 0) {
          return NextResponse.json(
            { error: "Promo code usage limit reached" },
            { status: 400 }
          );
        }
        if (quantity > remaining) {
          return NextResponse.json(
            {
              error: `This promo code only has ${remaining} ticket use${
                remaining === 1 ? "" : "s"
              } remaining.`,
            },
            { status: 400 }
          );
        }
      }

      if (promo.discount_type === "percentage") {
        discountAmount = Math.round(
          (subtotal * Number(promo.discount_value)) / 100
        );
      } else {
        discountAmount = Math.round(Number(promo.discount_value));
      }
      discountAmount = Math.min(discountAmount, subtotal);
      finalAmount = Math.max(0, subtotal - discountAmount);
      appliedCode = promo.code;
    }

    // Validate InstaPay transfer details when paid via InstaPay
    let receiptPath: string | null = null;
    let receiptHash: string | null = null;
    const normalizedRef = instapayReference?.trim().toUpperCase() || null;

    if (finalAmount > 0 && paymentMethod === "instapay") {
      if (!instapaySender || instapaySender.trim().length < 3) {
        return NextResponse.json(
          { error: "Please enter the InstaPay handle or phone number you transferred from." },
          { status: 400 }
        );
      }
      if (!normalizedRef || normalizedRef.length < 4) {
        return NextResponse.json(
          { error: "Please enter the transaction reference number from your InstaPay receipt." },
          { status: 400 }
        );
      }
      if (!receiptFile) {
        return NextResponse.json(
          { error: "Please upload a screenshot of your InstaPay transfer." },
          { status: 400 }
        );
      }

      // Limit pending InstaPay queue spam per email
      const { count: pendingCount } = await supabase
        .from("orders")
        .select("*", { count: "exact", head: true })
        .eq("user_email", email.toLowerCase())
        .eq("payment_method", "instapay")
        .eq("payment_status", "pending");

      if ((pendingCount ?? 0) >= 2) {
        return NextResponse.json(
          {
            error:
              "You already have pending InstaPay transfers under review. Please wait for confirmation before submitting another.",
          },
          { status: 429 }
        );
      }

      // Reject duplicate transaction reference numbers
      const { data: existingRefOrder } = await supabase
        .from("orders")
        .select("id")
        .eq("instapay_reference", normalizedRef)
        .in("payment_status", ["paid", "pending"])
        .limit(1)
        .maybeSingle();

      if (existingRefOrder) {
        return NextResponse.json(
          {
            error:
              "This InstaPay transaction reference number has already been used for another order.",
          },
          { status: 409 }
        );
      }

      const uploaded = await uploadReceiptImage(receiptFile);
      if ("error" in uploaded) {
        return NextResponse.json({ error: uploaded.error }, { status: 400 });
      }
      receiptPath = uploaded.path;
      receiptHash = uploaded.hash;
    }

    const effectiveMethod =
      finalAmount === 0 ? "free_promo" : paymentMethod;

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert([
        {
          user_name: fullName,
          user_email: email.toLowerCase(),
          user_phone: phone,
          job_title: jobTitle || null,
          company: company || null,
          standard_count: quantity,
          premium_count: 0,
          total_amount: finalAmount,
          payment_status: finalAmount === 0 ? "paid" : "pending",
          status: finalAmount === 0 ? "paid" : "pending",
          payment_method: effectiveMethod,
          instapay_sender:
            effectiveMethod === "instapay" ? instapaySender?.trim() || null : null,
          instapay_reference:
            effectiveMethod === "instapay" ? normalizedRef : null,
          instapay_receipt_path: receiptPath,
          instapay_receipt_hash: receiptHash,
          promo_code: appliedCode,
          referral_code: appliedReferral,
        },
      ])
      .select()
      .single();

    if (orderError) {
      console.error(orderError);
      return NextResponse.json({ error: "Could not create the order. Please try again." }, { status: 500 });
    }

    // ===== Free checkout (100% promo or zero total): issue tickets immediately =====
    if (finalAmount === 0) {
      const tickets = await issueTicketsAndNotify(
        order as Order & { promo_code?: string | null }
      );

      return NextResponse.json({
        success: true,
        orderId: order.id,
        totalAmount: 0,
        freeCheckout: true,
        promoCode: appliedCode,
        ticketIds: tickets.map((t) => t.id),
        successUrl: `/order/${order.id}`,
        paymentUrl: `/order/${order.id}`,
      });
    }

    // ===== InstaPay: pending admin review =====
    if (effectiveMethod === "instapay") {
      return NextResponse.json({
        success: true,
        orderId: order.id,
        totalAmount: finalAmount,
        paymentMethod: "instapay",
        pendingReview: true,
        successUrl: `/order/${order.id}`,
      });
    }

    // ===== Paid via Paymob =====
    const payment = await initializePaymobPayment({
      orderId: order.id,
      amountEgp: finalAmount,
      userName: fullName,
      userEmail: email.toLowerCase(),
      userPhone: phone,
    });

    if (payment.paymobOrderId) {
      await supabase
        .from("orders")
        .update({ paymob_order_id: payment.paymobOrderId })
        .eq("id", order.id);
    }

    return NextResponse.json({
      success: true,
      orderId: order.id,
      totalAmount: finalAmount,
      paymentUrl: payment.iframeUrl,
      isMock: payment.isMock,
      promoCode: appliedCode,
    });
  } catch (err: unknown) {
    console.error(err);
    return NextResponse.json({ error: "Something went wrong. Please try again or contact support." }, { status: 500 });
  }
}
