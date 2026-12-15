"use client";

import { useEffect, useState } from "react";

/** 30 Jan 2027, 10:00 Africa/Cairo (UTC+2) */
const EVENT_START = new Date("2027-01-30T10:00:00+02:00").getTime();

type Parts = { days: number; hours: number; minutes: number; seconds: number };

function calc(): Parts | null {
  const diff = EVENT_START - Date.now();
  if (diff <= 0) return null;
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

function Cell({ value, label }: { value: number; label: string }) {
  return (
    <div className="relative group">
      <div className="min-w-[4.5rem] sm:min-w-[5.25rem] px-3 py-3.5 rounded-2xl bg-gradient-to-b from-white/15 to-white/5 border border-white/20 shadow-[0_8px_32px_rgba(0,0,0,0.25)] backdrop-blur-md transition-transform duration-300 group-hover:-translate-y-0.5">
        <div className="text-3xl sm:text-4xl font-black tabular-nums tracking-tight text-white leading-none">
          {String(value).padStart(2, "0")}
        </div>
        <div className="mt-2 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-200/90">
          {label}
        </div>
      </div>
    </div>
  );
}

export function Countdown() {
  const [parts, setParts] = useState<Parts | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setParts(calc());
    setReady(true);
    const id = setInterval(() => setParts(calc()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!ready) {
    return (
      <div className="mt-10 flex justify-center gap-2 sm:gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-[5.25rem] w-[4.5rem] sm:w-[5.25rem] rounded-2xl bg-white/10 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (!parts) {
    return (
      <div className="mt-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-teal-400/20 border border-teal-300/40 text-teal-100 text-sm font-semibold">
        The summit is live — welcome to Creativa
      </div>
    );
  }

  return (
    <div className="mt-10 animate-fade-in">
      <div className="flex items-center justify-center gap-2 mb-4">
        <span className="h-px w-8 bg-gradient-to-r from-transparent to-teal-400/50" />
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-200/90">
          Countdown · Cairo time
        </p>
        <span className="h-px w-8 bg-gradient-to-l from-transparent to-teal-400/50" />
      </div>
      <div className="flex justify-center gap-2 sm:gap-3">
        <Cell value={parts.days} label="Days" />
        <Cell value={parts.hours} label="Hours" />
        <Cell value={parts.minutes} label="Mins" />
        <Cell value={parts.seconds} label="Secs" />
      </div>
      <p className="mt-4 text-center text-xs text-blue-200/70">
        30 January 2027 · 10:00 AM – 6:00 PM
      </p>
    </div>
  );
}
