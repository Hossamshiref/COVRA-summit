"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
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
  created_at?: string;
  kind: string;
  provider_id?: string;
  state: string;
  order_id: string;
};
type View = {
  services: Record<string, boolean>;
  gates:
    | { label: string; total: number; recent: number; last_scan: string }[]
    | null;
  stats: Record<string, number>;
  browserErrors?:
    { created_at: string; subject: string; detail: string }[] | null;
  activity: {
    actor: string;
    action: string;
    detail: string;
    subject: string;
    created_at: string;
  }[];
  mail: Mail[];
  waiting: number;
  totp: boolean;
};
const sendPulseHistory =
  "https://login.sendpulse.com/smtp/statistic/my-index/show/statlist/";
function provider(mail: Mail) {
  return mail.provider_id?.startsWith("sp:")
    ? "SendPulse"
    : mail.provider_id
      ? "Resend"
      : "";
}
export default function Operations({
  setup,
  newSponsors,
  paidOrders,
  confirmedBuyers,
  failedOrders,
  freeOrders,
  payments,
  reports,
  mix,
  oldest,
  daily,
  mode,
  latest,
  late,
  today,
}: {
  setup: React.ReactNode;
  newSponsors: number;
  paidOrders: number;
  confirmedBuyers: number;
  failedOrders: number;
  freeOrders: number;
  payments: React.ReactNode;
  reports: React.ReactNode;
  mix: { instapay: number; paymob: number; other: number };
  oldest: { id: string; date: string } | null;
  daily: {
    day: string;
    label: string;
    revenue: number;
    tickets: number;
    orders: number;
  }[];
  mode: string;
  late: number;
  today: number;
  latest: {
    id: string;
    method: string;
    amount: number;
    state: string;
    date: string;
  }[][];
}) {
  const router = useRouter();
  const [metric, pick] = useState<"revenue" | "tickets" | "orders">("revenue");
  const [days, period] = useState(14);
  const points = daily.slice(-days);
  const peak = Math.max(1, ...points.map((v) => v[metric]));
  const [panel, choosePanel] = useState("Overview");
  const [issuesOnly, showIssues] = useState(false);
  const [filterMail, search] = useState("");
  const openPanel = (id: string, issues = false) => {
    search("");
    showIssues(issues);
    choosePanel("Email delivery");
    requestAnimationFrame(() => {
      const panel = document.querySelector<HTMLDetailsElement>(
        "#" + id + " details,details#" + id,
      );
      if (panel) {
        panel.open = true;
        panel.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  };
  const [view, set] = useState<View>(),
    [message, say] = useState(""),
    [busy, wait] = useState(false),
    [stale, flag] = useState(false);
  const [updated, stamp] = useState<Date>();
  const [loading, spin] = useState(false);
  const previous = useRef("");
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
      const data: View = await r.json();
      const key = JSON.stringify([
        data.stats.submitted,
        data.stats.pending,
        data.stats.revenue,
        data.stats.paid,
        data.stats.arrived,
        data.stats.unissued,
        data.stats.overdue,
        data.stats.failedMail,
        data.stats.reserved,
        data.stats.capacity,
      ]);
      if (previous.current && previous.current !== key) router.refresh();
      previous.current = key;
      set(data);
      stamp(new Date());
      flag(false);
    } catch {
      flag(true);
    } finally {
      running.current = false;
      spin(false);
    }
  }, [router]);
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
  async function resumeMail() {
    wait(true);
    try {
      const res = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wake: true }),
      });
      say(
        res.ok
          ? "Queue check requested. This page refreshes every 20 seconds."
          : "Queue check failed. Try again later.",
      );
    } catch {
      say("Could not reach the server.");
    } finally {
      wait(false);
    }
  }
  async function action(m: Mail, kind: string) {
    if (
      kind === "retry" &&
      !window.confirm(
        "Check sending history first. Send the current order email again, including all active guest passes?",
      )
    )
      return;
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
            ? "Order notification requested. Review the latest delivery before resolving."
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
  const matchingMail = view.mail.filter(
    (m) =>
      (!issuesOnly || ["failed", "bounced"].includes(m.state)) &&
      [m.order_id ? reference(m.order_id) : "", m.kind, m.state, provider(m)]
        .join(" ")
        .toLowerCase()
        .includes(filterMail.trim().toLowerCase()),
  );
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
    <div className="ops">
      <div className="board-top">
        <div>
          <p className="eyebrow">COVRA SUMMIT / 30 JAN 2027</p>
          <h1>Summit dashboard</h1>
        </div>
        <div className="board-actions">
          <span>
            {stale ? "Offline" : "Updated"}{" "}
            {updated?.toLocaleTimeString("en-GB", { timeZone: "Africa/Cairo" })}{" "}
            Cairo · 20s
          </span>
          <button
            disabled={loading}
            onClick={() => {
              load();
              router.refresh();
            }}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <Link href="/admin/orders?view=instapay_pending">
            Review InstaPay <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
      {stale && (
        <p role="alert">Connection lost. Figures may be out of date.</p>
      )}
      {late > 0 && (
        <Link
          className="block bg-red-100 text-red-900 p-3 rounded-xl"
          href="/admin/orders?view=paymob_late"
        >
          {late} late Paymob payments need review →
        </Link>
      )}
      {(view.waiting > 0 ||
        s.failedMail > 0 ||
        s.unissued > 0 ||
        newSponsors > 0) && (
        <div className="ops-flags" role="status">
          {s.unissued > 0 && (
            <Link href="/admin/orders?view=unissued">
              Paid bookings missing passes · {s.unissued} ↗
            </Link>
          )}
          {view.waiting > 0 && (
            <button
              onClick={() => {
                openPanel("delivery");
                search("waiting");
              }}
            >
              Email queue · {format(view.waiting)} waiting ↗
            </button>
          )}
          {s.failedMail > 0 && (
            <button onClick={() => openPanel("delivery", true)}>
              Review {s.failedMail} email issues ↗
            </button>
          )}
          {newSponsors > 0 && (
            <Link className="ops-brand" href="/admin/sponsor-inquiries">
              {newSponsors} new sponsor inquiries ↗
            </Link>
          )}
        </div>
      )}
      <div className="metrics">
        {[
          [
            "Revenue · EGP",
            s.revenue,
            "Today · " + format(today) + " EGP",
            "/admin/orders?view=paid",
          ],
          [
            "Confirmed seats",
            s.paid,
            Math.round((s.paid * 100) / Math.max(1, s.capacity)) +
              "% of capacity",
            "/admin/tickets",
          ],
          [
            "Available now",
            available,
            format(s.held) + " temporary holds",
            "#allocation",
          ],
          [
            "Checked in",
            s.arrived,
            format(Math.max(0, s.paid - s.arrived)) + " yet to arrive",
            "/admin/tickets?view=checked_in",
          ],
        ].map(([label, n, sub, href]) => (
          <Link
            key={label}
            href={String(href)}
            onClick={(event) => {
              if (href === "#allocation") {
                event.preventDefault();
                choosePanel("Overview");
                requestAnimationFrame(() =>
                  document.getElementById("allocation")?.focus(),
                );
              }
            }}
          >
            <span>
              {label}
              <ArrowUpRight size={16} />
            </span>
            <b>{format(Number(n))}</b>
            <small>{sub}</small>
          </Link>
        ))}
      </div>
      <nav className="ops-nav" aria-label="Dashboard sections">
        {[
          "Overview",
          "Gate activity",
          "Payments",
          "Email delivery",
          "Reports",
          "Event setup",
          "Activity",
          "Readiness",
        ].map((label) => (
          <button
            key={label}
            aria-pressed={panel === label}
            onClick={() =>
              label === "Email delivery"
                ? openPanel("delivery")
                : choosePanel(label)
            }
          >
            {label}
          </button>
        ))}
        <Link href="/admin/tickets">Tickets ↗</Link>
      </nav>
      <div hidden={panel !== "Overview"} className="ops-screen">
        <div className="board-pair">
          <section className="tile">
            <div className="tile-head">
              <h2>Sales overview</h2>
              <select
                aria-label="Sales period"
                value={days}
                onChange={(e) => period(Number(e.target.value))}
              >
                <option value="7">Last 7 days</option>
                <option value="14">Last 14 days</option>
              </select>
            </div>
            <div className="sales-switch">
              {(["revenue", "tickets", "orders"] as const).map((k) => (
                <button
                  key={k}
                  aria-pressed={metric === k}
                  onClick={() => pick(k)}
                >
                  {k}
                </button>
              ))}
              <strong>
                {format(points.reduce((a, p) => a + p[metric], 0))}{" "}
                {metric === "revenue" ? "EGP" : metric}
              </strong>
            </div>
            <div className="bars">
              {points.map((p) => (
                <div
                  key={p.day}
                  tabIndex={0}
                  aria-label={p.label + " " + format(p[metric]) + " " + metric}
                >
                  <i style={{ height: (p[metric] / peak) * 100 + "%" }} />
                  <small>{p.day.slice(-2)}</small>
                  <span>
                    {p.label} · {format(p[metric])}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-8">
              Confirmed orders by booking date · Cairo time · Refresh for latest
            </p>
          </section>
          <section className="tile review">
            <div className="tile-head">
              <h2>Review queue</h2>
              <Link href="/admin/orders">All orders ↗</Link>
            </div>
            {queue.map(({ name, icon: Icon, value, href }) => (
              <a
                key={name}
                href={href}
                onClick={(e) => {
                  if (href === "#delivery") {
                    e.preventDefault();
                    openPanel("delivery", true);
                  }
                }}
              >
                <Icon size={17} />
                {name}
                <b className={value ? "flag" : ""}>{format(value)}</b>
                <ArrowUpRight size={15} />
              </a>
            ))}
            <p className="text-xs mt-3 text-slate-500">
              Verify the bank transfer before approving a receipt.
            </p>
          </section>
        </div>
        <div className="board-pair">
          <section className="tile">
            <div className="tile-head">
              <h2>Latest orders</h2>
              <Link href="/admin/orders">Search orders ↗</Link>
            </div>
            {latest.length === 0 && (
              <p className="text-sm text-slate-500 py-6">
                Bookings will appear here as they arrive.
              </p>
            )}
            {latest.map((group) => {
              const first = group[0];
              const rows = group.map((o) => (
                <Link
                  key={o.id}
                  className="order-line"
                  href={"/admin/orders?ref=" + reference(o.id)}
                >
                  <b>{reference(o.id)}</b>
                  <span>{o.method}</span>
                  <span>{format(o.amount)} EGP</span>
                  <strong data-status={o.state}>{o.state}</strong>
                </Link>
              ));
              return group.length === 1 ? (
                rows
              ) : (
                <details
                  key={first.id}
                  className="border-b border-slate-200 py-3"
                >
                  <summary className="text-sm cursor-pointer font-semibold">
                    {first.state === "failed" ? "Failed" : "Pending"} ×{" "}
                    {group.length} · {first.method} · {reference(first.id)}
                  </summary>
                  {rows}
                </details>
              );
            })}
          </section>
          <section id="allocation" tabIndex={-1} className="tile scroll-mt-32">
            <div className="tile-head">
              <h2>Seat allocation</h2>
              <b>{format(s.capacity)} total</b>
            </div>
            <div className="seat-bar">
              {[s.paid, s.reserved - s.paid, s.held].map((n, i) => (
                <i
                  key={i}
                  style={{
                    width:
                      (100 * Math.max(n, 0)) / Math.max(1, s.capacity) + "%",
                  }}
                />
              ))}
            </div>
            {["Confirmed", "Pending seats", "Temporary holds", "Available"].map(
              (l, i) => (
                <div className="seat-row" key={l}>
                  <i />
                  {l}
                  <b>
                    {format(
                      [s.paid, s.reserved - s.paid, s.held, available][i],
                    )}
                  </b>
                </div>
              ),
            )}
            <p className="mt-3 text-sm text-slate-600">
              Temporary holds last up to 20 minutes. Contact details appear in
              Orders after submission. Uploaded InstaPay receipts stay pending
              until reviewed.
            </p>
          </section>
        </div>
      </div>
      <div hidden={panel !== "Gate activity"} className="ops-screen">
        <div className="board-actions">
          <Link href="/admin/tickets">Guest list ↗</Link>
        </div>
        <section className="tile my-4">
          <div className="tile-head">
            <h2>Gate activity</h2>
            <Link href="/staff/scan">Scanner ↗</Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 my-4">
            <Link
              className="rounded-xl bg-teal-950 p-4 text-white hover:bg-teal-900 focus-visible:ring"
              href="/admin/tickets?view=checked_in"
            >
              <span className="text-sm font-semibold">Checked in ↗</span>
              <strong className="block text-3xl mt-1 tabular-nums">
                {format(s.arrived)}
              </strong>
            </Link>
            <div className="rounded-xl bg-teal-50 p-4 text-teal-950">
              <span className="text-sm font-semibold">Last 5 minutes</span>
              <strong className="block text-3xl mt-1 tabular-nums">
                {view.gates
                  ? format(
                      view.gates.reduce(
                        (sum, gate) => sum + Number(gate.recent),
                        0,
                      ),
                    )
                  : "—"}
              </strong>
            </div>
            <Link
              className="rounded-xl border border-slate-200 p-4 hover:bg-slate-50 focus-visible:ring"
              href="/admin/tickets?view=unused"
            >
              <span className="text-sm font-semibold">Unused tickets ↗</span>
              <span className="block mt-1 text-sm text-slate-600">
                Find guests who haven’t checked in.
              </span>
            </Link>
          </div>
          <p className="text-sm text-slate-500">
            Synced entries only · Cairo time
          </p>
          {!view.gates ? (
            <p>Gate breakdown unavailable</p>
          ) : !view.gates.length ? (
            <p className="py-3">Waiting for the first check-in</p>
          ) : (
            <div className="gate-grid mt-3">
              {view.gates.map((g) => (
                <div
                  key={g.label}
                  className="rounded-xl bg-slate-100 p-4 break-words"
                >
                  <strong>{g.label}</strong>
                  <div className="text-2xl font-bold">
                    {g.total}{" "}
                    <span className="text-sm text-teal-800">
                      +{g.recent} in 5m
                    </span>
                  </div>
                  <small>
                    Last scan{" "}
                    {new Date(g.last_scan).toLocaleString("en-GB", {
                      timeZone: "Africa/Cairo",
                    })}
                  </small>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      <div hidden={panel !== "Readiness"} className="ops-screen">
        <div className="board-pair">
          <section className="tile">
            <div className="tile-head">
              <h2>Service configuration</h2>
              <span>Server settings</span>
            </div>
            <p className="text-sm text-slate-600 mb-3">
              Checks configuration only. Test payments, mail delivery and
              cameras separately.
            </p>
            {(
              [
                ["Paymob", mode === "Live", mode],
                ["InstaPay", view.services.instapay],
                ["Ticket email", view.services.email],
                ["SendPulse SMTP", view.services.sendpulse],
                ["Resend", view.services.resend],
                ["QR signing", view.services.signing],
                ["Scanner access", view.services.scanner],
                ["Event reminders", view.services.reminders],
              ] as const
            ).map(([label, ok, status]) => (
              <div className="ops-check" key={label}>
                <b>{label}</b>
                <span data-ok={ok}>
                  {status || (ok ? "Configured" : "Off")}
                </span>
              </div>
            ))}
            {view.services.reminders && (
              <div className="mt-3 text-sm text-slate-600">
                <b>29 Jan 2027 · noon–1 PM Cairo</b>
                <p>
                  {format(confirmedBuyers)} unique confirmed buyers. Only buyers
                  with an unused, active pass get a reminder.
                </p>
                <p
                  className={
                    confirmedBuyers >= 80
                      ? "mt-2 font-bold text-amber-900 bg-amber-50 rounded-lg p-3"
                      : "mt-2"
                  }
                >
                  {confirmedBuyers >= 80 && "Check capacity before sending. "}
                  Resend Free allows 100 emails per day, shared with fallback
                  deliveries.
                </p>
              </div>
            )}
          </section>
          <section className="tile">
            <div className="tile-head">
              <h2>Event day</h2>
            </div>
            <div className="ops-links">
              <Link href="/admin/orders?view=unissued">
                {s.unissued} paid orders missing tickets ↗
              </Link>
              <Link href="/admin/orders?view=paymob_late">
                {late} late payments ↗
              </Link>
              <button onClick={() => openPanel("delivery", true)}>
                {s.failedMail} delivery issues ↗
              </button>
              <Link href="/admin/sponsor-inquiries">
                Sponsor inbox · {newSponsors} new ↗
              </Link>
              <Link href="/staff/scan">Open scanner ↗</Link>
              <button onClick={() => choosePanel("Activity")}>
                Activity & private backup ↗
              </button>
            </div>
            <p className="text-sm mt-5">
              Before doors open, test a training pass on two phones. Check one
              acceptance, then a duplicate rejection. Keep one emergency lane if
              offline.
            </p>
          </section>
        </div>
      </div>
      <div hidden={panel !== "Payments"} className="ops-screen">
        <div className="board-actions">
          <Link href="/admin/orders?view=paymob">Paymob · {mode} ↗</Link>
          <Link href="/admin/orders?view=paymob_late">Late payments ↗</Link>
        </div>
        <div className="grid gap-3 mb-4 md:grid-cols-2">
          <section className="tile">
            <h2 className="font-bold">Gross payments · EGP</h2>
            <div className="flex gap-5 flex-wrap mt-3">
              {[
                ["Paymob", mix.paymob],
                ["InstaPay", mix.instapay],
                ["Other", mix.other],
              ].map(([label, value]) => (
                <div key={label}>
                  <span className="text-sm text-slate-500">{label}</span>
                  <strong className="block text-xl tabular-nums">
                    {format(Number(value))}
                  </strong>
                </div>
              ))}
            </div>
          </section>
          <section className="tile">
            <h2 className="font-bold">InstaPay review</h2>
            {oldest ? (
              <Link
                className="block mt-3 underline text-teal-800"
                href={"/admin/orders?ref=" + reference(oldest.id)}
              >
                Oldest pending · {reference(oldest.id)} ·{" "}
                {new Date(oldest.date).toLocaleString("en-GB", {
                  timeZone: "Africa/Cairo",
                })}{" "}
                ↗
              </Link>
            ) : (
              <p className="mt-3">No pending transfers</p>
            )}
          </section>
        </div>
        {payments}
      </div>
      <div hidden={panel !== "Email delivery"} className="ops-screen">
        <section className="tile">
          <div className="tile-head">
            <h2>Ticket notifications</h2>
            <Link href="/admin/tickets" className="text-teal-800 underline">
              Ticket emails by order ↗
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl p-4 bg-teal-50 text-teal-950 text-sm">
              <b>
                {view.services.sendpulse
                  ? "SendPulse · Primary"
                  : view.services.resend
                    ? "Resend · Primary"
                    : "Sending unavailable"}
              </b>
              <p className="mt-1">
                Accepted means the provider received the email. Check delivery
                before retrying.
              </p>
              {view.services.sendpulse && (
                <a
                  href={sendPulseHistory}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-2 underline font-semibold"
                >
                  Open SendPulse history ↗
                </a>
              )}
            </div>
            <div className="rounded-xl p-4 bg-slate-50 text-slate-800 text-sm">
              <b>
                {view.services.resend
                  ? view.services.sendpulse
                    ? "Resend · Backup"
                    : "Resend · Delivery status"
                  : "Resend · Off"}
              </b>
              <p className="mt-1">
                {view.services.sendpulse && view.services.resend
                  ? "Temporary SMTP rejections switch to Resend. "
                  : ""}
                Check Resend messages individually in the log.
              </p>
              <button
                className="mt-2 underline font-semibold"
                onClick={() => choosePanel("Readiness")}
              >
                Reminder capacity ↗
              </button>
            </div>
          </div>
        </section>
        <details id="delivery" className="border-t pt-4 scroll-mt-32">
          <summary className="cursor-pointer">
            Email delivery · latest messages and open alerts
          </summary>
          <p role="status" className="text-sm my-3">
            {message}
          </p>
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <button
              className="cv-alt"
              aria-pressed={issuesOnly}
              onClick={() => showIssues(!issuesOnly)}
            >
              {issuesOnly ? "Show recent emails" : "Failed or bounced only"}
            </button>
            <span className="text-sm text-slate-600">
              {matchingMail.length} shown
            </span>
          </div>
          {!issuesOnly && (
            <div className="my-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 text-sm">
              <div>
                <b>{format(view.waiting)} waiting for delivery</b>
                <p>
                  Automatic retries when capacity returns. The log shows up to
                  30 of the oldest waiting messages.
                </p>
              </div>
              {view.waiting > 0 && (
                <button className="cv-alt" disabled={busy} onClick={resumeMail}>
                  Check queue now
                </button>
              )}
            </div>
          )}
          {issuesOnly && (
            <p className="my-3 text-sm">
              {s.failedMail
                ? "Failed or bounced · showing the latest matching alerts"
                : "No failed or bounced emails."}
            </p>
          )}
          <input
            className="cv-field"
            type="search"
            placeholder="Search by reference, status, type or provider"
            aria-label="Search email log"
            value={filterMail}
            onChange={(e) => search(e.target.value)}
          />
          {!view.mail.length && !issuesOnly && !filterMail && (
            <p className="text-sm text-slate-600 mt-3">
              No booking notifications yet. New messages will appear here.
            </p>
          )}
          {!matchingMail.length && filterMail && (
            <p>No matching recent messages.</p>
          )}
          {matchingMail.map((m) => (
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
                · {m.kind} ·{" "}
                <b
                  className={
                    ["failed", "bounced", "complained"].includes(m.state)
                      ? "text-red-800"
                      : ["waiting", "sending", "queued"].includes(m.state)
                        ? "text-amber-800"
                        : "text-teal-800"
                  }
                >
                  {m.state}
                </b>{" "}
                {m.created_at && (
                  <small className="ms-2">
                    {new Date(m.created_at).toLocaleString("en-GB", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Africa/Cairo",
                    })}
                  </small>
                )}
              </span>
              {m.provider_id?.startsWith("sp:") ? (
                <a
                  className="text-teal-800 underline"
                  href={sendPulseHistory}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  SendPulse history ↗
                </a>
              ) : (
                m.provider_id && (
                  <button
                    disabled={busy}
                    className="underline"
                    onClick={() => action(m, "check")}
                  >
                    Check Resend
                  </button>
                )
              )}
              {!m.kind?.startsWith("reminder-") &&
                ["failed", "bounced"].includes(m.state) && (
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
      </div>
      <div hidden={panel !== "Reports"} className="ops-screen">
        <section className="tile">
          <div className="tile-head">
            <h2>Booking journey</h2>
            <span>All time</span>
          </div>
          <div className="ops-funnel">
            {(
              [
                ["Home views", s.home],
                ["Details views", s.register],
                ["Checkout views", s.checkout],
                ["Orders", s.submitted],
                ["Confirmed orders", paidOrders],
              ] as const
            ).map(([label, n]) => (
              <div key={label}>
                <small>{label}</small>
                <b>{format(n)}</b>
                <progress
                  value={n}
                  max={Math.max(
                    1,
                    s.home,
                    s.register,
                    s.checkout,
                    s.submitted,
                    paidOrders,
                  )}
                />
              </div>
            ))}
          </div>
          <p className="text-sm mt-4">
            {s.submitted
              ? ((paidOrders / s.submitted) * 100).toFixed(1) + "% confirmed"
              : "No submissions yet"}{" "}
            · {freeOrders} free orders · {failedOrders} failed orders. Page
            counts include reloads, not unique visitors.
          </p>
        </section>
        {reports}
      </div>
      <div hidden={panel !== "Event setup"} className="ops-screen">
        {setup}
      </div>
      <div hidden={panel !== "Activity"}>
        <section className="board-tools">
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
          <details>
            <summary className="cursor-pointer font-bold">
              Browser errors · latest 25
            </summary>
            <p className="text-sm text-slate-600 mt-2">
              Cairo time across all days. Repeated errors on the same page are
              grouped. Older counts may have no details.
            </p>
            {view.browserErrors == null ? (
              <p className="mt-3">Details unavailable. Refresh to try again.</p>
            ) : view.browserErrors.length === 0 ? (
              <p className="mt-3">No detailed reports yet.</p>
            ) : (
              view.browserErrors.map((report, index) => (
                <div
                  className="border-t py-3 mt-2 text-sm break-words"
                  key={index}
                >
                  <strong>{report.subject}</strong>
                  {" · "}
                  <time dateTime={report.created_at}>
                    {new Date(report.created_at).toLocaleString("en-GB", {
                      timeZone: "Africa/Cairo",
                    })}
                  </time>
                  <p className="text-slate-700 mt-1">{report.detail}</p>
                </div>
              ))
            )}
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
    </div>
  );
}
