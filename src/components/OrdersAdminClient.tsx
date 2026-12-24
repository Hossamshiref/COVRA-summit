"use client";

import { useMemo, useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { reference } from "@/lib/event";
import {
  Download,
  Search,
  Eye,
  X,
  Loader2,
  Mail,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Ticket as TicketIcon,
  Smartphone,
  Image as ImageIcon,
} from "lucide-react";

export type AdminOrderRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  jobTitle?: string;
  company?: string;
  tickets: number;
  amount: number;
  status: string;
  paymentMethod?: string;
  paymobOrderId?: string;
  transactionId?: string;
  instapaySender?: string;
  instapayReference?: string;
  hasReceipt?: boolean;
  unissued: boolean;
  needsReceipt: boolean;
  promo: string;
  referral?: string;
  createdAt: string;
};

interface OrderTicketItem {
  id: string;
  ticket_type: string;
  is_used: boolean;
  used_at?: string | null;
}

const views = [
  "all",
  "instapay_pending",
  "paymob",
  "paymob_pending",
  "paymob_late",
  "overdue",
  "unissued",
  "paid",
  "pending",
  "failed",
] as const;
type View = (typeof views)[number];
const cairoDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
type Props = {
  initialView?: string;
  initialRef?: string;
  now: number;
  orders: AdminOrderRow[];
};

