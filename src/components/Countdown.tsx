"use client";

import { useEffect, useState } from "react";
import { Calendar, Clock } from "lucide-react";

/** 30 Jan 2027, 10:00 Africa/Cairo (UTC+2 in January) */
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

function UnitCard({
  value,
  label,
  highlight = false,
}: {
  value: number;
  label: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative w-[4.35rem] sm:w-[5.75rem] h-[4.75rem] sm:h-[6rem] rounded-2xl overflow-hidden flex items-center justify-center transition-all duration-300 ring-1 ring-inset ${
          highlight
            ? "bg-gradient-to-b from-teal-500/25 via-[#122e4f] to-[#0a1a30] ring-teal-400/40 shadow-[0_12px_32px_rgba(20,184,166,0.18)]"
            : "bg-gradient-to-b from-[#17365d] via-[#102745] to-[#0a192e] ring-white/15 shadow-[0_12px_32px_rgba(0,0,0,0.3)]"
        }`}
      >
        {/* Subtle split-flap horizontal hairline */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-1/2 h-px bg-black/30 shadow-[0_1px_0_rgba(255,255,255,0.06)]"
        />
        {/* Top subtle gloss */}
        <div
          aria-hidden="true"
          className="absolute inset-x-2 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />
        <span
          className={`relative text-3xl sm:text-[2.75rem] font-extrabold tabular-nums tracking-tight leading-none ${
            highlight ? "text-teal-300" : "text-white"
          }`}
        >
          {String(value).padStart(2, "0")}
        </span>
      </div>
      <span className="mt-2.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] text-blue-200/80">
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
      <div className="mt-12 max-w-xl mx-auto rounded-3xl bg-white/[0.06] border border-white/15 p-6 backdrop-blur-md">
        <div className="h-4 w-40 mx-auto rounded bg-white/10 animate-pulse mb-5" />
        <div className="grid grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-[5rem] sm:h-[6rem] rounded-2xl bg-white/10 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!parts) {
    return (
      <div className="mt-10 inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-teal-400/20 border border-teal-300/40 text-teal-100 text-sm font-semibold shadow-lg">
        <span className="w-2.5 h-2.5 rounded-full bg-teal-300 animate-ping" />
        The summit is live — welcome to Creativa Innovation Hub
      </div>
    );
  }

  return (
    <div className="mt-12 max-w-xl mx-auto animate-fade-in">
      <div className="relative rounded-3xl bg-white/[0.05] border border-white/15 backdrop-blur-xl px-4 py-6 sm:px-8 sm:py-7 shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
        {/* Top glowing edge */}
        <div
          aria-hidden="true"
          className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-teal-400/70 to-transparent"
        />

        <div className="flex items-center justify-between gap-2 mb-5 pb-3.5 border-b border-white/10">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-teal-300">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
            Countdown to kickoff
          </div>
          <span className="text-[11px] font-mono text-blue-200/70">
            CAIRO · EET
          </span>
        </div>

        <div className="flex items-start justify-center gap-2.5 sm:gap-4">
          <UnitCard value={parts.days} label="Days" />
          <UnitCard value={parts.hours} label="Hours" />
          <UnitCard value={parts.minutes} label="Mins" />
          <UnitCard value={parts.seconds} label="Secs" highlight />
        </div>

        <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-blue-100/80">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-teal-300" />
            Saturday, 30 January 2027
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-teal-300" />
            Doors open 9:00 AM · Program 10:00 AM – 6:00 PM
          </span>
        </div>
      </div>
    </div>
  );
}
