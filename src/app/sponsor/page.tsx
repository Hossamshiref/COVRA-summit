"use client";
import { useState } from "react";
import { useText, Help } from "@/components/AppShell";
import { digits } from "@/lib/draft";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
export default function Sponsor() {
  const t = useText();
  const [sent, done] = useState(false),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  if (sent)
    return (
      <section className="cv-form" role="status">
        <CheckCircle2 size={40} color="#0d7469" />
        <h1 className="cv-title">{t("Request received", "استلمنا طلبك")}</h1>
        <p>
          {t(
            "The partnerships team will review your request and contact you using the details you provided.",
            "فريق الشراكات هيراجع الطلب ويتواصل معاك على البيانات اللي سجلتها.",
          )}
        </p>
        <Link className="cv-btn" href="/">
          {t("Back to home", "ارجع للرئيسية")}
        </Link>
      </section>
    );
  return (
    <form
      className="cv-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = Object.fromEntries(new FormData(e.currentTarget));
        const phone = digits(String(data.phone)).replace(/[\s()-]/g, "");
        if (!/^\+?\d{7,15}$/.test(phone))
          return say(t("Check your contact number.", "راجع رقم التواصل."));
        wait(true);
        say("");
        try {
          const res = await fetch("/api/sponsor", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...data, phone }),
          });
          if (res.status === 429)
            return say(
              t(
                "Please wait a minute and try again.",
                "استنى دقيقة وجرب تاني.",
              ),
            );
          if (!res.ok) throw Error();
          done(true);
          window.scrollTo(0, 0);
        } catch {
          say(
            t(
              "We couldn’t confirm receipt. Email us for help.",
              "مقدرناش نأكد استلام الطلب. تواصل معانا بالإيميل.",
            ),
          );
        } finally {
          wait(false);
        }
      }}
    >
      <p className="lab-kicker">COVRA SUMMIT ’27</p>
      <h1 className="cv-title">{t("Be a Sponsor", "كن راعيًا للقمة")}</h1>
      <p>
        {t(
          "Tell us about your company and what you’d like to achieve at the palace on 30 January.",
          "عرّفنا بشركتك والهدف من مشاركتك في القمة يوم ٣٠ يناير في قصر السلطان حسين كامل.",
        )}
      </p>
      {(
        [
          ["company", t("Company", "الشركة"), "text", "organization", 140],
          ["name", t("Contact name", "اسم مسؤول التواصل"), "text", "name", 100],
          ["email", t("Work email", "إيميل العمل"), "email", "email", 254],
          ["phone", t("Phone", "رقم التواصل"), "tel", "tel", 24],
          [
            "social",
            t("Company link · optional", "رابط الشركة · اختياري"),
            "url",
            "url",
            1000,
          ],
        ] as const
      ).map(([key, label, type, auto, max]) => (
        <label key={key}>
          {label}
          <input
            name={key}
            type={type}
            className="cv-field"
            required={key !== "social"}
            minLength={key === "name" ? 2 : 1}
            maxLength={max}
            dir={type === "text" ? "auto" : "ltr"}
            autoComplete={auto}
            placeholder={type === "url" ? "https://…" : undefined}
          />
        </label>
      ))}
      <label>
        {t("Partnership goals · optional", "أهداف الرعاية · اختياري")}
        <textarea
          className="cv-field"
          name="message"
          maxLength={3000}
          rows={3}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="cv-btn" disabled={busy}>
        {busy ? "…" : t("Send inquiry", "ابعت طلب الرعاية")}
        <ArrowUpRight size={18} />
      </button>
      <Help />
    </form>
  );
}
