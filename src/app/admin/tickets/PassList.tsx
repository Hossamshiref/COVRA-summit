"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { reference } from "@/lib/event";
export type Row = {
  id: string;
  order: string;
  name: string;
  email: string;
  seat: number | null;
  date: string;
  gate: string | null;
  used: string | null;
  state: string;
  mail: string;
};
const states = ["All issued", "Unused", "Checked in", "Cancelled"];
function delivery(status: string) {
  if (["waiting", "sending"].includes(status)) return "Queued";
  if (
    [
      "failed",
      "bounced",
      "complained",
      "suppressed",
      "delivery_delayed",
    ].includes(status)
  )
    return "Needs review";
  if (["delivered", "opened", "clicked"].includes(status)) return "Delivered";
  if (["sent", "accepted"].includes(status)) return "Sent";
  return "Unknown";
}
export default function PassList({
  rows,
  initialStatus,
}: {
  rows: Row[];
  initialStatus: "Checked in" | "Unused" | "All issued";
}) {
  const router = useRouter();
  const [status, choose] = useState<string>(initialStatus),
    [q, search] = useState(""),
    [mail, pick] = useState("All emails"),
    [page, move] = useState(0);
  const query = q.trim().toLowerCase();
  const results = rows.filter(
    (r) =>
      (status === states[0] || r.state === status) &&
      (mail === "All emails" || delivery(r.mail) === mail) &&
      (!query ||
        [r.name, r.email, r.id, reference(r.order), r.gate].some((v) =>
          v?.toLowerCase().includes(query),
        )),
  );
  const index = Math.min(page, Math.max(0, Math.ceil(results.length / 50) - 1));
  return (
    <>
      <div className="board-top">
        <div>
          <p className="eyebrow">COVRA SUMMIT / ADMISSIONS</p>
          <h1>Tickets</h1>
        </div>
        <div className="board-actions">
          <button onClick={() => router.refresh()}>Refresh tickets</button>
          <Link href="/staff/scan">Gate scanner ↗</Link>
        </div>
      </div>
      <div className="metrics">
        {states.map((s) => (
          <button
            key={s}
            className="tile text-start"
            style={
              status === s ? { background: "#103544", color: "white" } : {}
            }
            aria-pressed={status === s}
            onClick={() => {
              choose(s);
              move(0);
            }}
          >
            <span>{s}</span>
            <b>
              {s === states[0]
                ? rows.length
                : rows.filter((r) => r.state === s).length}
            </b>
          </button>
        ))}
      </div>
      <section className="tile">
        <div className="grid sm:grid-cols-[1fr_auto_auto] items-end gap-3 text-sm font-semibold">
          <label>
            Find a ticket
            <input
              className="cv-field block mt-1"
              placeholder="Guest, email, CV- reference, pass ID or gate"
              type="search"
              value={q}
              onChange={(e) => {
                search(e.target.value);
                move(0);
              }}
            />
          </label>
          <label>
            Booking email
            <select
              className="block mt-1 min-h-11 w-full"
              value={mail}
              onChange={(e) => {
                pick(e.target.value);
                move(0);
              }}
            >
              {[
                "All emails",
                "Queued",
                "Sent",
                "Delivered",
                "Needs review",
                "Unknown",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <button
            className="cv-alt"
            onClick={() => {
              search("");
              choose(states[0]);
              pick("All emails");
              move(0);
            }}
          >
            Reset
          </button>
        </div>
        <p className="text-xs text-slate-600 my-4">
          Latest ticket email to the buyer. Sent means accepted by the provider.
          Delivery requires a provider update. Guest emails are separate.
        </p>
        <div className="tile-head">
          <h2>{results.length} matches</h2>
          <div className="flex gap-3">
            <button
              disabled={!index}
              className="disabled:opacity-40"
              onClick={() => move(index - 1)}
            >
              Previous
            </button>
            {index + 1} / {Math.max(1, Math.ceil(results.length / 50))}
            <button
              disabled={(index + 1) * 50 >= results.length}
              className="disabled:opacity-40"
              onClick={() => move(index + 1)}
            >
              Next
            </button>
          </div>
        </div>
        {results.slice(index * 50, index * 50 + 50).map((r) => (
          <div
            key={r.id}
            className="grid sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] gap-3 border-t border-slate-200 py-4 text-sm items-center"
          >
            <div className="break-all">
              <b>{r.name}</b>
              <p className="text-slate-500 text-xs">{r.email}</p>
            </div>
            <div>
              Pass {r.seat} · {r.id.slice(0, 8)}
              <p className="text-xs text-slate-500">
                {new Date(r.date).toLocaleDateString("en-GB", {
                  timeZone: "Africa/Cairo",
                })}
              </p>
            </div>
            <div>
              <b
                className={
                  r.state === "Cancelled" ? "text-red-800" : "text-teal-800"
                }
              >
                {r.state}
              </b>
              <p className="text-xs break-words">
                {r.used &&
                  new Date(r.used).toLocaleTimeString("en-GB", {
                    timeZone: "Africa/Cairo",
                  })}{" "}
                {r.gate}
              </p>
            </div>
            <div
              className={
                delivery(r.mail) === "Needs review" ? "text-red-800" : ""
              }
            >
              {delivery(r.mail)}
              <p className="text-xs text-slate-500">{r.mail}</p>
            </div>
            <Link
              className="font-bold text-teal-800 underline"
              href={"/admin/orders?ref=" + reference(r.order)}
            >
              {reference(r.order)} ↗
            </Link>
          </div>
        ))}
        {!results.length && (
          <p className="py-8 text-center">
            No matching tickets. Try clearing your filters.
          </p>
        )}
      </section>
    </>
  );
}
