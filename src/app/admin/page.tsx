import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { AdminHeader } from "@/components/AdminHeader";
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
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function qty(o: Record<string, unknown>) {
  return Number(o.standard_count || 0) + Number(o.premium_count || 0);
}

function isPaid(o: Record<string, unknown>) {
  const s = String(o.payment_status || o.status || "").toLowerCase();
  return s === "paid";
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
    { count: referralLinksCount },
  ] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "payment_status, status, standard_count, premium_count, total_amount, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(10000),
    supabase.from("speakers").select("*", { count: "exact", head: true }),
    supabase.from("sponsors").select("*", { count: "exact", head: true }),
    supabase
      .from("promo_codes")
      .select("code, used_count, max_uses, is_active")
      .order("created_at", { ascending: false }),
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
      .select("*", { count: "exact", head: true }),
  ]);

  const list = orders || [];
  let ticketsIssued = 0;
  let ticketsFree = 0;
  let revenue = 0;
  let paidOrders = 0;
  let pendingOrders = 0;
  let failedOrders = 0;
  let todayOrders = 0;
  let todayRevenue = 0;

  for (const o of list) {
    const status = String(o.payment_status || o.status || "").toLowerCase();
    if (status === "pending") pendingOrders += 1;
    if (status === "failed") failedOrders += 1;
    if (!isPaid(o)) continue;

    paidOrders += 1;
    const q = qty(o);
    ticketsIssued += q;
    const amount = Number(o.total_amount || 0);
    if (amount === 0) ticketsFree += q;
    else revenue += amount;

    const createdMs = o.created_at ? new Date(String(o.created_at)).getTime() : 0;
    if (createdMs >= todayStartMs) {
      todayOrders += 1;
      todayRevenue += amount;
    }
  }

  const newSponsors = newSponsorRequests ?? 0;
  const totalCheckedIn = checkinsTotal ?? 0;
  const checkinRate =
    ticketsIssued > 0 ? Math.round((totalCheckedIn / ticketsIssued) * 100) : 0;

  const cards = [
    {
      href: "/admin/orders",
      title: "Orders & Tickets",
      desc: "Search, filter, confirm pending orders, resend emails, export CSV",
      icon: ShoppingCart,
      tone: "bg-violet-50 text-violet-700",
      badge: pendingOrders > 0 ? `${pendingOrders} pending` : null,
      badgeTone: "bg-amber-500 text-white",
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
      href: "/admin/promo-codes",
      title: "Promo Codes",
      desc: "Discounts, expiration dates, usage limits",
      icon: Tag,
      tone: "bg-emerald-50 text-emerald-700",
      badge: promos ? String(promos.length) : null,
      badgeTone: "bg-emerald-600 text-white",
    },
    {
      href: "/admin/referral-links",
      title: "Referral Links",
      desc: "Sales tracking links per person — no discount",
      icon: Link2,
      tone: "bg-indigo-50 text-indigo-700",
      badge: referralLinksCount ? String(referralLinksCount) : null,
      badgeTone: "bg-indigo-600 text-white",
    },
    {
      href: "/staff/scan",
      title: "Gate Scanner",
      desc: "Open QR camera check-in & attendee lookup for gate staff",
      icon: QrCode,
      tone: "bg-slate-100 text-slate-800",
      badge: "Live",
      badgeTone: "bg-teal-500 text-[#0f2744]",
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <AdminHeader />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-sm text-gray-500 mt-1">
              Live snapshot — tickets, revenue, check-ins, and sponsor inbox (Cairo time)
            </p>
          </div>
          <div className="inline-flex items-center gap-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 px-3 py-1.5 rounded-full self-start sm:self-auto">
            <TrendingUp className="w-3.5 h-3.5" />
            Today: {todayOrders} paid orders · {todayRevenue.toLocaleString()} EGP
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          <Kpi label="Tickets issued" value={String(ticketsIssued)} sub="Confirmed passes" />
          <Kpi
            label="Revenue"
            value={`${revenue.toLocaleString()} EGP`}
            sub={`${paidOrders - (ticketsFree > 0 ? 0 : 0)} paid orders`}
          />
          <Kpi label="Free tickets" value={String(ticketsFree)} sub="0 EGP / 100% promo" />
          <Kpi
            label="Orders"
            value={String(paidOrders)}
            sub={`${pendingOrders} pending · ${failedOrders} failed`}
          />
          <Kpi
            label="Check-ins today"
            value={String(checkinsToday ?? 0)}
            sub={`${totalCheckedIn} total (${checkinRate}%)`}
          />
          <Kpi label="New sponsors" value={String(newSponsors)} sub="Awaiting review" />
        </div>

        {/* Check-in progress bar */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="font-semibold text-gray-900">Gate Attendance Progress</span>
            <span className="text-xs font-semibold text-[#0f2744]">
              {totalCheckedIn} / {ticketsIssued} checked in ({checkinRate}%)
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-gray-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0f2744] to-teal-500 transition-all"
              style={{ width: `${Math.min(100, checkinRate)}%` }}
            />
          </div>
        </div>

        {promos && promos.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-900">
                Promo usage (by tickets)
              </h2>
              <Link
                href="/admin/promo-codes"
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Manage codes →
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {promos.map(
                (p: {
                  code: string;
                  used_count: number;
                  max_uses: number | null;
                  is_active: boolean;
                }) => (
                  <span
                    key={p.code}
                    className={`text-xs font-mono px-3 py-1.5 rounded-full border ${
                      p.is_active
                        ? "bg-teal-50 border-teal-200 text-teal-800"
                        : "bg-gray-50 border-gray-200 text-gray-500"
                    }`}
                  >
                    {p.code}: {p.used_count || 0}
                    {p.max_uses ? ` / ${p.max_uses}` : ""} tickets
                  </span>
                )
              )}
            </div>
          </div>
        )}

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
              <p className="text-sm text-gray-500 mt-1 leading-relaxed">{c.desc}</p>
            </Link>
          ))}
        </div>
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
