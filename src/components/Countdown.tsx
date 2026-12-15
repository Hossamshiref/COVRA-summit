"use client";

import { useEffect, useState } from "react";

/** COVRA Summit doors: 30 Jan 2027, 10:00 Africa/Cairo (UTC+2) */
const EVENT_START = new Date("2027-01-30T10:00:00+02:00").getTime();

type Parts = { days: number; hours: number; minutes: number; seconds: number };

function calc(): Parts | null {
  const diff = EVENT_START - Date.now();
  if (diff <= 0) return null;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds };
}

function Cell({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center min-w-[4.25rem] sm:min-w-[5rem] px-3 py-3 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm">
      <span className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight text-white">
        {String(value).padStart(2, "0")}
      </span>
      <span className="text-[10px] sm:text-xs uppercase tracking-wider text-teal-200/90 mt-1">
        {label}
      </span>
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
      <div className="flex justify-center gap-2 sm:gap-3 mt-8 opacity-40">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-[4.5rem] w-[4.25rem] sm:w-[5rem] rounded-2xl bg-white/10 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (!parts) {
    return (
      <div className="mt-8 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-500/20 border border-teal-400/30 text-teal-200 text-sm font-semibold">
        The summit is live — see you at Creativa
      </div>
    );
  }

  return (
    <div className="mt-8">
      <p className="text-xs text-blue-200/80 mb-3 tracking-wide uppercase">
        Starts in · Cairo time
      </p>
      <div className="flex justify-center gap-2 sm:gap-3">
        <Cell value={parts.days} label="Days" />
        <Cell value={parts.hours} label="Hours" />
        <Cell value={parts.minutes} label="Mins" />
        <Cell value={parts.seconds} label="Secs" />
      </div>
    </div>
  );
}
