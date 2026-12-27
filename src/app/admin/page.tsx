import { ScheduleEditor } from "@/components/Schedule";
import { paymentStatus } from "@/lib/paymob";
import { groupAttempts } from "@/lib/order-attempts";
import { adminOrders } from "@/lib/supabase";
import AgendaEditor from "@/components/AgendaEditor";
import Operations from "@/components/Operations";
import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { AdminHeader } from "@/components/AdminHeader";
import {
  AdminCharts,
  type DailyPoint,
  type ReferralLeaderboardItem,
} from "@/components/AdminCharts";
import { cairoDayStartIso } from "@/lib/cairo-time";
import Link from "next/link";
import {
  Users,
  Tag,
  ShoppingCart,
  Handshake,
  Inbox,
  QrCode,
  TrendingUp,
  Link2,
} from "lucide-react";
import { supabaseAdmin as serviceClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const supabase = serviceClient!;

function qty(o: Record<string, unknown>) {
  return Number(o.standard_count || 0) + Number(o.premium_count || 0);
}

function isPaid(o: Record<string, unknown>) {
  const s = String(o.payment_status || o.status || "").toLowerCase();
  return s === "paid";
}

function cairoDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function shortDayLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    month: "short",
    day: "numeric",
  }).format(date);
}

export default async function AdminDashboardPage() {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) redirect("/admin/login");

  const todayStartIso = cairoDayStartIso();
  const todayStartMs = new Date(todayStartIso).getTime();

  const [
    { data: orders },
    { count: speakersCount },
    { count: sponsorsCount },
    { data: promos },
    { count: checkinsTotal },
    { count: checkinsToday },
    { count: newSponsorRequests },
    { data: referralLinks },
  ] = await Promise.all([
    adminOrders(),
    supabase.from("speakers").select("*", { count: "exact", head: true }),
    supabase.from("sponsors").select("*", { count: "exact", head: true }),
    supabase
      .from("promo_codes")
      .select("code, used_count, max_uses, is_active")
      .order("used_count", { ascending: false }),
    supabase
      .from("tickets")
      .select("*", { count: "exact", head: true })
      .eq("is_used", true),
    supabase
      .from("tickets")
      .select("*", { count: "exact", head: true })
      .eq("is_used", true)
      .gte("used_at", todayStartIso),
    supabase
      .from("sponsor_inquiries")
      .select("*", { count: "exact", head: true })
      .eq("status", "new"),
    supabase
      .from("referral_links")
      .select("code, name, is_active")
      .order("created_at", { ascending: false }),
  ]);

  const list = orders || [];
  let ticketsIssued = 0;
  let ticketsFree = 0;
  let revenue = 0;
  const buyerEmails = new Set<string>();
  let paidOrders = 0;
  let paidRevenueOrders = 0;
  let freePromoOrders = 0;
  let pendingOrders = 0;
  let pendingInstapayOrders = 0;
  let failedOrders = 0;
  let todayOrders = 0;
  let todayRevenue = 0;

  // Prepare 14-day series map (oldest -> today)
  const dayMap = new Map<string, DailyPoint>();
  const now = Date.now();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now - i * 86_400_000);
    const key = cairoDateKey(d);
    dayMap.set(key, {
      day: key,
      label: shortDayLabel(d),
      tickets: 0,
      revenue: 0,
      orders: 0,
    });
  }

  const refAgg: Record<
    string,
    { tickets: number; orders: number; revenue: number }
  > = Object.create(null);
  const directAgg = { tickets: 0, orders: 0, revenue: 0 };

  const mix = { instapay: 0, paymob: 0, other: 0 };
  let oldest: { id: string; date: string } | null = null;
  for (const o of list) {
    const status = String(o.payment_status || o.status || "").toLowerCase();
    const method = String(o.payment_method || "").toLowerCase();

    if (status === "pending") {
      pendingOrders += 1;
      if (method === "instapay") {
        pendingInstapayOrders += 1;
        if (!oldest || Date.parse(o.created_at) < Date.parse(oldest.date))
          oldest = { id: o.id, date: o.created_at };
      }
    }
    if (status === "failed") failedOrders += 1;
    if (!isPaid(o)) continue;

    paidOrders += 1;
    const email = String(o.user_email || "")
      .trim()
      .toLowerCase();
    if (email) buyerEmails.add(email);
    const q = qty(o);
    ticketsIssued += q;
    const amount = Number(o.total_amount || 0);
    if (amount === 0) {
      ticketsFree += q;
      freePromoOrders += 1;
    } else {
      mix[method === "instapay" || method === "paymob" ? method : "other"] +=
        amount;
      revenue += amount;
      paidRevenueOrders += 1;
    }

    const createdDate = o.created_at ? new Date(String(o.created_at)) : null;
    if (createdDate && createdDate.getTime() >= todayStartMs) {
      todayOrders += 1;
      todayRevenue += amount;
    }
    if (createdDate) {
      const key = cairoDateKey(createdDate);
      const point = dayMap.get(key);
      if (point) {
        point.tickets += q;
        point.revenue += amount;
        point.orders += 1;
      }
    }

    const refCode = String(o.referral_code || "")
      .trim()
      .toLowerCase();
    if (refCode) {
      if (!refAgg[refCode])
        refAgg[refCode] = { tickets: 0, orders: 0, revenue: 0 };
      refAgg[refCode].tickets += q;
      refAgg[refCode].orders += 1;
      refAgg[refCode].revenue += amount;
    } else {
      directAgg.tickets += q;
      directAgg.orders += 1;
      directAgg.revenue += amount;
    }
  }

  const refNameMap = new Map<string, string>();
  for (const r of referralLinks || []) {
    refNameMap.set(String(r.code).toLowerCase(), String(r.name));
  }

  const referralLeaderboard: ReferralLeaderboardItem[] = [
    ...(directAgg.tickets > 0 || Object.keys(refAgg).length > 0
      ? [
          {
            code: "direct",
            name: "Main Website (Direct)",
            tickets: directAgg.tickets,
            orders: directAgg.orders,
            revenue: directAgg.revenue,
          },
        ]
      : []),
    ...Object.entries(refAgg).map(([code, stats]) => ({
      code,
      name: refNameMap.get(code) || code,
      tickets: stats.tickets,
      orders: stats.orders,
      revenue: stats.revenue,
    })),
  ].sort((a, b) => b.tickets - a.tickets || b.revenue - a.revenue);

  const promoStats = (promos || []).map(
    (p: {
      code: string;
      used_count: number;
      max_uses: number | null;
      is_active: boolean;
    }) => ({
      code: p.code,
      used: p.used_count || 0,
      max: p.max_uses,
      active: p.is_active,
    }),
  );

  const newSponsors = newSponsorRequests ?? 0;
  const totalCheckedIn = checkinsTotal ?? 0;
  const checkinRate =
    ticketsIssued > 0 ? Math.round((totalCheckedIn / ticketsIssued) * 100) : 0;

  const cards = [
    {
      href: "/admin/orders",
      title: "Orders & Tickets",
      desc: "Match transfers to bank records, issue tickets and resend emails",
      icon: ShoppingCart,
      tone: "bg-violet-50 text-violet-700",
      badge: null,
      badgeTone: "bg-amber-500 text-white",
    },
    {
      href: "/admin/referral-links",
      title: "Referral Links",
      desc: "Sales tracking links per person — no discount",
      icon: Link2,
      tone: "bg-indigo-50 text-indigo-700",
      badge: referralLinks ? String(referralLinks.length) : null,
      badgeTone: "bg-indigo-600 text-white",
    },
    {
      href: "/admin/promo-codes",
      title: "Promo Codes",
      desc: "Discounts, expiration dates, usage limits",
      icon: Tag,
      tone: "bg-emerald-50 text-emerald-700",
      badge: promos ? String(promos.length) : null,
      badgeTone: "bg-emerald-600 text-white",
    },
    {
      href: "/admin/speakers",
      title: "Speakers",
      desc: "Photos, roles, bios, active toggle, homepage order",
      icon: Users,
      tone: "bg-blue-50 text-[#0f2744]",
      badge: speakersCount ? String(speakersCount) : null,
      badgeTone: "bg-[#0f2744] text-white",
    },
    {
      href: "/admin/sponsors",
      title: "Sponsors",
      desc: "Partner logos, tiers, website links, visibility",
      icon: Handshake,
      tone: "bg-teal-50 text-teal-700",
      badge: sponsorsCount ? String(sponsorsCount) : null,
      badgeTone: "bg-teal-600 text-white",
    },
    {
      href: "/admin/sponsor-inquiries",
      title: "Sponsor Requests",
      desc: "Be a Sponsor form submissions & follow-up status",
      icon: Inbox,
      tone: "bg-amber-50 text-amber-800",
      badge: newSponsors > 0 ? `${newSponsors} new` : null,
      badgeTone: "bg-red-500 text-white",
    },
    {
      href: "/staff/scan",
      title: "Gate Scanner",
      desc: "Open QR camera check-in & attendee lookup for gate staff",
      icon: QrCode,
      tone: "bg-slate-100 text-slate-800",
      badge: null,
      badgeTone: "bg-teal-500 text-[#0f2744]",
    },
  ];

  return (
    <div className="board min-h-screen">
      <AdminHeader />

      <div className="board-main">
        <Operations
          newSponsors={newSponsors}
          paidOrders={paidOrders}
          confirmedBuyers={buyerEmails.size}
          failedOrders={failedOrders}
          freeOrders={freePromoOrders}
          mix={mix}
          oldest={oldest}
          daily={Array.from(dayMap.values())}
          mode={paymentStatus().state}
          latest={groupAttempts(
            list.map((o) => ({
              o,
              email: o.user_email || "",
              status: o.payment_status,
              paymentMethod: o.payment_method || "",
              transactionId: String(o.transaction_id || ""),
              instapaySender: o.instapay_sender || "",
              hasReceipt: !!o.instapay_receipt_path,
              needsReceipt: !!o.replacement_requested,
            })),
          )
            .slice(0, 5)
            .map(({ items }) =>
              items.map(({ o }) => ({
                id: o.id,
                method: o.payment_method || "—",
                amount: Number(o.total_amount),
                state: o.payment_status,
                date: o.created_at,
              })),
            )}
          late={
            list.filter(
              (o) =>
                o.payment_method === "paymob" &&
                o.payment_status === "failed" &&
                o.transaction_id,
            ).length
          }
          today={todayRevenue}
          payments={
            <details
              id="payments"
              className="mb-5 rounded-2xl bg-white border border-slate-200 p-5 text-slate-900"
            >
              <summary className="cursor-pointer font-bold">
                Paymob · {paymentStatus().state} · {paymentStatus().count}{" "}
                configured IDs
              </summary>
              <p className="my-3 text-sm">
                Configuration only. Verify each payment method in Paymob before
                launch.
              </p>
              <ul className="grid gap-2 sm:grid-cols-2 text-sm">
                {paymentStatus().checks.map(([label, ok]) => (
                  <li
                    key={label}
                    className={ok ? "text-teal-800" : "text-amber-800"}
                  >
                    {ok ? "✓" : "–"} {label}
                  </li>
                ))}
              </ul>
              <a
                href="/admin/orders?view=paymob_pending"
                className="inline-block mt-4 font-bold text-teal-800 underline"
              >
                Review pending Paymob orders
              </a>
              <a
                className="block mt-3 text-amber-900 font-bold underline"
                href="/admin/orders?view=paymob_late"
              >
                Late payments to review (
                {
                  list.filter(
                    (o) =>
                      o.payment_method === "paymob" &&
                      o.payment_status === "failed" &&
                      o.transaction_id,
                  ).length
                }
                )
              </a>
            </details>
          }
          reports={
            <details
              id="reports"
              className="group rounded-2xl bg-white border border-slate-200 p-4 sm:p-6"
            >
              <summary className="cursor-pointer font-bold text-[#102b46]">
                <TrendingUp className="inline me-2 text-teal-700" size={19} />
                Sales &amp; referrals
                <span className="block mt-1 text-sm font-medium text-slate-600">
                  Paid orders placed today · {todayOrders} /{" "}
                  {todayRevenue.toLocaleString()} EGP · Cairo time
                </span>
              </summary>
              <div className="space-y-5 mt-5">
                <p className="text-sm text-slate-600">
                  Snapshot at page load · Reload for updated charts and daily
                  totals.
                </p>
                {/* KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                  <Kpi
                    label="Confirmed seats"
                    value={String(ticketsIssued)}
                    sub="Confirmed passes"
                  />
                  <Kpi
                    label="Revenue"
                    value={`${revenue.toLocaleString()} EGP`}
                    sub={`${paidRevenueOrders} paid orders`}
                  />
                  <Kpi
                    label="Free tickets"
                    value={String(ticketsFree)}
                    sub="0 EGP / 100% promo"
                  />
                  <Kpi
                    label="Confirmed orders"
                    value={String(paidOrders)}
                    sub={`${pendingOrders} pending · ${failedOrders} failed`}
                  />
                  <Kpi
                    label="Check-ins today"
                    value={String(checkinsToday ?? 0)}
                    sub={`${totalCheckedIn} total (${checkinRate}%)`}
                  />
                  <Kpi
                    label="Sponsor requests"
                    value={String(newSponsors)}
                    sub="Awaiting review"
                  />
                </div>

                {/* Check-in progress bar */}
                <div className="bg-white rounded-2xl border border-gray-200 p-5">
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-semibold text-gray-900">
                      Gate Attendance Progress
                    </span>
                    <span className="text-xs font-semibold text-[#0f2744]">
                      {totalCheckedIn} / {ticketsIssued} checked in (
                      {checkinRate}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0f2744] to-teal-500 transition-all"
                      style={{ width: `${Math.min(100, checkinRate)}%` }}
                    />
                  </div>
                </div>

                {/* Interactive Analytics & Diagrams */}
                <AdminCharts
                  dailySeries={Array.from(dayMap.values())}
                  breakdown={{
                    paidRevenueOrders,
                    freePromoOrders,
                    pendingOrders,
                    pendingInstapayOrders,
                    failedOrders,
                  }}
                  referralLeaderboard={referralLeaderboard}
                  promoStats={promoStats}
                />
              </div>
            </details>
          }
          setup={
            <>
              <div id="agenda-editor">
                <ScheduleEditor />
                <AgendaEditor />
              </div>
              <h2 className="text-xl font-bold text-[#102b46]">
                Manage the summit
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {cards.map((c) => (
                  <Link
                    key={c.href}
                    href={c.href}
                    className="relative bg-white rounded-2xl border border-gray-200 p-6 hover:shadow-md hover:border-[#0f2744]/25 transition-all group hover:-translate-y-0.5 duration-200"
                  >
                    {c.badge && (
                      <span
                        className={`absolute top-4 right-4 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${c.badgeTone}`}
                      >
                        {c.badge}
                      </span>
                    )}
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 ${c.tone} group-hover:scale-105 transition-transform`}
                    >
                      <c.icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-semibold text-gray-900">{c.title}</h3>
                    <p className="text-sm text-gray-500 mt-1 leading-relaxed">
                      {c.desc}
                    </p>
                  </Link>
                ))}
              </div>
            </>
          }
        />
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4 hover:shadow-sm transition-shadow">
      <div className="text-xs text-gray-500 font-medium mb-1.5">{label}</div>
      <div className="text-xl sm:text-2xl font-bold text-[#0f2744] leading-tight">
        {value}
      </div>
      <div className="text-[11px] text-gray-400 mt-1">{sub}</div>
    </div>
  );
}
