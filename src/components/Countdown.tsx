"use client";
import { useSchedule } from "@/components/Schedule";
import { useEffect, useState } from "react";

import { useText } from "./AppShell";
export function Countdown() {
  const clock = useSchedule(),
    start = Date.parse(clock.startISO),
    end = Date.parse(clock.endISO);
  const t = useText();
  const [now, setNow] = useState<number>();
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);
  if (now && now >= start)
    return (
      <strong className="text-teal-200">
        {now < end
          ? t("The summit is live", "القمة بدأت")
          : t("Thanks for joining us", "شكرًا لحضوركم")}
      </strong>
    );
  const seconds = Math.ceil((start - (now ?? start)) / 1000);
  const values = [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ];
  return (
    <div className="max-w-sm">
      <p className="text-xs font-bold mb-2 text-teal-100">
        {t("Summit starts in", "فاضل على بداية القمة")}
      </p>
      <div
        role="timer"
        aria-live="off"
        className="grid grid-cols-4 rounded-2xl ring-1 ring-white/20 bg-white/[.06] py-3"
      >
        {[
          t("Days", "يوم"),
          t("Hours", "ساعة"),
          t("Minutes", "دقيقة"),
          t("Seconds", "ثانية"),
        ].map((label, i) => (
          <div
            className="text-center border-s border-white/20 first:border-0"
            key={i}
          >
            <strong
              className="block font-mono text-2xl sm:text-3xl text-[#64e7cc]"
              dir="ltr"
            >
              {now ? String(values[i]).padStart(2, "0") : "––"}
            </strong>
            <span className="text-xs text-slate-100">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