export function OrdersAdminClient({
  orders,
  initialView,
  initialRef,
  now,
}: Props) {
  const router = useRouter();
  const [rows, setRows] = useState<AdminOrderRow[]>(orders);

  const [q, setQ] = useState(
    typeof initialRef === "string" && /^CV-[0-9A-F]{8}$/i.test(initialRef)
      ? initialRef
      : "",
  );
  const [status, setStatus] = useState<View>(
    views.find((v) => v === initialView) ?? "all",
  );
  const [refreshing, transition] = useTransition();
  const [time, clock] = useState(now);
  useEffect(() => {
    setRows(orders);
    clock(Date.now());
  }, [orders]);
  useEffect(() => {
    const id = setInterval(() => clock(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  function age(o: AdminOrderRow) {
    if (o.status !== "pending") return null;
    const minutes = Math.max(
      0,
      Math.floor((time - Date.parse(o.createdAt)) / 60000),
    );
    return (
      <span
        className={
          minutes >= 120
            ? "text-rose-700 font-bold text-xs"
            : "text-amber-800 text-xs"
        }
      >
        {o.needsReceipt ? "Replacement requested · " : "Waiting "}
        {Math.floor(minutes / 60)}h {minutes % 60}m
      </span>
    );
  }
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRow | null>(
    null,
  );
  const [orderTickets, setOrderTickets] = useState<OrderTicketItem[]>([]);
  const [fraudSignals, setFraudSignals] = useState<{
    duplicateHashCount: number;
    duplicateRefCount: number;
    sameSenderOtherOrders: number;
  } | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [proof, setProof] = useState<{
    receipt_amount?: number;
    review_note?: string;
    replacement_requested?: boolean;
  }>({});
  const [actionMsg, setActionMsg] = useState("");
  const [actionErr, setActionErr] = useState("");

  const pendingInstapayCount = useMemo(
    () =>
      rows.filter(
        (o) => o.status === "pending" && o.paymentMethod === "instapay",
      ).length,
    [rows],
  );

  const filtered = useMemo(() => {
    const query = q
      .trim()
      .toLowerCase()
      .replace(/^cv-(?=[a-f0-9]{8}$)/, "");
    const matches = rows.filter((o) => {
      if (status === "paymob_late") {
        if (
          o.paymentMethod !== "paymob" ||
          o.status !== "failed" ||
          !o.transactionId
        )
          return false;
      } else if (status === "paymob" || status === "paymob_pending") {
        if (
          o.paymentMethod !== "paymob" ||
          (status === "paymob_pending" && o.status !== "pending")
        )
          return false;
      } else if (status === "unissued") {
        if (!o.unissued || o.status !== "paid") return false;
      } else if (status === "instapay_pending" || status === "overdue") {
        if (status === "overdue" && time - Date.parse(o.createdAt) <= 7200000)
          return false;
        if (!(o.status === "pending" && o.paymentMethod === "instapay"))
          return false;
      } else if (status !== "all" && o.status !== status) {
        return false;
      }
      if (from || to) {
        if (!Number.isFinite(Date.parse(o.createdAt))) return false;
        const day = cairoDay.format(new Date(o.createdAt));
        if ((from && day < from) || (to && day > to)) return false;
      }
      if (!query) return true;
      return (
        o.name.toLowerCase().includes(query) ||
        o.email.toLowerCase().includes(query) ||
        o.phone.toLowerCase().includes(query) ||
        (o.company || "").toLowerCase().includes(query) ||
        (o.jobTitle || "").toLowerCase().includes(query) ||
        (o.instapaySender || "").toLowerCase().includes(query) ||
        (o.instapayReference || "").toLowerCase().includes(query) ||
        (o.paymobOrderId || "").includes(query) ||
        (o.transactionId || "").includes(query) ||
        o.id.toLowerCase().includes(query) ||
        o.promo.toLowerCase().includes(query) ||
        (o.referral || "").toLowerCase().includes(query)
      );
    });
    return ["overdue", "pending", "instapay_pending"].includes(status)
      ? matches.sort(
          (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
        )
      : matches;
  }, [rows, q, status, from, to, time]);

  const openDetail = async (order: AdminOrderRow) => {
    setSelectedOrder(order);
    setProof({});
    setOrderTickets([]);
    setFraudSignals(null);
    setActionMsg("");
    setActionErr("");
    setModalLoading(true);
    try {
      const res = await fetch(
        `/api/admin/orders?orderId=${encodeURIComponent(order.id)}`,
      );
      const data = await res.json();
      if (res.ok) {
        setProof(data.order);
        setOrderTickets(data.tickets || []);
        setFraudSignals(data.fraudSignals || null);
      } else {
        setActionErr(data.error || "Failed to load tickets");
      }
    } catch {
      setActionErr("Network error loading order details");
    } finally {
      setModalLoading(false);
    }
  };

  const runAction = async (
    orderId: string,
    action:
      "mark_paid" | "mark_failed" | "request_replacement" | "resend_email",
  ) => {
    const review = action === "request_replacement" || action === "mark_failed";
    const note = review
      ? window
          .prompt("Reason shown to the customer (max 400 characters)")
          ?.trim()
      : "";
    if (review && !note) return;
    if (
      action === "mark_paid" &&
      !window.confirm(
        "I matched the transfer reference, recipient and amount against the receiving account.",
      )
    )
      return;
    setActionLoading(action);
    setActionMsg("");
    setActionErr("");
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, action, note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      if (action === "request_replacement") {
        await openDetail(selectedOrder!);
        setActionMsg(
          data.emailed
            ? "Replacement requested."
            : "Replacement requested. Check mail delivery.",
        );
        return;
      }
      if (action === "mark_paid" || action === "mark_failed") {
        const nextStatus = action === "mark_paid" ? "paid" : "failed";
        setRows((prev) =>
          prev.map((r) =>
            r.id === orderId ? { ...r, status: nextStatus } : r,
          ),
        );
        setSelectedOrder((prev) =>
          prev && prev.id === orderId ? { ...prev, status: nextStatus } : prev,
        );
        if (action === "mark_paid") {
          await openDetail({
            ...(selectedOrder as AdminOrderRow),
            status: "paid",
          });
          setActionMsg(
            data.emailed === false
              ? "Paid. Ticket email failed. Retry delivery."
              : "Payment and tickets confirmed.",
          );
        } else {
          setActionMsg("Order marked as failed.");
        }
        router.refresh();
      } else {
        setActionMsg("Ticket email resent successfully.");
      }
    } catch (err: unknown) {
      setActionErr(err instanceof Error ? err.message : "Action failed");
    } finally {
      setActionLoading(null);
    }
  };

  const exportCsv = () => {
    const header = [
      "id",
      "name",
      "email",
      "phone",
      "job_title",
      "company",
      "tickets",
      "amount_egp",
      "status",
      "promo",
      "referral",
      "created_at",
    ];
    const lines = [header.join(",")];
    for (const o of filtered) {
      lines.push(
        [
          csv(o.id),
          csv(o.name),
          csv(o.email),
          csv(o.phone),
          csv(o.jobTitle || ""),
          csv(o.company || ""),
          o.tickets,
          o.amount,
          csv(o.status),
          csv(o.promo),
          csv(o.referral || ""),
          csv(o.createdAt),
        ].join(","),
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
      <div className="flex gap-2 flex-wrap items-center">
        {(["instapay_pending", "overdue", "unissued"] as const).map((v, i) => (
          <button
            key={v}
            aria-pressed={status === v}
            className={
              "text-sm py-2 px-3 rounded-xl font-semibold " +
              (status === v
                ? "bg-teal-800 text-white"
                : "bg-white border text-slate-700")
            }
            onClick={() => setStatus(v)}
          >
            {["InstaPay queue", "Over 2 hours", "Paid without tickets"][i]}
          </button>
        ))}
        <button
          className="text-sm underline p-2"
          onClick={() => {
            setQ("");
            setStatus("all");
            setFrom("");
            setTo("");
          }}
        >
          Clear filters
        </button>
        <button
          className="sm:ms-auto text-sm font-bold text-teal-800 p-2"
          disabled={refreshing || !!selectedOrder}
          onClick={() => transition(() => router.refresh())}
        >
          {refreshing ? "Refreshing…" : "Refresh orders"}
        </button>
      </div>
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
              placeholder="CV- reference, name, phone, email, transfer, transaction ID…"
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
            onChange={(e) => setStatus(e.target.value as View)}
            className="px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-sm text-gray-900"
          >
            <option value="all">All</option>
            <option value="paymob">Paymob · All</option>
            <option value="paymob_late">
              Paymob · Late payments to review
            </option>
            <option value="paymob_pending">
              Paymob · Awaiting confirmation
            </option>
            <option value="instapay_pending">
              Pending InstaPay ({pendingInstapayCount})
            </option>
            <option value="overdue">InstaPay over 2h</option>
            <option value="unissued">Paid without tickets</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-1">
            From
          </label>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-1">
            To
          </label>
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
        Showing {filtered.length} of {rows.length} orders · Cairo dates{" "}
        {["pending", "instapay_pending", "overdue"].includes(status)
          ? "· Oldest first"
          : ""}
      </p>

      {!filtered.length ? (
        <div className="text-center py-16 text-gray-500 text-sm bg-white rounded-xl border border-gray-200">
          No matching orders.
        </div>
      ) : (
        <>
          <div className="grid gap-3 lg:hidden">
            {filtered.map((o) => (
              <button
                key={o.id}
                className="cv-panel text-start space-y-2"
                onClick={() => openDetail(o)}
              >
                <div className="flex items-center justify-between text-xs gap-2">
                  <b className="font-mono text-teal-800">{reference(o.id)}</b>
                  <span>
                    {o.status} · {o.paymentMethod}
                  </span>
                </div>
                <div className="font-bold">{o.name}</div>
                <div className="flex justify-between text-sm">
                  <span>
                    {o.tickets} × pass · {o.amount} EGP
                  </span>
                  <b className="text-teal-800">Manage →</b>
                </div>
                {age(o)}
                {o.unissued && (
                  <span className="text-rose-800">No tickets issued</span>
                )}
              </button>
            ))}
          </div>
          <div className="hidden lg:block bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-sm min-w-[960px]">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Name
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Email
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Phone
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Tickets
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Amount
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Status
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Promo
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Referral
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">
                    Date
                  </th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr
                    key={o.id}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50/80"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{o.name}</div>
                      <div className="font-mono text-xs text-teal-700">
                        {reference(o.id)}
                      </div>
                      {age(o)}
                      {(o.jobTitle || o.company) && (
                        <div className="text-xs text-gray-400">
                          {[o.jobTitle, o.company].filter(Boolean).join(" · ")}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{o.email}</td>
                    <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                      {o.phone || "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-900">{o.tickets}</td>
                    <td className="px-4 py-3 text-gray-900">
                      {o.amount === 0 ? (
                        <span className="text-emerald-700 font-medium">
                          Free
                        </span>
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
                        {o.paymentMethod === "instapay" && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 inline-flex items-center gap-0.5">
                            <Smartphone className="w-2.5 h-2.5" />
                            InstaPay
                          </span>
                        )}
                        {o.status === "paid" && o.promo && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-100">
                            + promo
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">
                      {o.promo || "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-indigo-700">
                      {o.referral || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                      {o.createdAt
                        ? new Date(o.createdAt).toLocaleString("en-EG", {
                            timeZone: "Africa/Cairo",
                          })
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(o)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-[#0f2744] hover:bg-gray-50"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Order details
                </h2>
                <p className="text-xs font-mono text-gray-400">
                  {reference(selectedOrder.id)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close details"
                className="p-1 text-gray-400 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-sm">
              <div className="grid grid-cols-2 gap-3 bg-gray-50 rounded-xl p-4 border border-gray-100">
                <div>
                  <div className="text-xs text-gray-400">Name</div>
                  <div className="font-semibold text-gray-900">
                    {selectedOrder.name}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Status</div>
                  <div className="font-semibold uppercase text-[#0f2744]">
                    {selectedOrder.status}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Email</div>
                  <div className="text-gray-700 break-all">
                    {selectedOrder.email}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Phone</div>
                  <div className="text-gray-700">{selectedOrder.phone}</div>
                </div>
                {(selectedOrder.jobTitle || selectedOrder.company) && (
                  <div className="col-span-2">
                    <div className="text-xs text-gray-400">Role / Company</div>
                    <div className="text-gray-700">
                      {[selectedOrder.jobTitle, selectedOrder.company]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                )}
                <div>
                  <div className="text-xs text-gray-400">Amount</div>
                  <div className="font-semibold text-gray-900">
                    {selectedOrder.amount === 0
                      ? "Free"
                      : `${selectedOrder.amount} EGP`}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Promo</div>
                  <div className="font-mono text-gray-700">
                    {selectedOrder.promo || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Referral</div>
                  <div className="font-mono text-indigo-700">
                    {selectedOrder.referral || "—"}
                  </div>
                </div>
              </div>

              {selectedOrder.paymentMethod === "paymob" && (
                <div className="rounded-xl bg-teal-50 p-4 text-sm text-teal-950 break-words">
                  <strong>Paymob</strong>
                  <p>Order ID · {selectedOrder.paymobOrderId || "—"}</p>
                  <p>Transaction ID · {selectedOrder.transactionId || "—"}</p>
                  {selectedOrder.status === "failed" &&
                    selectedOrder.transactionId && (
                      <p className="text-red-800 font-bold">
                        Late payment received. Check capacity and settle with
                        the customer before issuing a ticket.
                      </p>
                    )}
                  {selectedOrder.status === "pending" && (
                    <p className="mt-2">
                      Awaiting Paymob confirmation. Check the order in Paymob
                      before asking the customer to retry.
                    </p>
                  )}
                </div>
              )}
              {selectedOrder.paymentMethod === "instapay" && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-900">
                      <Smartphone className="w-3.5 h-3.5 text-indigo-600" />
                      InstaPay Transfer Verification
                    </div>
                    {selectedOrder.hasReceipt && (
                      <a
                        href={`/api/admin/orders/receipt?orderId=${encodeURIComponent(
                          selectedOrder.id,
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 underline"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        Open full image
                      </a>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-white rounded-lg p-3 border border-indigo-100">
                    <div>
                      <span className="text-gray-400 block">
                        Expected Amount
                      </span>
                      <span className="font-bold text-[#0f2744] text-sm">
                        {selectedOrder.amount} EGP ({selectedOrder.tickets}{" "}
                        ticket
                        {selectedOrder.tickets === 1 ? "" : "s"})
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">
                        Sender handle / phone
                      </span>
                      <span className="font-mono font-semibold text-gray-900">
                        {selectedOrder.instapaySender || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">Reference No.</span>
                      <span className="font-mono font-semibold text-gray-900">
                        {selectedOrder.instapayReference || "—"}
                      </span>
                    </div>
                  </div>

                  {fraudSignals &&
                    (fraudSignals.duplicateHashCount > 0 ||
                      fraudSignals.duplicateRefCount > 0 ||
                      fraudSignals.sameSenderOtherOrders > 0) && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs space-y-1">
                        <div className="font-bold">
                          Security / Duplicate Check Alert:
                        </div>
                        {fraudSignals.duplicateHashCount > 0 && (
                          <div>
                            • This exact screenshot image appears in{" "}
                            {fraudSignals.duplicateHashCount} other order(s)!
                          </div>
                        )}
                        {fraudSignals.duplicateRefCount > 0 && (
                          <div>
                            • This transaction reference appears in{" "}
                            {fraudSignals.duplicateRefCount} other order(s)!
                          </div>
                        )}
                        {fraudSignals.sameSenderOtherOrders > 0 && (
                          <div>
                            • Same sender handle/phone has{" "}
                            {fraudSignals.sameSenderOtherOrders} other order(s)
                            — verify a separate transfer arrived.
                          </div>
                        )}
                      </div>
                    )}

                  {selectedOrder.hasReceipt ? (
                    <a
                      href={`/api/admin/orders/receipt?orderId=${encodeURIComponent(
                        selectedOrder.id,
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-xl overflow-hidden border border-indigo-200 bg-white"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/admin/orders/receipt?orderId=${encodeURIComponent(
                          selectedOrder.id,
                        )}`}
                        alt="InstaPay transfer receipt"
                        className="w-full max-h-72 object-contain bg-gray-900/5"
                      />
                    </a>
                  ) : (
                    <p className="text-xs text-amber-700">
                      No screenshot attached to this order.
                    </p>
                  )}
                </div>
              )}

              {selectedOrder.paymentMethod === "instapay" && (
                <div className="cv-hint">
                  <b>
                    Expected {selectedOrder.amount} EGP · Submitted{" "}
                    {proof.receipt_amount ?? "Unknown"}
                  </b>
                  {proof.receipt_amount != null &&
                    Number(proof.receipt_amount) !== selectedOrder.amount && (
                      <p className="text-red-800 font-bold">Amount mismatch</p>
                    )}
                  <p>
                    Check the receiving account. Open the screenshot to zoom.
                  </p>
                  {proof.review_note && <p>{proof.review_note}</p>}
                  {selectedOrder.status === "pending" &&
                    (proof.replacement_requested ? (
                      <strong>Waiting for replacement</strong>
                    ) : (
                      <button
                        className="underline"
                        disabled={!!actionLoading || modalLoading}
                        onClick={() =>
                          runAction(selectedOrder.id, "request_replacement")
                        }
                      >
                        Request new receipt
                      </button>
                    ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {selectedOrder.status === "paid" && (
                  <button
                    type="button"
                    disabled={Boolean(actionLoading)}
                    onClick={() => runAction(selectedOrder.id, "resend_email")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f2744] text-white text-xs font-semibold hover:bg-[#1a3a5c] disabled:opacity-50"
                  >
                    {actionLoading === "resend_email" ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Mail className="w-3.5 h-3.5" />
                    )}
                    Resend ticket email
                  </button>
                )}
                {((selectedOrder.status === "pending" &&
                  !proof.replacement_requested &&
                  selectedOrder.paymentMethod === "instapay") ||
                  (selectedOrder.status === "paid" && !orderTickets.length)) &&
                  !modalLoading && (
                    <button
                      type="button"
                      disabled={Boolean(actionLoading)}
                      onClick={() => runAction(selectedOrder.id, "mark_paid")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {actionLoading === "mark_paid" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      Confirm paid & issue tickets
                    </button>
                  )}
                {selectedOrder.status === "pending" &&
                  selectedOrder.paymentMethod === "instapay" &&
                  !proof.replacement_requested && (
                    <button
                      type="button"
                      disabled={Boolean(actionLoading)}
                      onClick={() => runAction(selectedOrder.id, "mark_failed")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
                    >
                      {actionLoading === "mark_failed" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      Mark failed
                    </button>
                  )}
              </div>

              {actionMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                  {actionMsg}
                </div>
              )}
              {actionErr && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                  {actionErr}
                </div>
              )}

              {/* Tickets list */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                  Tickets ({orderTickets.length})
                </h3>
                {modalLoading ? (
                  <div className="py-6 flex justify-center">
                    <Loader2 className="w-5 h-5 animate-spin text-[#0f2744]" />
                  </div>
                ) : orderTickets.length === 0 ? (
                  <p className="text-xs text-gray-500">
                    No tickets issued for this order.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {orderTickets.map((t, idx) => (
                      <Link
                        key={t.id}
                        href={`/ticket/${t.id}`}
                        target="_blank"
                        className="flex items-center justify-between p-3 rounded-xl border border-gray-200 hover:border-[#0f2744]/30"
                      >
                        <div className="flex items-center gap-2.5">
                          <TicketIcon className="w-4 h-4 text-[#0f2744]" />
                          <div>
                            <div className="font-semibold text-xs text-gray-900">
                              Ticket {idx + 1} · {t.id.slice(0, 8)}
                            </div>
                            <div className="text-[11px] text-gray-500">
                              {t.is_used
                                ? `Checked in (${t.used_at ? new Date(t.used_at).toLocaleString() : ""})`
                                : "Unused · Valid"}
                            </div>
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function csv(v: string) {
  let s = String(v ?? "");
  // Prevent CSV formula injection in Excel / Google Sheets
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}
