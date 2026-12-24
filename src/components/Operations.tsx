"use client";
import { useState, useEffect, useCallback } from "react";
import { reference } from "@/lib/event";
type Mail = {
  id: string;
  kind: string;
  provider_id?: string;
  state: string;
  order_id: string;
};
type View = {
  stats: Record<string, number>;
  activity: {
    actor: string;
    action: string;
    detail: string;
    subject: string;
    created_at: string;
  }[];
  mail: Mail[];
  totp: boolean;
};
export default function Operations() {
  const [view, set] = useState<View>(),
    [message, say] = useState(""),
    [busy, wait] = useState(false),
    [stale, flag] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/operations", { cache: "no-store" });
      if (!r.ok) throw Error();
      set(await r.json());
      flag(false);
    } catch {
      flag(true);
    }
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, [load]);
  async function action(m: Mail, kind: string) {
    wait(true);
    say("");
    try {
      const retry = kind === "retry";
      const r = await fetch("/api/admin/" + (retry ? "orders" : "operations"), {
        method: retry ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          retry
            ? { orderId: m.order_id, action: "resend_email" }
            : { id: m.id, resolve: kind === "resolve" },
        ),
      });
      say(
        r.ok
          ? retry
            ? "Resent current order notification. Review the new delivery before resolving."
            : "Updated."
          : "Action failed. Check the provider and try again.",
      );
      await load();
    } catch {
      say("Network error.");
    } finally {
      wait(false);
    }
  }
  if (!view)
    return (
      <p>
        {stale
          ? "Live data unavailable. Check database migration."
          : "Loading operations…"}
      </p>
    );
  const s = view.stats;
  const metrics = {
    Available: s.capacity - s.reserved - s.held,
    Capacity: s.capacity,
    Held: s.held,
    "Paid passes": s.paid,
    EGP: s.revenue,
    Pending: s.pending,
    "Over 2h": s.overdue,
    "Checked in": s.arrived,
    "Mail alerts": s.failedMail,
    Unissued: s.unissued,
  };
  return (
    <section className="cv-panel cv-stack">
      <strong>Operations · refreshes every 20 seconds</strong>
      {stale && <p role="alert">Connection lost. Showing last known totals.</p>}
      {!view.totp && (
        <p className="text-amber-800">
          Admin two-factor authentication is not configured.
        </p>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {Object.entries(metrics).map(([k, v]) => (
          <div
            className={
              v && ["Over 2h", "Mail alerts", "Unissued"].includes(k)
                ? "rounded-xl p-3 bg-amber-100"
                : "cv-hint"
            }
            key={k}
          >
            {k}
            <b className="block text-xl">{v}</b>
          </div>
        ))}
      </div>
      <p className="text-sm">
        Page views · Home {s.home} / Registration {s.register} / Checkout{" "}
        {s.checkout} · Orders {s.submitted} · Browser errors today {s.errors}
      </p>
      <details>
        <summary className="cursor-pointer">
          Email delivery · latest messages and open alerts
        </summary>
        <p role="status" className="text-sm my-3">
          {message}
        </p>
        {view.mail.map((m) => (
          <div
            key={m.id}
            className="flex items-center gap-3 flex-wrap py-2 border-t text-sm"
          >
            <span>
              {reference(m.order_id)} · {m.kind} · {m.state}
            </span>
            {m.provider_id && (
              <button
                disabled={busy}
                className="underline"
                onClick={() => action(m, "check")}
              >
                Check Resend
              </button>
            )}
            {["failed", "bounced"].includes(m.state) && (
              <button
                disabled={busy}
                className="underline"
                onClick={() => action(m, "retry")}
              >
                Retry order email
              </button>
            )}
            {["failed", "bounced", "complained"].includes(m.state) && (
              <button
                disabled={busy}
                className="underline"
                onClick={() => action(m, "resolve")}
              >
                Resolve
              </button>
            )}
          </div>
        ))}
      </details>
      <details>
        <summary className="cursor-pointer">Recent activity</summary>
        {view.activity.map((a, i) => (
          <p className="border-t text-sm py-2" key={i}>
            {new Date(a.created_at).toLocaleString()} · {a.actor} · {a.action} ·{" "}
            {a.subject?.slice(0, 8)} {a.detail}
          </p>
        ))}
      </details>
      <details>
        <summary className="cursor-pointer">Private data export</summary>
        <p>
          Contains customer and QR data. Keep encrypted. Storage files are
          separate.
        </p>
        <a className="underline" download href="/api/admin/backup">
          Download JSON
        </a>
      </details>
    </section>
  );
}
