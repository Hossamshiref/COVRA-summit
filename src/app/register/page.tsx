"use client";
import { useSchedule } from "@/components/Schedule";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useText, Help } from "@/components/AppShell";
import {
  Draft,
  readDraft,
  saveDraft,
  digits,
  recentOrderPath,
} from "@/lib/draft";
import { summit, venue } from "@/lib/event";
import BookingSteps from "@/components/BookingSteps";
import Link from "next/link";

const blank: Draft = {
  name: "",
  email: "",
  phone: "",
  job: "",
  company: "",
  quantity: 1,
  guests: [],
};
export default function Register() {
  const clock = useSchedule();
  const router = useRouter(),
    t = useText();
  const [blurred, blur] = useState("");
  const [recent, setRecent] = useState<string | null>(null);
  const [d, set] = useState(blank),
    [ready, init] = useState(false),
    [error, say] = useState("");
  useEffect(() => {
    const promo = new URLSearchParams(location.search)
      .get("promo")
      ?.trim()
      .toUpperCase();
    if (promo && /^[A-Z0-9_-]{1,40}$/.test(promo))
      saveDraft("promo-link", promo);
    if (readDraft("hold") && readDraft("draft")) {
      router.replace("/checkout");
      return;
    }
    saveDraft("hold", null);
    setRecent(recentOrderPath());
    set(readDraft<Draft>("draft") || blank);
    init(true);
  }, [router]);
  useEffect(() => {
    if (ready) saveDraft("draft", d);
  }, [ready, d]);
  const update = (patch: Partial<Draft>) => set({ ...d, ...patch });
  const phone = digits(d.phone)
    .replace(/[\s()-]/g, "")
    .replace(/^00/, "+")
    .replace(/^201/, "+201");
  const valid = /^(?:01[0125]\d{8}|\+[1-9]\d{7,14})$/.test(phone);
  const hint = d.email
    .replace(/@(gmial|gmai|gmal|gmail)\.(com|con|co|cm)$/i, "@gmail.com")
    .replace(/@hotmial\.com$/i, "@hotmail.com")
    .replace(/@(outlok|outloook)\.com$/i, "@outlook.com")
    .replace(/@yaho\.com$/i, "@yahoo.com");
  function next(e: React.FormEvent) {
    e.preventDefault();
    if (
      !/^\S+@[^\s@]+\.[^\s@]+$/.test(d.email) ||
      !valid ||
      d.name.trim().length < 2 ||
      d.guests
        .slice(0, d.quantity)
        .some((g) => g?.name && g.name.trim().length < 2)
    )
      return say(
        t(
          "Check the names, email and mobile number.",
          "راجع الأسماء والإيميل ورقم الموبايل.",
        ),
      );
    const guests = Array.from(
      { length: d.quantity },
      (_, i) => d.guests[i] || { name: "", email: "" },
    );
    if (!saveDraft("draft", { ...d, phone, guests }))
      return say(
        t(
          "Enable session storage to continue.",
          "فعّل تخزين بيانات الجلسة عشان تكمل.",
        ),
      );
    router.push("/checkout");
  }
  return (
    <form className="cv-form" onSubmit={next}>
      <BookingSteps step={1} />
      <h1 className="cv-title">{t("Book your pass", "احجز تذكرتك")}</h1>
      {recent && (
        <div className="cv-hint">
          {t(
            "Already submitted a booking? Check it before paying again.",
            "بعت طلب حجز؟ راجع حالته قبل أي دفع تاني.",
          )}{" "}
          <a className="font-bold underline" href={recent}>
            {t("View recent order", "افتح الطلب الأخير")}
          </a>
        </div>
      )}
      <p className="lg:hidden text-sm">
        {t(
          `30 Jan 2027 · ${venue.label} · Doors ${clock.doors}`,
          `٣٠ يناير ٢٠٢٧ · ${venue.labelAr} · الدخول ${clock.doorsAr}`,
        )}
      </p>
      <div className="cv-hint flex items-center justify-between gap-2 flex-wrap">
        <strong>{t("Tickets × EGP 650", "التذاكر × ٦٥٠ جنيه")}</strong>
        <div className="flex items-center gap-3" dir="ltr">
          <button
            className="cv-alt !bg-white"
            aria-label={t("Remove ticket", "قلل تذكرة")}
            type="button"
            disabled={d.quantity <= 1}
            onClick={() => update({ quantity: d.quantity - 1 })}
          >
            −
          </button>
          <b>{d.quantity}</b>
          <button
            className="cv-alt !bg-white"
            type="button"
            aria-label={t("Add ticket", "زود تذكرة")}
            disabled={d.quantity >= summit.maxQuantity}
            onClick={() => update({ quantity: d.quantity + 1 })}
          >
            +
          </button>
        </div>
      </div>
      <label>
        {t("Full name", "الاسم بالكامل")}
        <input
          className="cv-field"
          autoComplete="name"
          name="name"
          onBlur={() => blur("name")}
          required
          minLength={2}
          maxLength={90}
          value={d.name}
          onChange={(e) => update({ name: e.target.value })}
        />
      </label>
      <label>
        {t("Email for all tickets", "الإيميل لاستلام كل التذاكر")}
        <input
          className="cv-field"
          type="email"
          name="email"
          onBlur={() => blur("email")}
          autoComplete="email"
          dir="ltr"
          required
          maxLength={254}
          value={d.email}
          onChange={(e) => update({ email: e.target.value.trim() })}
        />
      </label>
      {hint !== d.email && (
        <button
          type="button"
          className="cv-hint underline"
          onClick={() => update({ email: hint })}
        >
          {t("Did you mean", "تقصد")} {hint}?
        </button>
      )}
      <label>
        {t("Mobile number", "رقم الموبايل")}
        <input
          className="cv-field"
          name="tel"
          onBlur={() => blur("phone")}
          type="tel"
          dir="ltr"
          autoComplete="tel"
          required
          placeholder="01X XXXX XXXX"
          maxLength={22}
          value={d.phone}
          onChange={(e) => update({ phone: e.target.value })}
        />
      </label>
      {blurred === "name" && d.name.trim().length < 2 && (
        <p role="alert" className="text-red-800">
          {t("Enter your full name.", "اكتب اسمك بالكامل.")}
        </p>
      )}
      {blurred === "email" && !/^\S+@\S+\.\S+$/.test(d.email) && (
        <p role="alert" className="text-red-800">
          {t("Check the email for your ticket.", "راجع إيميل استلام التذكرة.")}
        </p>
      )}
      {(phone.length >= 10 || blurred === "phone") && !valid && (
        <p role="alert" className="text-red-800">
          {t(
            "Enter an Egyptian mobile or include your country code.",
            "اكتب موبايل مصري أو ضيف كود الدولة.",
          )}
        </p>
      )}
      {d.quantity > 1 && (
        <details>
          <summary className="cursor-pointer font-bold">
            {t("Personalize each pass · optional", "بيانات كل تذكرة · اختياري")}
          </summary>
          <p className="text-sm my-3">
            {t(
              "Leave blank to use your name. Add a guest email to send them only their pass.",
              "لو سبتها فاضية هنستخدم اسمك. لو ضفت إيميل ضيف هيستلم تذكرته بس.",
            )}
          </p>
          {Array.from({ length: d.quantity }, (_, i) => (
            <fieldset key={i} className="grid sm:grid-cols-2 gap-2 mb-3">
              <legend>
                {t("Pass", "تذكرة")} {i + 1}
              </legend>
              {(["name", "email"] as const).map((k) => (
                <label key={k}>
                  {k === "name" ? t("Name", "الاسم") : t("Email", "الإيميل")}
                  <input
                    type={k === "name" ? "text" : "email"}
                    autoComplete="off"
                    minLength={2}
                    maxLength={k === "name" ? 90 : 254}
                    value={d.guests[i]?.[k] || ""}
                    className="cv-field"
                    onChange={(e) => {
                      const guests = d.guests.slice();
                      guests[i] = {
                        ...(guests[i] || { name: "" }),
                        [k]: e.target.value,
                      };
                      update({ guests });
                    }}
                  />
                </label>
              ))}
            </fieldset>
          ))}
        </details>
      )}
      <p className="text-sm">
        {t(
          "Your progress is saved in this tab. ",
          "بنحفظ بياناتك في التبويب ده. ",
        )}
        <Link href="/privacy" target="_blank" className="underline">
          {t("Privacy", "الخصوصية")}
        </Link>{" "}
        ·{" "}
        <Link href="/refund" target="_blank" className="underline">
          {t("Refunds", "الاسترداد")}
        </Link>
      </p>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button disabled={!ready} className="cv-btn">
        {t("Continue to payment", "كمل للدفع")} · {d.quantity * summit.price}{" "}
        {t("EGP", "جنيه")}
      </button>
      <Help />
    </form>
  );
}
