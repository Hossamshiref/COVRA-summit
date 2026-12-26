"use client";
import { useState, type ReactNode } from "react";
import { useText } from "@/components/AppShell";
import Link from "next/link";
import { digits } from "@/lib/draft";
import type { ReviewLink } from "@/lib/event";
import TransferReviews from "./TransferReviews";

export default function Recovery({ emailForm }: { emailForm: ReactNode }) {
  const t = useText();
  const [mobile, setMobile] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tickets, setTickets] = useState<{ id: string; url: string }[]>([]);
  const [reviews, setReviews] = useState<ReviewLink[]>([]);
  function reset() {
    setReviews([]);
    setWaiting(false);
    setError("");
    setCode("");
    setTickets([]);
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/tickets/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          code,
          action: waiting ? "check" : "send",
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (waiting) {
        setTickets(data.tickets);
        setReviews(data.reviews || []);
      } else setWaiting(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="bg-gray-50 min-h-screen">
      <div className="mx-auto flex max-w-lg gap-2 px-4 pt-8">
        {[
          t("Email my links", "بالإيميل"),
          t("Text me a code", "برسالة موبايل"),
        ].map((label, i) => (
          <button
            key={label}
            disabled={busy}
            aria-pressed={mobile === Boolean(i)}
            onClick={() => {
              reset();
              setMobile(Boolean(i));
            }}
            className={`flex-1 rounded-xl border px-4 py-3 font-semibold ${mobile === Boolean(i) ? "border-teal-700 bg-teal-50" : "bg-white"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {!mobile ? (
        emailForm
      ) : (
        <main className="mx-auto mt-6 max-w-lg rounded-2xl bg-white p-6">
          <h1 className="mb-5 text-2xl font-bold">
            {tickets.length
              ? t("Your confirmed tickets", "تذاكرك المؤكدة")
              : t("Find tickets by mobile", "استرجع التذاكر بالموبايل")}
          </h1>
          {tickets.length || reviews.length ? (
            <div className="cv-stack">
              {tickets.map((ticket, i) => (
                <a
                  className="mb-2 block rounded-xl bg-teal-50 p-4 underline"
                  key={ticket.id}
                  href={ticket.url}
                >
                  {t("Open ticket", "افتح التذكرة")} {i + 1}
                </a>
              ))}
              <TransferReviews reviews={reviews} />
              <button type="button" className="underline" onClick={reset}>
                {t("Start again", "جرّب تاني")}
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              {waiting && (
                <p role="status">
                  {t(
                    "Check your messages if you have confirmed tickets or an InstaPay review.",
                    "راجع رسايلك لو عندك تذاكر مؤكدة أو إيصال إنستا باي تحت المراجعة.",
                  )}
                </p>
              )}
              <label className="block">
                {waiting
                  ? t("Verification code", "كود التأكيد")
                  : t("Mobile number used when booking", "رقم الموبايل المسجل")}
                <input
                  key={String(waiting)}
                  required
                  disabled={busy}
                  type={waiting ? "text" : "tel"}
                  inputMode={waiting ? "numeric" : "tel"}
                  autoComplete={waiting ? "one-time-code" : "tel"}
                  value={waiting ? code : phone}
                  onChange={(e) =>
                    waiting
                      ? setCode(digits(e.target.value))
                      : setPhone(digits(e.target.value))
                  }
                  className="mt-2 block w-full rounded-xl border p-3"
                />
              </label>
              {error && (
                <p role="alert" className="text-red-700">
                  {t(error, "اتأكد من الرقم أو الكود وجرب تاني.")}
                </p>
              )}
              <button
                disabled={busy}
                className="w-full rounded-xl bg-[#0f2744] p-3 text-white"
              >
                {busy
                  ? t("Please wait…", "لحظة…")
                  : waiting
                    ? t("Verify and open tickets", "تأكيد وعرض التذاكر")
                    : t("Send SMS code", "ابعت الكود")}
              </button>
              {waiting && (
                <button
                  type="button"
                  disabled={busy}
                  className="underline"
                  onClick={reset}
                >
                  {t(
                    "Change number or request another code",
                    "غيّر الرقم أو اطلب كود جديد",
                  )}
                </button>
              )}
            </form>
          )}
          <Link className="mt-5 block text-sm underline" href="/contact">
            {t("Need help? Contact the team", "محتاج مساعدة؟ كلمنا")}
          </Link>
        </main>
      )}
    </div>
  );
}
