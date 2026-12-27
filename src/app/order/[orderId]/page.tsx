"use client";

import { useEffect, useState, Suspense, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Help, Calendar, useText } from "@/components/AppShell";
import { reference, venue } from "@/lib/event";
import Receipt from "@/components/Receipt";
import { saveDraft } from "@/lib/draft";
interface TicketRow {
  id: string;
  guest_name?: string;
  ticket_type?: string;
  is_used?: boolean;
  revoked?: boolean;
}

interface OrderSnapshot {
  order: {
    id: string;
    payment_status: "pending" | "paid" | "failed";
    payment_method: string | null;
    user_name: string;
    ticket_count: number;
    review_note?: string;
    replacement_requested?: boolean;
    created_at: string;
    total_amount: number;
  };
  tickets: TicketRow[];
}

function ticketsReady({ order, tickets }: OrderSnapshot) {
  return (
    order.payment_status === "paid" &&
    tickets.length >= (order.ticket_count || 1)
  );
}

function Resume({ id }: { id: string }) {
  const t = useText(),
    [busy, setBusy] = useState(false),
    [seconds, count] = useState(0),
    [failed, fail] = useState(false);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => count(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  async function resume() {
    setBusy(true);
    fail(false);
    try {
      const r = await fetch("/api/orders/" + id + "/resume", {
        method: "POST",
        signal: AbortSignal.timeout(12000),
      });
      if (r.status === 429) {
        count(Number(r.headers.get("Retry-After")) || 300);
        return;
      }
      if (!r.ok) throw Error();
      location.assign((await r.json()).url);
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="rounded-2xl border border-slate-200 p-4 grid gap-3 text-sm"
      aria-live="polite"
    >
      <p>
        {t(
          "Connection lost? Only retry if you weren’t charged. If money was deducted, wait for confirmation and contact support.",
          "الاتصال قطع؟ ارجع للدفع بس لو ما اتخصمش منك. لو اتخصم، استنى التأكيد وتواصل مع الدعم.",
        )}
      </p>
      <button
        className="rounded-xl bg-slate-900 text-white font-bold min-h-12 disabled:opacity-60"
        disabled={busy || seconds > 0}
        onClick={resume}
      >
        {seconds
          ? t("Retry in ", "حاول بعد ") +
            Math.floor(seconds / 60) +
            ":" +
            String(seconds % 60).padStart(2, "0")
          : busy
            ? "…"
            : t("Return to Paymob", "ارجع للدفع على Paymob")}
      </button>
      {failed && (
        <p>
          {t(
            "Unable to reopen. Refresh the order status or contact support.",
            "تعذر فتح الدفع. حدّث حالة الطلب أو تواصل مع الدعم.",
          )}
        </p>
      )}
    </div>
  );
}
function OrderContent({ orderId }: { orderId: string }) {
  const [snapshot, setSnapshot] = useState<OrderSnapshot | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [checkedPending, setCheckedPending] = useState(false);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const refresh = useRef<() => void>(() => {});

  useEffect(() => {
    let timer: number | undefined;
    let active: AbortController | undefined;
    let finished = false;

    async function loadOrder(manual = false) {
      if (finished || document.hidden || (active && !manual)) return;
      window.clearTimeout(timer);
      active?.abort();
      const request = new AbortController();
      active = request;
      const timeout = window.setTimeout(() => request.abort(), 12000);
      setRefreshing(manual);
      let delay = 10000;
      try {
        const response = await fetch(
          `/api/orders/${encodeURIComponent(orderId)}/tickets`,
          {
            cache: "no-store",
            signal: request.signal,
          },
        );
        if (active !== request) return;
        if (
          response.status === 403 ||
          response.status === 404 ||
          response.status === 400
        ) {
          finished = true;
          setSnapshot(null);
          setNotFound(true);

          return;
        }
        if (!response.ok) throw new Error();
        const data: OrderSnapshot = await response.json();
        if (active !== request) return;
        if (data.order.id !== orderId || !Array.isArray(data.tickets))
          throw new Error();

        const status = data.order.payment_status;
        finished = status === "failed" || ticketsReady(data);
        if (status === "paid") delay = 3000;
        setSnapshot(data);
        setError("");
        setCheckedPending(manual && status === "pending");

        if (ticketsReady(data) || data.order.payment_method === "instapay") {
          try {
            sessionStorage.removeItem("covra_attendee_info");
            sessionStorage.removeItem("covra_tickets");
          } catch {
            // Storage may be unavailable in private browsing.
          }
        }
      } catch {
        if (active === request) {
          setCheckedPending(false);
          setError("Could not refresh your order. We’ll retry automatically.");
        }
      } finally {
        window.clearTimeout(timeout);
        if (active === request) {
          active = undefined;
          setRefreshing(false);
          if (!finished && !document.hidden)
            timer = window.setTimeout(loadOrder, delay);
        }
      }
    }

    function resume() {
      if (!document.hidden) void loadOrder();
    }
    refresh.current = () => void loadOrder(true);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("online", resume);
    resume();
    return () => {
      window.clearTimeout(timer);
      active?.abort();
      active = undefined;
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
    };
  }, [orderId]);

  const t = useText();
  const [file, attach] = useState<File | null>(null),
    [busy, wait] = useState(false),
    [msg, say] = useState("");
  async function replace(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return;
    const f = new FormData(e.currentTarget);
    f.set("receipt", file);
    if (!f.get("amount")) f.delete("amount");
    wait(true);
    say("");
    try {
      const res = await fetch("/api/orders/" + orderId + "/receipt", {
        method: "POST",
        body: f,
      });
      if (!res.ok) throw Error();
      saveDraft(orderId, null);
      refresh.current();
    } catch {
      say(
        t(
          "Check the receipt and reference and try again.",
          "راجع الصورة ورقم العملية وجرب تاني.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  const [copied, copyState] = useState<"ok" | "manual">();
  const loading = !snapshot && !error && !notFound;
  const status = snapshot?.order.payment_status;
  const name = snapshot?.order.user_name;
  const paymentMethod = snapshot?.order.payment_method;
  const ready = snapshot && ticketsReady(snapshot);
  const tickets = ready ? snapshot.tickets : [];
  const allRevoked = ready && tickets.every((ticket) => ticket.revoked);
  const preparing = status === "paid" && !ready;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0f2744]" />
      </div>
    );
  }

  const order = snapshot?.order;
  const failed = status === "failed";
  const code = reference(orderId);
  const when = order ? new Date(order.created_at) : null;
  const replaceRequested = order?.replacement_requested;
  return (
    <div className="cv-form" aria-live="polite">
      <div className="summit-hero rounded-2xl px-5 py-6 text-white flex items-center gap-4">
        <img alt="" src="/media/logo-mark-white.svg" className="w-12" />
        <div>
          <p className="font-extrabold text-xl" dir="ltr">
            COVRA Summit
          </p>
          <a
            className="block text-teal-200 text-sm mt-1 hover:underline"
            href={venue.map}
            target="_blank"
            rel="noreferrer"
          >
            {t(
              `30 January 2027 · ${venue.label}`,
              `٣٠ يناير ٢٠٢٧ · ${venue.labelAr}`,
            )}{" "}
            ↗
          </a>
        </div>
      </div>
      <div className="flex justify-between gap-2 text-sm text-teal-800">
        <div className="flex gap-2 items-center flex-wrap">
          <b dir="ltr" className="select-all font-mono">
            {code}
          </b>
          <button
            className="rounded-lg bg-teal-50 px-2 py-2 text-xs font-semibold"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(code);
                copyState("ok");
              } catch {
                copyState("manual");
              }
            }}
          >
            <span role="status">
              {copied === "ok"
                ? t("Copied", "تم النسخ")
                : copied === "manual"
                  ? t("Select the reference to copy", "حدد الرقم عشان تنسخه")
                  : t("Copy reference", "انسخ رقم الطلب")}
            </span>
          </button>
        </div>
        {order && (
          <b>
            {order.total_amount} {t("EGP", "جنيه")}
          </b>
        )}
      </div>
      {notFound ? (
        <>
          <h1 className="cv-title">
            {t("Check your booking link", "راجع رابط متابعة الحجز")}
          </h1>
          <p>
            {t(
              "Open the private link from your booking email or contact support with your reference.",
              "افتح الرابط الخاص من إيميل الحجز أو تواصل مع الدعم برقم الطلب.",
            )}
          </p>
        </>
      ) : (
        <>
          <h1 className="cv-title">
            {allRevoked
              ? t("Booking cancelled", "الحجز اتلغى")
              : ready
                ? t("Your tickets are ready", "تذاكرك جاهزة")
                : failed
                  ? t("Payment unconfirmed", "الدفع غير مؤكد")
                  : replaceRequested
                    ? t("New receipt needed", "محتاجين صورة إيصال جديدة")
                    : preparing
                      ? t("Preparing tickets", "بنجهز التذاكر")
                      : order
                        ? paymentMethod === "paymob"
                          ? t(
                              "Waiting for Paymob confirmation",
                              "في انتظار تأكيد Paymob",
                            )
                          : t("Under review", "طلبك تحت المراجعة")
                        : t("Reconnecting", "بنعيد الاتصال")}
          </h1>
          {order && !failed && !allRevoked && (
            <ol className="grid grid-cols-3 gap-2 text-center text-xs font-semibold">
              {[
                t("Submitted", "تم الاستلام"),
                paymentMethod === "paymob"
                  ? t("Payment", "الدفع")
                  : t("Review", "المراجعة"),
                t("Tickets", "التذاكر"),
              ].map((label, i) => (
                <li
                  key={label}
                  className={
                    "py-3 rounded-xl " +
                    (ready || i === 0
                      ? "bg-teal-100 text-teal-950"
                      : i === 1
                        ? "bg-amber-100 text-amber-900"
                        : "bg-slate-100")
                  }
                >
                  {ready || i === 0 ? "✓ " : ""}
                  {label}
                </li>
              ))}
            </ol>
          )}
          {when && (
            <p>
              {name} ·{" "}
              {when.toLocaleString(t("en-GB", "ar-EG"), {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Africa/Cairo",
              })}{" "}
              {t("Cairo", "القاهرة")}
            </p>
          )}
          {order?.review_note && (
            <p className="rounded-xl bg-amber-50 p-4" dir="auto">
              {order.review_note}
            </p>
          )}
          {failed && (
            <p>
              {t(
                "Contact support with the reference above before paying again.",
                "كلم الدعم برقم الطلب قبل أي تحويل جديد.",
              )}
            </p>
          )}
          {allRevoked ? (
            <p>
              {t(
                "These tickets are no longer valid for entry.",
                "التذاكر دي اتلغت ومش صالحة للدخول.",
              )}
            </p>
          ) : ready ? (
            <>
              <p className="rounded-xl bg-teal-50 p-4 text-sm leading-6 text-teal-950">
                {tickets.filter((ticket) => !ticket.revoked).length > 1
                  ? t(
                      "Each guest needs a different QR code. Save every ticket before you arrive and only share it with its guest.",
                      "كل ضيف ليه كود دخول مختلف. احفظ كل التذاكر قبل ما توصل وابعت لكل ضيف تذكرته بس.",
                    )
                  : t(
                      "Save the QR as a photo or PDF before you arrive. Keep it private and use the “I’m attending” card to share the news.",
                      "احفظ الكود كصورة أو PDF قبل ما توصل. خليه خاص واستخدم كارت «أنا حاضر» للمشاركة.",
                    )}
              </p>
              <p className="cv-hint">
                {t(
                  "You can open and save your tickets now, even if the confirmation email is delayed.",
                  "لو إيميل التأكيد اتأخر، تقدر تفتح التذاكر وتحفظها من هنا دلوقتي.",
                )}
              </p>
              {tickets.map((ticket, i) =>
                ticket.revoked ? (
                  <p className="cv-hint" key={ticket.id}>
                    {t("Cancelled ticket", "تذكرة ملغاة")} {i + 1} ·{" "}
                    {ticket.guest_name || name}
                  </p>
                ) : (
                  <Link
                    className="cv-btn"
                    key={ticket.id}
                    href={"/ticket/" + ticket.id}
                  >
                    {t("Open ticket", "افتح التذكرة")} {i + 1} ·{" "}
                    {ticket.guest_name || name}{" "}
                    {ticket.is_used ? t("(used)", "(مستخدمة)") : ""}
                  </Link>
                ),
              )}
              <Calendar />
            </>
          ) : (
            !failed &&
            order && (
              <>
                {paymentMethod === "paymob" &&
                  order.payment_status === "pending" && <Resume id={orderId} />}
                {paymentMethod === "instapay" && (
                  <div className="cv-hint cv-stack">
                    <p>✓ {t("Receipt received", "استلمنا الإيصال")}</p>
                    {when && !replaceRequested && (
                      <p>
                        {Date.now() > when.getTime() + 7200000
                          ? t(
                              "Review is taking longer than expected. Email us with your reference. Do not pay again.",
                              "المراجعة اتأخرت. ابعتلنا رقم الطلب بالإيميل من غير ما تدفع تاني.",
                            )
                          : t("Expected by ", "متوقع قبل ") +
                            new Date(when.getTime() + 7200000).toLocaleString(
                              t("en-GB", "ar-EG"),
                              {
                                timeZone: "Africa/Cairo",
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            ) +
                            t(" Cairo time", " بتوقيت القاهرة")}
                      </p>
                    )}
                    <p>
                      {t(
                        "2 · Team review within 1–2 hours",
                        "٢ · مراجعة الفريق خلال ساعة لساعتين",
                      )}
                    </p>
                    <p>
                      {t(
                        "3 · QR passes appear here and by email",
                        "٣ · التذاكر هتظهر هنا وهتوصلك بالإيميل",
                      )}
                    </p>
                    <strong>
                      {t("Please don’t transfer again.", "ما تحوّلش تاني.")}
                    </strong>
                    {when && Date.now() - when.getTime() > 7200000 && (
                      <p>
                        {t(
                          "Taking longer than expected. Please contact us.",
                          "المراجعة طولت عن المتوقع. كلمنا برقم الطلب.",
                        )}
                      </p>
                    )}
                  </div>
                )}
                {replaceRequested && (
                  <form className="cv-stack" onSubmit={replace}>
                    <Receipt
                      expected={order.total_amount}
                      draftKey={orderId}
                      onFile={attach}
                    />
                    <button disabled={busy || !file} className="cv-btn">
                      {t("Replace receipt", "تحديث الإيصال")}
                    </button>
                    {msg}
                  </form>
                )}
              </>
            )
          )}
          {error && (
            <p className="text-red-700">
              {t(error, "تعذر تحديث الطلب. هنحاول تلقائيًا.")}
            </p>
          )}
          {!failed && !ready && (
            <>
              <p>
                {t(
                  "Updates automatically. You can come back later.",
                  "الصفحة بتتحدّث تلقائيًا. تقدر ترجع لها بعدين.",
                )}
              </p>
              <button
                className="cv-alt"
                disabled={refreshing}
                onClick={() => refresh.current()}
              >
                {refreshing ? "…" : t("Refresh status", "حدّث الحالة")}
              </button>
              {checkedPending &&
                (paymentMethod === "paymob"
                  ? t(
                      "Checked just now. Still waiting for Paymob.",
                      "اتأكدنا دلوقتي. لسه مستنيين تأكيد Paymob.",
                    )
                  : t(
                      "Checked just now. Your order is still under review.",
                      "اتأكدنا دلوقتي. الطلب لسه تحت المراجعة.",
                    ))}
            </>
          )}
        </>
      )}
      <Help refCode={code} />
      <Link className="underline" href="/my-tickets">
        {t("Find my tickets", "استرجع تذاكري")}
      </Link>
    </div>
  );
}
export default function OrderPage() {
  const { orderId } = useParams<{ orderId: string }>();
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#0f2744]" />
        </div>
      }
    >
      <OrderContent key={orderId} orderId={orderId} />
    </Suspense>
  );
}
