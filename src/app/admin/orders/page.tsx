import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import {
  OrdersAdminClient,
  type AdminOrderRow,
} from "@/components/OrdersAdminClient";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function ticketQty(order: Record<string, unknown>) {
  return Number(order.standard_count || 0) + Number(order.premium_count || 0);
}

function isPaid(order: Record<string, unknown>) {
  const s = String(order.payment_status || order.status || "").toLowerCase();
  return s === "paid";
}

function displayName(order: Record<string, unknown>) {
  return (
    (order.user_name as string) ||
    (order.attendee_name as string) ||
    (order.name as string) ||
    "—"
  );
}

function displayEmail(order: Record<string, unknown>) {
  return (
    (order.user_email as string) ||
    (order.attendee_email as string) ||
    (order.email as string) ||
    "—"
  );
}

function displayPhone(order: Record<string, unknown>) {
  return (
    (order.user_phone as string) ||
    (order.attendee_phone as string) ||
    (order.phone as string) ||
    "—"
  );
}

export default async function AdminOrdersPage() {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) redirect("/admin/login");

  const [{ data: orders }, { count: checkedInToday }, { count: checkedInTotal }] =
    await Promise.all([
      supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000),
      supabase
        .from("tickets")
        .select("*", { count: "exact", head: true })
        .eq("is_used", true)
        .gte(
          "used_at",
          new Date(
            new Date().toLocaleString("en-US", { timeZone: "Africa/Cairo" })
          )
            .toISOString()
            .slice(0, 10) + "T00:00:00.000Z"
        ),
      supabase
        .from("tickets")
        .select("*", { count: "exact", head: true })
        .eq("is_used", true),
    ]);

  // More reliable "today Cairo" for check-ins
  const cairoTodayStart = cairoDayStartIso();
  const { count: checkinsCairoToday } = await supabase
    .from("tickets")
    .select("*", { count: "exact", head: true })
    .eq("is_used", true)
    .gte("used_at", cairoTodayStart);

  const list = orders || [];

  let ticketsIssued = 0;
  let ticketsFree = 0;
  let revenue = 0;
  let ticketsWithPromo = 0;

  for (const o of list) {
    if (!isPaid(o)) continue;
    const qty = ticketQty(o);
    const amount = Number(o.total_amount || 0);
    ticketsIssued += qty;
    if (amount === 0) ticketsFree += qty;
    else revenue += amount;
    if (o.promo_code) ticketsWithPromo += qty;
  }

  const rows: AdminOrderRow[] = list.map((order: Record<string, unknown>) => {
    const status = String(
      order.payment_status || order.status || "unknown"
    ).toLowerCase();
    return {
      id: String(order.id),
      name: displayName(order),
      email: displayEmail(order),
      phone: displayPhone(order),
      tickets: ticketQty(order),
      amount: Number(order.total_amount ?? 0),
      status,
      promo: String(order.promo_code || ""),
      createdAt: String(order.created_at || ""),
    };
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-[#0f2744] text-white px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <Link href="/admin" className="text-blue-200 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-lg font-bold">Orders</h1>
            <p className="text-xs text-blue-200">
              Search · filter · export · check-ins
            </p>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          <Stat label="Tickets issued" value={String(ticketsIssued)} hint="Confirmed" />
          <Stat label="With promo" value={String(ticketsWithPromo)} hint="Ticket count" />
          <Stat label="Free tickets" value={String(ticketsFree)} hint="0 EGP" />
          <Stat
            label="Revenue"
            value={`${revenue.toLocaleString()} EGP`}
            hint="Paid only"
          />
          <Stat
            label="Check-ins today"
            value={String(checkinsCairoToday ?? checkedInToday ?? 0)}
            hint="Cairo day"
          />
          <Stat
            label="Check-ins total"
            value={String(checkedInTotal ?? 0)}
            hint="All time"
          />
        </div>

        <OrdersAdminClient orders={rows} />
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="text-xs text-gray-500 font-medium">{label}</div>
      <div className="text-xl font-bold text-[#0f2744] mt-1">{value}</div>
      <div className="text-[11px] text-gray-400 mt-1">{hint}</div>
    </div>
  );
}

/** Start of "today" in Africa/Cairo as ISO for filtering used_at */
function cairoDayStartIso() {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const day = fmt.format(new Date()); // YYYY-MM-DD
  // Approximate: Cairo is UTC+2 in winter; used_at is stored in UTC
  return `${day}T00:00:00+02:00`;
}
