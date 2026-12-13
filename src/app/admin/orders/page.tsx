import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function ticketQty(order: Record<string, unknown>) {
  return (
    Number(order.standard_count || 0) + Number(order.premium_count || 0)
  );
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

export default async function AdminOrdersPage() {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) redirect("/admin/login");

  const { data: orders } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  const list = orders || [];

  let ticketsIssued = 0;
  let ticketsFree = 0;
  let ticketsDiscountedPaid = 0;
  let revenue = 0;

  for (const o of list) {
    if (!isPaid(o)) continue;
    const qty = ticketQty(o);
    const amount = Number(o.total_amount || 0);
    ticketsIssued += qty;
    if (amount === 0) {
      ticketsFree += qty;
    } else {
      // paid with possible promo still counted as issued paid tickets
      if (o.promo_code) ticketsDiscountedPaid += qty;
      revenue += amount;
    }
  }

  // tickets that used any promo (free or partial) among paid orders
  let ticketsWithPromo = 0;
  for (const o of list) {
    if (!isPaid(o)) continue;
    if (o.promo_code) ticketsWithPromo += ticketQty(o);
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-[#0f2744] text-white px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <Link href="/admin" className="text-blue-200 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-lg font-bold">Orders</h1>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {/* Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-xs text-gray-500 font-medium">Tickets issued</div>
            <div className="text-2xl font-bold text-[#0f2744] mt-1">{ticketsIssued}</div>
            <div className="text-[11px] text-gray-400 mt-1">Paid / free confirmed only</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-xs text-gray-500 font-medium">With promo</div>
            <div className="text-2xl font-bold text-teal-700 mt-1">{ticketsWithPromo}</div>
            <div className="text-[11px] text-gray-400 mt-1">Tickets that used a code</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-xs text-gray-500 font-medium">Free tickets</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">{ticketsFree}</div>
            <div className="text-[11px] text-gray-400 mt-1">0 EGP confirmed</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-xs text-gray-500 font-medium">Total revenue</div>
            <div className="text-2xl font-bold text-[#0f2744] mt-1">
              {revenue.toLocaleString()} <span className="text-sm font-semibold">EGP</span>
            </div>
            <div className="text-[11px] text-gray-400 mt-1">From paid orders</div>
          </div>
        </div>

        {!list.length ? (
          <div className="text-center py-20 text-gray-500">
            <p>No orders yet.</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Email</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Tickets</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Amount</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Promo</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((order: Record<string, unknown>) => {
                    const amount = Number(order.total_amount ?? 0);
                    const status = String(
                      order.payment_status || order.status || "unknown"
                    ).toLowerCase();
                    return (
                      <tr
                        key={String(order.id)}
                        className="border-b border-gray-100 last:border-0"
                      >
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {displayName(order)}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {displayEmail(order)}
                        </td>
                        <td className="px-4 py-3 text-gray-600">{ticketQty(order)}</td>
                        <td className="px-4 py-3 font-medium">
                          {amount === 0 ? (
                            <span className="text-emerald-700">Free</span>
                          ) : (
                            <span className="text-gray-900">{amount} EGP</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-500 font-mono text-xs">
                          {(order.promo_code as string) || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              status === "paid"
                                ? "bg-green-100 text-green-700"
                                : status === "pending"
                                ? "bg-yellow-100 text-yellow-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-500 text-xs">
                          {order.created_at
                            ? new Date(String(order.created_at)).toLocaleString()
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
