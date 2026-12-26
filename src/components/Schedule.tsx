"use client";
import { createContext, useContext, useState, useEffect, useMemo } from "react";
import {
  defaults,
  describe,
  validSchedule,
  type Schedule,
} from "@/lib/schedule";
const Clock = createContext(describe(defaults));
export function useSchedule() {
  return useContext(Clock);
}
export function ScheduleProvider({
  initial,
  children,
}: {
  initial: Schedule;
  children: React.ReactNode;
}) {
  const [value, set] = useState(initial);
  useEffect(() => {
    let current = 0;
    async function refresh() {
      if (document.hidden) return;
      const id = ++current;
      try {
        const r = await fetch("/api/schedule", { cache: "no-store" });
        if (r.ok) {
          const s = await r.json();
          if (id === current && validSchedule(s)) set(s);
        }
      } catch {
        /* Keep the last known times offline. */
      }
    }
    const timer = setInterval(refresh, 120000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("schedule-saved", refresh);
    return () => {
      current++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("schedule-saved", refresh);
    };
  }, []);
  return (
    <Clock.Provider value={useMemo(() => describe(value), [value])}>
      {children}
    </Clock.Provider>
  );
}
export function ScheduleEditor() {
  const [s, set] = useState<Schedule>(),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    fetch("/api/schedule", { cache: "no-store" })
      .then((r) => r.json())
      .then(set)
      .catch(() => say("Unable to load event times. Reload to retry."));
  }, []);
  return (
    <form
      className="cv-panel mb-5 space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!s || busy || !validSchedule(s)) return;
        wait(true);
        say("");
        try {
          const r = await fetch("/api/schedule", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(s),
          });
          if (!r.ok) throw Error();
          window.dispatchEvent(new Event("schedule-saved"));
          say("Times saved. New emails and tickets will use these times.");
        } catch {
          say("Could not save. Please retry.");
        } finally {
          wait(false);
        }
      }}
    >
      <h2 className="font-bold text-lg">Event times</h2>
      <p>30 January 2027 · Cairo time · Independent of agenda visibility</p>
      {s && (
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-3">
          {(["doors", "start", "end"] as const).map((k) => (
            <label key={k} className="font-semibold">
              {
                {
                  doors: "Doors open",
                  start: "Summit starts",
                  end: "Summit ends",
                }[k]
              }
              <input
                required
                className="mt-2 block w-full rounded-lg border border-slate-300 bg-white p-3"
                type="time"
                value={s[k]}
                onChange={(e) => {
                  set({ ...s, [k]: e.target.value });
                  say("");
                }}
              />
            </label>
          ))}
        </fieldset>
      )}
      <button
        className="rounded-lg bg-teal-800 px-4 py-2 font-bold text-white disabled:opacity-50"
        disabled={busy || !s || !validSchedule(s)}
      >
        {busy ? "Saving…" : "Save event times"}
      </button>
      <p role="status">
        {s && !validSchedule(s)
          ? "Doors must open by the start, and the end must be later."
          : msg}
      </p>
    </form>
  );
}
