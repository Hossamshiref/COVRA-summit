"use client";
import type { ReviewLink } from "@/lib/event";
import { digits } from "@/lib/draft";
import TransferReviews from "./TransferReviews";
import { useState } from "react";
import { Help, useText } from "@/components/AppShell";
export default function EmailForm() {
  const t = useText();
  const [email, set] = useState(""),
    [sent, mode] = useState(""),
    [pin, code] = useState(""),
    [reviews, list] = useState<ReviewLink[]>([]),
    [urls, show] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  async function request(action: string) {
    wait(true);
    say("");
    try {
      const r = await fetch("/api/tickets/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, action, code: pin }),
      });
      if (!r.ok) {
        say(
          r.status === 429
            ? t(
                "Too many attempts. Try in 10 minutes.",
                "محاولات كتير. جرّب بعد ١٠ دقايق.",
              )
            : t(
                "Check your email or code and try again.",
                "راجع الإيميل أو الكود وجرب تاني.",
              ),
        );
        return;
      }
      const data = await r.json();
      mode(action);
      show(data.urls || []);
      list(data.reviews || []);
    } catch {
      say(t("Check your connection.", "راجع اتصالك بالنت."));
    } finally {
      wait(false);
    }
  }
  return (
    <form
      className="cv-form"
      onSubmit={(e) => {
        e.preventDefault();
        request(sent === "send" ? "check" : "links");
      }}
    >
      <h1 className="cv-title">{t("Find my tickets", "استرجع تذاكري")}</h1>
      {!sent ? (
        <>
          <p>
            {t(
              "Open confirmed tickets or follow an InstaPay receipt. Only confirmed tickets have an entry QR.",
              "افتح تذاكرك المؤكدة أو تابع إيصال إنستا باي. كود الدخول بيظهر بعد تأكيد الحجز.",
            )}
          </p>
          <label>
            {t("Booking email", "إيميل الحجز")}
            <input
              className="cv-field"
              dir="ltr"
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button className="cv-btn" disabled={busy}>
            {t("Email my private links", "ابعتلي الروابط على الإيميل")}
          </button>
          <button
            className="cv-alt"
            type="button"
            disabled={busy || !email}
            onClick={() => request("send")}
          >
            {t("Send a code to open here", "ابعت كود عشان أفتح هنا")}
          </button>
        </>
      ) : (
        <>
          {sent !== "check" && (
            <p className="cv-hint">
              {t(
                "If you have confirmed tickets or an InstaPay review, check your inbox and spam folder.",
                "لو عندك تذكرة مؤكدة أو إيصال إنستا باي قيد المراجعة، راجع الوارد والرسائل غير المرغوبة.",
              )}{" "}
              <bdi>{email}</bdi>
            </p>
          )}
          {sent === "send" && (
            <>
              <label>
                {t(
                  "6-digit email code · valid for 10 minutes",
                  "كود الإيميل ٦ أرقام · صالح ١٠ دقايق",
                )}
                <input
                  className="cv-field"
                  required
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => code(digits(e.target.value))}
                />
              </label>
              <button className="cv-btn" disabled={busy}>
                {t("Verify and open", "اتأكد وافتح")}
              </button>
            </>
          )}
          {sent === "check" && (
            <p role="status">
              {urls.length
                ? t("Your confirmed tickets", "تذاكرك المؤكدة")
                : reviews.length
                  ? null
                  : t("No bookings found.", "مفيش حجوزات متاحة.")}
            </p>
          )}
          {urls.map((url, i) => (
            <a href={url} className="cv-btn" key={url}>
              {t("Open ticket", "افتح التذكرة")} {i + 1}
            </a>
          ))}
          <TransferReviews reviews={reviews} />
          <button
            type="button"
            className="underline"
            onClick={() => {
              mode("");
              code("");
              show([]);
              list([]);
              say("");
            }}
          >
            {t("Start again", "جرّب تاني")}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <Help />
    </form>
  );
}
