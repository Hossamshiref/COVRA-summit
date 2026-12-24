import { adminOrders } from "@/lib/supabase";
import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { AdminHeader } from "@/components/AdminHeader";
import { cairoDayStartIso } from "@/lib/cairo-time";
import { supabaseAdmin as serviceClient } from "@/lib/supabase";
import {
  OrdersAdminClient,
  type AdminOrderRow,
} from "@/components/OrdersAdminClient";

export const dynamic = "force-dynamic";

const supabase = serviceClient!;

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

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; ref?: string }>;
}) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) redirect("/admin/login");

  const { view, ref } = await searchParams;
  const cairoTodayStart = cairoDayStartIso();

  const [
    { data: orders },
    { count: checkinsCairoToday },
    { count: checkedInTotal },
  ] = await Promise.all([
    adminOrders(true),
    supabase
      .from("tickets")
      .select("*", { count: "exact", head: true })
      .eq("is_used", true)
      .gte("used_at", cairoTodayStart),
    supabase
      .from("tickets")
      .select("*", { count: "exact", head: true })
      .eq("is_used", true),
  ]);

  const list = orders || [];

  let ticketsIssued = 0;
  let ticketsFree = 0;
  let revenue = 0;
  let ticketsWithPromo = 0;

  for (const o of list) {
    if (!isPaid(o)) continue;
    const q = ticketQty(o);
    const amount = Number(o.total_amount || 0);
    ticketsIssued += q;
    if (amount === 0) ticketsFree += q;
    else revenue += amount;
    if (o.promo_code) ticketsWithPromo += q;
  }

  const rows: AdminOrderRow[] = list.map((order: Record<string, unknown>) => {
    const status = String(
      order.payment_status || order.status || "unknown",
    ).toLowerCase();
    return {
      id: String(order.id),
      unissued:
        status === "paid" &&
        Array.isArray(order.tickets) &&
        order.tickets.length === 0,
      needsReceipt: Boolean(order.replacement_requested),
      name: displayName(order),
      email: displayEmail(order),
      phone: displayPhone(order),
      jobTitle: String(order.job_title || ""),
      company: String(order.company || ""),
      tickets: ticketQty(order),
      amount: Number(order.total_amount ?? 0),
      status,
      paymentMethod: String(order.payment_method || ""),
      paymobOrderId: String(order.paymob_order_id || ""),
      transactionId: String(order.transaction_id || ""),
      instapaySender: String(order.instapay_sender || ""),
      instapayReference: String(order.instapay_reference || ""),
      hasReceipt: Boolean(order.instapay_receipt_path),
      promo: String(order.promo_code || ""),
      referral: String(order.referral_code || ""),
      createdAt: String(order.created_at || ""),
    };
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <AdminHeader />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
          <p className="text-sm text-gray-500 mt-1">
            Search, filter, inspect tickets, resend confirmation emails, or
            confirm pending orders
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          <Stat
            label="Confirmed seats"
            value={String(ticketsIssued)}
            hint="Confirmed"
          />
          <Stat
            label="With promo"
            value={String(ticketsWithPromo)}
            hint="Ticket count"
          />
          <Stat label="Free tickets" value={String(ticketsFree)} hint="0 EGP" />
          <Stat
            label="Revenue"
            value={`${revenue.toLocaleString()} EGP`}
            hint="Paid only"
          />
          <Stat
            label="Check-ins today"
            value={String(checkinsCairoToday ?? 0)}
            hint="Cairo day"
          />
          <Stat
            label="Check-ins total"
            value={String(checkedInTotal ?? 0)}
            hint="All time"
          />
        </div>

        <OrdersAdminClient
          key={JSON.stringify([view, ref])}
          orders={rows}
          initialView={view}
          initialRef={ref}
          now={Date.now()}
        />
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
