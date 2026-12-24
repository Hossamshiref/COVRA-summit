import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(254),
  phone: z.string().min(7).max(24),
  company: z.string().trim().min(1).max(140),
  social: z
    .string()
    .url()
    .max(1000)
    .regex(/^https?:\/\//i)
    .optional()
    .nullable(),
  message: z.string().max(3000).optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
    const limiter = await rateLimit({
      identifier: `sponsor-inquiry:${ip}`,
      limit: 5,
      windowMs: 60_000,
    });
    if (!limiter.success) {
      return NextResponse.json(
        { error: "Too many submissions. Please wait a minute and try again." },
        { status: 429 },
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse({
      ...body,
      social: body.social || null,
      message: body.message || null,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please fill name, email, phone, and company correctly." },
        { status: 400 },
      );
    }

    const data = parsed.data;

    const { data: row, error } = await supabase
      .from("sponsor_inquiries")
      .insert([
        {
          name: data.name.trim(),
          email: data.email.trim().toLowerCase(),
          phone: data.phone.trim(),
          company: data.company.trim(),
          social_link: data.social?.trim() || null,
          message: data.message?.trim() || null,
          status: "new",
        },
      ])
      .select()
      .single();

    if (error) {
      console.error("sponsor_inquiries insert:", error);
      return NextResponse.json(
        {
          error:
            error.message.includes("sponsor_inquiries") ||
            error.code === "42P01"
              ? "Sponsor inbox is not set up yet. Please create the sponsor_inquiries table in Supabase."
              : error.message,
        },
        { status: 500 },
      );
    }

    // Notify team by email (best effort)
    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey) {
      try {
        const resend = new Resend(resendKey);
        const from =
          process.env.RESEND_FROM_EMAIL ||
          "COVRA Summit <tickets@mail.covra.site>";
        await resend.emails.send({
          from,
          to: "covra.team@gmail.com",
          subject: `New sponsor inquiry — ${data.company}`,
          html: `
            <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;">
              <h2 style="color:#0f2744;">New sponsor inquiry</h2>
              <p><strong>Name:</strong> ${escapeHtml(data.name)}</p>
              <p><strong>Email:</strong> ${escapeHtml(data.email)}</p>
              <p><strong>Phone:</strong> ${escapeHtml(data.phone)}</p>
              <p><strong>Company:</strong> ${escapeHtml(data.company)}</p>
              <p><strong>Social:</strong> ${
                data.social
                  ? `<a href="${escapeHtml(data.social)}">${escapeHtml(data.social)}</a>`
                  : "—"
              }</p>
              <p><strong>Message:</strong><br/>${escapeHtml(data.message || "—").replace(/\n/g, "<br/>")}</p>
              <p style="color:#64748b;font-size:13px;margin-top:24px;">
                View in admin: ${process.env.NEXT_PUBLIC_BASE_URL || "https://summit.covra.site"}/admin/sponsor-inquiries
              </p>
            </div>
          `,
        });
      } catch (emailErr) {
        console.error("Sponsor notify email failed:", emailErr);
      }
    }

    return NextResponse.json({ success: true, id: row?.id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
