"use client";
import type { ReviewLink } from "@/lib/event";
import { Clock3, ArrowUpRight } from "lucide-react";
import { useText } from "@/components/AppShell";
export default function TransferReviews({
  reviews,
}: {
  reviews: ReviewLink[];
}) {
  const t = useText();
  if (!reviews.length) return null;
  return (
    <section className="cv-stack">
      <h2 className="font-bold text-lg">
        {t("InstaPay transfers", "تحويلات إنستا باي")}
      </h2>
      {reviews.map((r) => (
        <a key={r.url} href={r.url} className="review-link">
          <Clock3 size={22} />
          <div>
            <strong>
              {r.replace
                ? t("New receipt needed", "محتاجين إيصال أوضح")
                : t("Under review", "طلبك تحت المراجعة")}
            </strong>
            <p>
              <bdi>{r.reference}</bdi> ·{" "}
              {new Date(r.created).toLocaleString(t("en-GB", "ar-EG"), {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Africa/Cairo",
              })}
            </p>
            <span>
              {r.replace
                ? t("Replace receipt", "حدّث الإيصال")
                : t("Follow this order", "تابع الطلب")}
            </span>
          </div>
          <ArrowUpRight size={18} />
        </a>
      ))}
      <p className="text-sm">
        {t(
          "No further transfer is needed. We’ll issue your QR after approval.",
          "ما تحوّلش تاني. كود الدخول هيظهر بعد اعتماد التحويل.",
        )}
      </p>
    </section>
  );
}
