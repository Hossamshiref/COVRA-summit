"use client";

import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";

export type AdminOrderRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  tickets: number;
  amount: number;
  status: string;
  promo: string;
  createdAt: string;
};

type Props = {
  orders: AdminOrderRow[];
};

export function OrdersAdminClient({ orders }: Props) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "paid" | "pending" | "failed">("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return orders.filter((o) => {
      if (status !== "all" && o.status !== status) return false;
      if (from) {
        const t = new Date(o.createdAt).getTime();
        if (t < new Date(from).getTime()) return false;
      }
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        if (new Date(o.createdAt).getTime() > end.getTime()) return false;
      }
      if (!query) return true;
      return (
        o.name.toLowerCase().includes(query) ||
        o.email.toLowerCase().includes(query) ||
        o.phone.toLowerCase().includes(query) ||
        o.id.toLowerCase().includes(query) ||
        o.promo.toLowerCase().includes(query)
      );
    });
  }, [orders, q, status, from, to]);

  const exportCsv = () => {
    const header = [
      "id",
      "name",
      "email",
      "phone",
      "tickets",
      "amount_egp",
      "status",
      "promo",
      "created_at",
    ];
    const lines = [header.join(",")];
    for (const o of filtered) {
      lines.push(
        [
          o.id,
          csv(o.name),
          csv(o.email),
          csv(o.phone),
          o.tickets,
          o.amount,
          o.status,
          csv(o.promo),
          o.createdAt,
        ].join(",")
      );
    }
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `covra-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row gap-3 lg:items-end">
        <div className="flex-1">
          <label className="text-xs font-medium text-gray-500 block mb-1">
            Search
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, email, phone, order id, promo…"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-300 bg-white text-sm text-gray-900 focus:outline-none focus:border-[#0f2744]"
            />
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-1">
            Status
          </label>
          <select
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as "all" | "paid" | "pending" | "failed")
            }
            className="px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-sm text-gray-900"
          >
            <option value="all">All</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-1">From</label>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-1">To</label>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-sm text-gray-900"
          />
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f2744] text-white text-sm font-semibold hover:bg-[#1a3a5c]"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      <p className="text-xs text-gray-500">
        Showing {filtered.length} of {orders.length} orders
      </p>

      {!filtered.length ? (
        <div className="text-center py-16 text-gray-500 text-sm">
          No matching orders.
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-sm min-w-[900px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Email</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Phone</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Tickets</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Amount</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Promo</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50/80">
                  <td className="px-4 py-3 font-medium text-gray-900">{o.name}</td>
                  <td className="px-4 py-3 text-gray-600">{o.email}</td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                    {o.phone || "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-900">{o.tickets}</td>
                  <td className="px-4 py-3 text-gray-900">
                    {o.amount === 0 ? (
                      <span className="text-emerald-700 font-medium">Free</span>
                    ) : (
                      `${o.amount} EGP`
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          o.status === "paid"
                            ? "bg-emerald-100 text-emerald-800"
                            : o.status === "pending"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {o.status}
                      </span>
                      {o.status === "paid" && o.promo && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-100">
                          + promo
                        </span>
                      )}
                      {o.status === "paid" && o.amount === 0 && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-100">
                          free
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">
                    {o.promo || "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                    {o.createdAt
                      ? new Date(o.createdAt).toLocaleString("en-EG", {
                          timeZone: "Africa/Cairo",
                        })
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function csv(v: string) {
  const s = String(v ?? "").replace(/"/g, '""');
  return `"${s}"`;
}
