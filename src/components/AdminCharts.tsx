"use client";

import { useState } from "react";
import Link from "next/link";
import { BarChart3, PieChart, Trophy, Tag } from "lucide-react";

export type DailyPoint = {
  day: string;
  label: string;
  tickets: number;
  revenue: number;
  orders: number;
};

export type ReferralLeaderboardItem = {
  code: string;
  name: string;
  tickets: number;
  orders: number;
  revenue: number;
};

export type PromoStatItem = {
  code: string;
  used: number;
  max: number | null;
  active: boolean;
};

type Props = {
  dailySeries: DailyPoint[];
  breakdown: {
    paidRevenueOrders: number;
    freePromoOrders: number;
    pendingOrders: number;
    pendingInstapayOrders: number;
    failedOrders: number;
  };
  referralLeaderboard: ReferralLeaderboardItem[];
  promoStats: PromoStatItem[];
};

export function AdminCharts({
  dailySeries,
  breakdown,
  referralLeaderboard,
  promoStats,
}: Props) {
  const [metric, setMetric] = useState<"tickets" | "revenue">("tickets");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxVal = Math.max(
    1,
    ...dailySeries.map((d) => (metric === "tickets" ? d.tickets : d.revenue))
  );

  const totalOrders =
    breakdown.paidRevenueOrders +
    breakdown.freePromoOrders +
    breakdown.pendingOrders +
    breakdown.failedOrders;

  const donutSegments = [
    {
      label: "Paid (Revenue)",
      value: breakdown.paidRevenueOrders,
      color: "#0f2744",
      dot: "bg-[#0f2744]",
    },
    {
      label: "Free (100% Promo)",
      value: breakdown.freePromoOrders,
      color: "#14b8a6",
      dot: "bg-teal-500",
    },
    {
      label: "Pending",
      value: breakdown.pendingOrders,
      color: "#f59e0b",
      dot: "bg-amber-500",
    },
    {
      label: "Failed",
      value: breakdown.failedOrders,
      color: "#ef4444",
      dot: "bg-red-500",
    },
  ];

  // SVG Donut math
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const maxRefTickets = Math.max(1, ...referralLeaderboard.map((r) => r.tickets));
  const totalRefTickets = referralLeaderboard.reduce((sum, r) => sum + r.tickets, 0);

  return (
    <div className="space-y-6">
      {/* Row 1: 14-day Trend + Order Breakdown Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 14-day Trend */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#0f2744]/5 text-[#0f2744] flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">
                  14-Day Sales Velocity
                </h2>
                <p className="text-[11px] text-gray-500">
                  Confirmed orders · Cairo time
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-lg bg-gray-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMetric("tickets")}
                className={`px-3 py-1 rounded-md transition-colors ${
                  metric === "tickets"
                    ? "bg-white text-[#0f2744] shadow-sm"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Tickets
              </button>
              <button
                type="button"
                onClick={() => setMetric("revenue")}
                className={`px-3 py-1 rounded-md transition-colors ${
                  metric === "revenue"
                    ? "bg-white text-[#0f2744] shadow-sm"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Revenue (EGP)
              </button>
            </div>
          </div>

          <div className="relative h-48 flex items-end gap-1.5 sm:gap-2 pt-6 pb-2 border-b border-gray-100">
            {/* Horizontal guide lines */}
            <div className="absolute inset-x-0 top-6 bottom-2 flex flex-col justify-between pointer-events-none">
              <div className="border-t border-dashed border-gray-100 w-full" />
              <div className="border-t border-dashed border-gray-100 w-full" />
              <div className="border-t border-dashed border-gray-100 w-full" />
            </div>

            {dailySeries.map((d, idx) => {
              const val = metric === "tickets" ? d.tickets : d.revenue;
              const pct = Math.max(val > 0 ? 6 : 2, Math.round((val / maxVal) * 100));
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={d.day}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="relative flex-1 h-full flex flex-col justify-end items-center group cursor-pointer"
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-20 -translate-y-full bg-[#0f2744] text-white text-[10px] font-medium px-2.5 py-1.5 rounded-lg shadow-lg whitespace-nowrap pointer-events-none">
                      <div className="font-bold">{d.label}</div>
                      <div>
                        {d.tickets} tickets · {d.revenue.toLocaleString()} EGP
                      </div>
                    </div>
                  )}
                  <div
                    className={`w-full max-w-[28px] rounded-t-lg transition-all duration-300 ${
                      val === 0
                        ? "bg-gray-100"
                        : isHovered
                        ? "bg-teal-500"
                        : "bg-gradient-to-t from-[#0f2744] to-[#1d487d]"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-1 mt-2 text-[10px] text-gray-400 font-mono">
            {dailySeries.map((d, idx) => (
              <span
                key={d.day}
                className={`flex-1 text-center truncate ${
                  idx % 2 === 1 ? "hidden sm:block" : ""
                }`}
              >
                {d.label}
              </span>
            ))}
          </div>
        </div>

        {/* Order Status Donut */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
              <PieChart className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900">Order Breakdown</h2>
              <p className="text-[11px] text-gray-500">By status & payment</p>
            </div>
          </div>

          <div className="flex items-center justify-center my-2">
            <div className="relative w-36 h-36">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#f3f4f6"
                  strokeWidth="16"
                />
                {totalOrders > 0 &&
                  donutSegments.map((seg) => {
                    if (seg.value === 0) return null;
                    const fraction = seg.value / totalOrders;
                    const strokeDasharray = `${fraction * circumference} ${circumference}`;
                    const strokeDashoffset = -cumulativePercent * circumference;
                    cumulativePercent += fraction;
                    return (
                      <circle
                        key={seg.label}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="16"
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold text-[#0f2744]">
                  {totalOrders}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  Orders
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 mt-3">
            {donutSegments.map((seg) => (
              <div
                key={seg.label}
                className="flex items-center justify-between text-xs"
              >
                <span className="flex items-center gap-2 text-gray-600">
                  <span className={`w-2.5 h-2.5 rounded-full ${seg.dot}`} />
                  {seg.label}
                </span>
                <span className="font-bold text-gray-900 tabular-nums">
                  {seg.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Sales Team / Referral Leaderboard + Promo Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Referral Leaderboard */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">
                  Sales Team Leaderboard
                </h2>
                <p className="text-[11px] text-gray-500">
                  Confirmed tickets sold via referral links
                </p>
              </div>
            </div>
            <Link
              href="/admin/referral-links"
              className="text-xs font-semibold text-indigo-700 hover:underline"
            >
              Manage →
            </Link>
          </div>

          {referralLeaderboard.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-400">
              No referral sales recorded yet. Create links under Referral Links to
              track your sales team.
            </div>
          ) : (
            <div className="space-y-3.5">
              {referralLeaderboard.slice(0, 6).map((r, i) => {
                const widthPct = Math.max(
                  r.tickets > 0 ? 8 : 0,
                  Math.round((r.tickets / maxRefTickets) * 100)
                );
                const sharePct =
                  totalRefTickets > 0
                    ? Math.round((r.tickets / totalRefTickets) * 100)
                    : 0;
                return (
                  <div key={r.code} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                          {i + 1}
                        </span>
                        <span className="font-semibold text-gray-900 truncate">
                          {r.name}
                        </span>
                        <span className="font-mono text-[10px] text-gray-400">
                          /{r.code}
                        </span>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <span className="font-bold text-[#0f2744]">
                          {r.tickets} tickets
                        </span>
                        <span className="text-gray-400 ml-1.5">
                          ({r.revenue.toLocaleString()} EGP · {sharePct}%)
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-teal-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Promo Codes Usage */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Tag className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">
                  Promo Code Performance
                </h2>
                <p className="text-[11px] text-gray-500">
                  Tickets redeemed per code
                </p>
              </div>
            </div>
            <Link
              href="/admin/promo-codes"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Manage →
            </Link>
          </div>

          {promoStats.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-400">
              No promo codes created yet.
            </div>
          ) : (
            <div className="space-y-3.5">
              {promoStats.slice(0, 6).map((p) => {
                const pct =
                  p.max && p.max > 0
                    ? Math.min(100, Math.round((p.used / p.max) * 100))
                    : p.used > 0
                    ? 100
                    : 0;
                return (
                  <div key={p.code} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-gray-900">
                          {p.code}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                            p.active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {p.active ? "Active" : "Paused"}
                        </span>
                      </div>
                      <span className="font-semibold text-gray-700 tabular-nums">
                        {p.used}
                        {p.max ? ` / ${p.max}` : " tickets"}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          p.active ? "bg-teal-500" : "bg-gray-300"
                        }`}
                        style={{ width: `${p.used === 0 ? 0 : Math.max(6, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
