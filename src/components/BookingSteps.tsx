"use client";
import { Check, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useText } from "./AppShell";
export default function BookingSteps({ step }: { step: 1 | 2 | 3 }) {
  const t = useText();
  const [offline, set] = useState(false);
  useEffect(() => {
    const change = () => set(!navigator.onLine);
    change();
    window.addEventListener("offline", change);
    window.addEventListener("online", change);
    return () => {
      window.removeEventListener("offline", change);
      window.removeEventListener("online", change);
    };
  }, []);
  return (
    <>
      <ol
        className="book-steps"
        aria-label={t("Booking progress", "مراحل الحجز")}
      >
        {[
          t("Details", "البيانات"),
          t("Review", "المراجعة"),
          t("Confirm", "التأكيد"),
        ].map((s, i) => (
          <li
            key={s}
            data-active={step > i}
            aria-current={step === i + 1 ? "step" : undefined}
          >
            <span>{i + 1 < step ? <Check size={13} /> : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      {offline && (
        <p className="cv-hint flex items-center gap-2" role="alert">
          <WifiOff size={18} />
          {t(
            "You’re offline. Keep this tab open. Check your order before paying again.",
            "الاتصال انقطع. سيب الصفحة مفتوحة وراجع حالة الطلب قبل أي دفع تاني.",
          )}
        </p>
      )}
    </>
  );
}
