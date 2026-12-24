"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  RefreshCw,
  ArrowUpRight,
  Clock3,
  Mail,
  Ticket,
  ClipboardList,
} from "lucide-react";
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
  const [updated, stamp] = useState<Date>();
  const [loading, spin] = useState(false);
  const running = useRef(false);
  const load = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    spin(true);
    try {
      const r = await fetch("/api/admin/operations", {
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw Error();
      set(await r.json());
      stamp(new Date());
      flag(false);
    } catch {
      flag(true);
    } finally {
      running.current = false;
      spin(false);
    }
  }, []);
  useEffect(() => {
    load();
    const visible = () => {
      if (!document.hidden) void load();
    };
    const id = setInterval(visible, 20000);
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", visible);
    };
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
        {stale && (
          <button className="cv-alt ms-2" onClick={load}>
            Retry
          </button>
        )}{" "}
        <Link href="/admin/orders" className="underline ms-2">
          Open orders
        </Link>
      </p>
    );
  const s = view.stats;
  const available = Math.max(0, s.capacity - s.reserved - s.held);
  const format = (n: number) => n.toLocaleString("en-US");
  const queue = [
    {
      name: "Pending orders",
      value: s.pending,
      href: "/admin/orders?view=pending",
      icon: ClipboardList,
    },
    {
      name: "InstaPay over 2h",
      value: s.overdue,
      href: "/admin/orders?view=overdue",
      icon: Clock3,
    },
    {
      name: "Paid without tickets",
      value: s.unissued,
      href: "/admin/orders?view=unissued",
      icon: Ticket,
    },
    {
      name: "Failed or bounced",
      value: s.failedMail,
      href: "#delivery",
      icon: Mail,
    },
  ];
  return (
    <div className="space-y-5">
      <section className="summit-hero text-white rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div>
            <h1 className="text-2xl font-bold">Summit dashboard</h1>
            <p className="text-xs text-teal-100 mt-2">
              {stale ? "Last successful update" : "Updated"}{" "}
              {updated?.toLocaleTimeString("en-GB", {
                timeZone: "Africa/Cairo",
              })}{" "}
              Cairo · Every 20s
            </p>
          </div>
          <button
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold"
            disabled={loading}
            onClick={load}
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
        {stale && (
          <p role="alert" className="mt-3 text-amber-200">
            Connection lost. These totals may be out of date.
          </p>
        )}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 mt-7">
          {[
            ["Revenue · EGP", format(s.revenue)],
            ["Confirmed seats", format(s.paid)],
            ["Available now", format(available)],
            ["Checked in", format(s.arrived)],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-sm text-slate-200">{label}</p>
              <b className="text-2xl sm:text-3xl block mt-1 tabular-nums">
                {value}
              </b>
            </div>
          ))}
        </div>
        <div
          className="mt-6 h-2 flex bg-white/20 rounded-full overflow-hidden"
          aria-hidden
        >
          {[s.paid, s.reserved - s.paid, s.held].map((n, i) => (
            <div
              key={i}
              className={["bg-teal-300", "bg-amber-300", "bg-sky-400"][i]}
              style={{
                width: (100 * Math.max(n, 0)) / Math.max(1, s.capacity) + "%",
              }}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs mt-3 font-semibold">
          <span className="text-teal-200">Confirmed {format(s.paid)}</span>
          <span className="text-amber-200">
            Pending seats {format(s.reserved - s.paid)}
          </span>
          <span className="text-sky-200">Temporary holds {format(s.held)}</span>
          <span className="sm:ms-auto">Capacity {format(s.capacity)}</span>
        </div>
      </section>
      <section className="cv-panel cv-stack">
        <div className="flex justify-between flex-wrap items-center gap-3">
          <h2 className="text-xl font-bold">Review queue</h2>
          <Link
            className="cv-btn text-sm"
            href="/admin/orders?view=instapay_pending"
          >
            Review InstaPay <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {queue.map(({ name, icon: Icon, value, href }) => (
            <a
              key={name}
              href={href}
              onClick={() => {
                if (href === "#delivery")
                  document
                    .querySelector("details#delivery")
                    ?.setAttribute("open", "");
              }}
              className={
                "rounded-2xl border p-3 sm:p-4 hover:border-teal-600 " +
                (value
                  ? "bg-amber-50 border-amber-200 text-amber-950"
                  : "bg-slate-50 border-slate-100")
              }
            >
              <div className="flex items-center justify-between">
                <Icon size={19} />
                <ArrowUpRight size={15} />
              </div>
              <b className="block text-2xl mt-2">{format(value)}</b>
              <span className="text-sm">{name}</span>
            </a>
          ))}
        </div>
        <p className="text-sm text-slate-600">
          Match the amount and reference to the incoming bank transfer before
          confirming a receipt.
        </p>
        {!view.totp && (
          <p className="text-sm text-amber-900 bg-amber-50 rounded-xl p-3">
            Admin two-factor authentication is not configured.
          </p>
        )}
        <details className="border-t pt-4">
          <summary className="cursor-pointer font-bold">
            Website activity · {format(s.errors)} browser errors today
          </summary>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              ["Home views", s.home],
              ["Registration views", s.register],
              ["Checkout views", s.checkout],
              ["Orders submitted", s.submitted],
            ].map(([label, n]) => (
              <div className="cv-hint" key={label}>
                {label}
                <b className="block text-xl">{format(Number(n))}</b>
              </div>
            ))}
          </div>
          <p className="text-sm mt-3">
            All-time page views include repeated visits. Orders include every
            payment status. Errors reset at midnight in Cairo.
          </p>
        </details>
        <details id="delivery" className="border-t pt-4 scroll-mt-32">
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
                <Link
                  className="underline"
                  href={"/admin/orders?ref=" + reference(m.order_id)}
                >
                  {reference(m.order_id)}
                </Link>{" "}
                · {m.kind} · {m.state}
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
          <summary className="cursor-pointer">
            Recent activity · Cairo time
          </summary>
          {view.activity.map((a, i) => (
            <p className="border-t text-sm py-2" key={i}>
              {new Date(a.created_at).toLocaleString("en-GB", {
                timeZone: "Africa/Cairo",
              })}{" "}
              · {a.actor} · {a.action} · {a.subject?.slice(0, 8)} {a.detail}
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
    </div>
  );
}
