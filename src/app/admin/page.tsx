import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import Link from "next/link";
import {
  Users,
  Tag,
  ShoppingCart,
  LogOut,
  Ticket,
  Banknote,
  Gift,
  Handshake,
  TrendingUp,
  ScanLine,
  Inbox,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";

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

function cairoDayStartIso() {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const day = fmt.format(new Date());
  return `${day}T00:00:00+02:00`;
}

export default async function AdminDashboardPage() {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) redirect("/admin/login");

  const [
    { data: orders },
    { count: speakersCount },
    { count: sponsorsCount },
    { data: promos },
    { count: checkinsTotal },
    { count: checkinsToday },
    { count: newSponsorRequests },
  ] = await Promise.all([
    supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(500),
    supabase.from("speakers").select("*", { count: "exact", head: true }),
    supabase.from("sponsors").select("*", { count: "exact", head: true }),
    supabase.from("promo_codes").select("code, used_count, is_active"),
    supabase.from("tickets").select("*", { count: "exact", head: true }).eq("is_used", true),
    supabase
      .from("tickets")
      .select("*", { count: "exact", head: true })
      .eq("is_used", true)
      .gte("used_at", cairoDayStartIso()),
    supabase
      .from("sponsor_inquiries")
      .select("*", { count: "exact", head: true })
      .eq("status", "new"),
  ]);

  const list = orders || [];
  let ticketsIssued = 0;
  let ticketsFree = 0;
  let revenue = 0;
  let paidOrders = 0;
  let pendingOrders = 0;

  for (const o of list) {
    const status = String(o.payment_status || o.status || "").toLowerCase();
    if (status === "pending") pendingOrders += 1;
    if (!isPaid(o)) continue;
    paidOrders += 1;
    const q = qty(o);
    ticketsIssued += q;
    const amount = Number(o.total_amount || 0);
    if (amount === 0) ticketsFree += q;
    else revenue += amount;
  }

  const newSponsors = newSponsorRequests ?? 0;

  const cards = [
    {
      href: "/admin/orders",
      title: "Orders",
      desc: "Search, filter, export, check-ins",
      icon: ShoppingCart,
      tone: "bg-violet-50 text-violet-700",
      badge: null as string | null,
    },
    {
      href: "/admin/speakers",
      title: "Speakers",
      desc: "Photos, titles, homepage order",
      icon: Users,
      tone: "bg-blue-50 text-[#0f2744]",
      badge: speakersCount ? String(speakersCount) : null,
    },
    {
      href: "/admin/sponsors",
      title: "Sponsors",
      desc: "Partner logos and links",
      icon: Handshake,
      tone: "bg-teal-50 text-teal-700",
      badge: sponsorsCount ? String(sponsorsCount) : null,
    },
    {
      href: "/admin/sponsor-inquiries",
      title: "Sponsor requests",
      desc: "Be a Sponsor form submissions",
      icon: Inbox,
      tone: "bg-amber-50 text-amber-800",
      badge: newSponsors > 0 ? `${newSponsors} new` : null,
    },
    {
      href: "/admin/promo-codes",
      title: "Promo codes",
      desc: "Discounts and usage by tickets",
      icon: Tag,
      tone: "bg-emerald-50 text-emerald-700",
      badge: null,
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-[#0f2744] text-white px-6 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold">COVRA Admin</h1>
            <p className="text-xs text-blue-200">Operational dashboard · Cairo time</p>
          </div>
          <form action="/api/admin/logout" method="POST">
            <button
              type="submit"
              className="flex items-center gap-2 text-sm text-blue-200 hover:text-white transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </form>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
          <p className="text-sm text-gray-500 mt-1">
            Live snapshot — tickets, money, check-ins, sponsor inbox
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          <Kpi label="Tickets issued" value={String(ticketsIssued)} sub="Confirmed" />
          <Kpi label="Revenue" value={`${revenue.toLocaleString()} EGP`} sub="Paid orders" />
          <Kpi label="Free tickets" value={String(ticketsFree)} sub="0 EGP" />
          <Kpi label="Orders" value={String(paidOrders)} sub={`${pendingOrders} pending`} />
          <Kpi
            label="Check-ins today"
            value={String(checkinsToday ?? 0)}
            sub={`${checkinsTotal ?? 0} total`}
          />
          <Kpi label="New sponsors" value={String(newSponsors)} sub="Awaiting review" />
        </div>

        {promos && promos.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">
              Promo usage (by tickets)
            </h3>
            <div className="flex flex-wrap gap-2">
              {promos.map((p: { code: string; used_count: number; is_active: boolean }) => (
                <span
                  key={p.code}
                  className={`text-xs font-mono px-3 py-1.5 rounded-full border ${
                    p.is_active
                      ? "bg-teal-50 border-teal-200 text-teal-800"
                      : "bg-gray-50 border-gray-200 text-gray-500"
                  }`}
                >
                  {p.code}: {p.used_count || 0} tickets
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {cards.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="relative bg-white rounded-2xl border border-gray-200 p-6 hover:shadow-md hover:border-[#0f2744]/20 transition-all group hover:-translate-y-0.5 duration-200"
            >
              {c.badge && (
                <span className="absolute top-4 right-4 text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-500 text-white">
                  {c.badge}
                </span>
              )}
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 ${c.tone} group-hover:scale-105 transition-transform`}
              >
                <c.icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-gray-900">{c.title}</h3>
              <p className="text-sm text-gray-500 mt-1">{c.desc}</p>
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
      <div className="text-xs text-gray-500 font-medium mb-2">{label}</div>
      <div className="text-2xl font-bold text-[#0f2744] leading-tight">{value}</div>
      <div className="text-[11px] text-gray-400 mt-1">{sub}</div>
    </div>
  );
}
