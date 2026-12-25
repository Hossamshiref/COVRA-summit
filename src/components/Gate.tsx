"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { readDraft, saveDraft } from "@/lib/draft";
type Offline = {
  expires: number;
  hashes: Record<string, string>;
  queue: { ticketId: string; gate: string }[];
  conflicts: string[];
};
const fresh = (): Offline => ({
  expires: 0,
  hashes: {},
  queue: [],
  conflicts: [],
});
export function useGate(auth: boolean) {
  const gate = useRef("Main"),
    store = useRef(fresh()),
    busy = useRef(false);
  const [synced, stamp] = useState("");
  const [online, network] = useState(true);
  useEffect(() => {
    const change = () => network(navigator.onLine);
    change();
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    return () => {
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
    };
  }, []);
  const [message, say] = useState(""),
    [count, set] = useState<number>(),
    [view, show] = useState(fresh());
  const persist = useCallback(() => {
    const data = store.current;
    show({ ...data });
    return saveDraft("gate", data);
  }, []);
  const sync = useCallback(
    async (download = false) => {
      if (busy.current) return;
      busy.current = true;
      try {
        const data = store.current;
        while (data.queue.length) {
          const item = data.queue[0];
          const r = await fetch("/api/staff/check-in", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item),
            signal: AbortSignal.timeout(10000),
          });
          if (!r.ok) {
            if (![402, 404, 409].includes(r.status)) throw Error();
            data.conflicts.push(item.ticketId);
          }
          data.queue.shift();
          persist();
        }
        const r = await fetch(
          "/api/staff/gate" + (download ? "?offline=1" : ""),
          { cache: "no-store", signal: AbortSignal.timeout(12000) },
        );
        if (!r.ok) throw Error();
        const result = await r.json();
        set(result.count);
        stamp(
          new Date().toLocaleTimeString("en-GB", { timeZone: "Africa/Cairo" }),
        );
        if (download) {
          data.hashes = result.hashes;
          data.expires = Date.now() + 4 * 3600000;
          persist();
        }
        say("");
      } catch {
        say("Sync unavailable. Keep this tab open.");
      } finally {
        busy.current = false;
      }
    },
    [persist],
  );
  useEffect(() => {
    if (!auth) return;
    gate.current = readDraft<string>("gateName") || "Main";
    store.current = readDraft<Offline>("gate") || fresh();
    show({ ...store.current });
    const update = () => sync();
    update();
    const timer = setInterval(update, 15000);
    window.addEventListener("online", update);
    const warn = (e: BeforeUnloadEvent) => {
      if (store.current.queue.length) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", update);
      window.removeEventListener("beforeunload", warn);
    };
  }, [auth, sync]);
  async function offline(payload: string) {
    const data = store.current;
    if (data.expires < Date.now())
      return "No connection or current offline list. Refer to supervisor.";
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(payload),
    );
    const key = Array.from(new Uint8Array(digest), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("");
    const ticketId = data.hashes[key];
    if (!ticketId || data.queue.some((q) => q.ticketId === ticketId))
      return "Already scanned or absent from offline list. Refer to supervisor.";
    delete data.hashes[key];
    data.queue.push({ ticketId, gate: gate.current + " (offline)" });
    if (!persist()) {
      data.queue.pop();
      data.hashes[key] = ticketId;
      persist();
      return "Cannot save offline. Refer to supervisor.";
    }
    return "PROVISIONAL scan queued. Check with supervisor before admission. Keep this tab open.";
  }
  function clearGate() {
    if (store.current.queue.length) {
      say("Sync pending entries before logout.");
      return false;
    }
    store.current = fresh();
    persist();
    return true;
  }
  const panel = (
    <div className="space-y-2 text-sm">
      <div className="flex items-center justify-between text-xs rounded-xl bg-slate-800 p-3">
        <strong
          className={
            online && !message && synced ? "text-teal-300" : "text-amber-300"
          }
        >
          {!online
            ? "Offline"
            : message
              ? "Sync interrupted"
              : synced
                ? "Connected"
                : "Connecting…"}
        </strong>
        <span>Last sync {synced || "—"}</span>
        <button className="underline" onClick={() => sync()}>
          Sync now
        </button>
      </div>
      <label>
        Gate{" "}
        <input
          className="p-2 rounded-lg bg-slate-800 w-32"
          maxLength={25}
          key={auth ? "auth" : "anon"}
          defaultValue={
            typeof window === "undefined"
              ? "Main"
              : readDraft<string>("gateName") || "Main"
          }
          onChange={(e) => {
            gate.current = e.target.value;
            saveDraft("gateName", gate.current);
          }}
        />
      </label>{" "}
      · Checked in {count ?? "–"}
      <p className="text-amber-200">
        {message}{" "}
        {view.queue.length > 0 &&
          view.queue.length + " provisional scans pending"}
      </p>
      {view.conflicts.map((id, i) => (
        <p className="bg-red-900 p-2" key={i}>
          Conflict · escalate {id}
        </p>
      ))}
      <details>
        <summary>Offline contingency</summary>
        <p>
          Use one gate only. Offline scans are provisional and may conflict.
          Leave this tab open until synced.
        </p>
        <button className="underline py-2" onClick={() => sync(true)}>
          Sync & prepare list for 4 hours
        </button>
        {view.expires > Date.now() && (
          <p>List ready until {new Date(view.expires).toLocaleTimeString()}</p>
        )}
      </details>
    </div>
  );
  return {
    gate,
    panel,
    offline,
    clearGate,
    used: (id: string) => {
      for (const [k, v] of Object.entries(store.current.hashes))
        if (v === id) {
          delete store.current.hashes[k];
          persist();
        }
    },
  };
}
