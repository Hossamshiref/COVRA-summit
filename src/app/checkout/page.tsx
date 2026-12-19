"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, CreditCard, Tag, Check } from "lucide-react";

const TICKET_PRICE = 650;

interface AttendeeInfo {
  fullName: string;
  email: string;
  phone: string;
  jobTitle?: string;
  company?: string;
}

interface TicketsInfo {
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  ticketType: string;
}

interface AppliedPromo {
  code: string;
  discountAmount: number;
  finalAmount: number;
  freeCheckout: boolean;
}

export default function CheckoutPage() {
  const router = useRouter();
  const [attendee, setAttendee] = useState<AttendeeInfo | null>(null);
  const [tickets, setTickets] = useState<TicketsInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  const [promoInput, setPromoInput] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);

  useEffect(() => {
    const attendeeRaw = sessionStorage.getItem("covra_attendee_info");
    const ticketsRaw = sessionStorage.getItem("covra_tickets");

    if (!attendeeRaw) {
      router.replace("/register");
      return;
    }
    if (!ticketsRaw) {
      router.replace("/tickets");
      return;
    }

    try {
      setAttendee(JSON.parse(attendeeRaw));
      setTickets(JSON.parse(ticketsRaw));
      setReady(true);
    } catch {
      router.replace("/register");
    }
  }, [router]);

  const quantity = tickets?.quantity || 1;
  const subtotal = tickets?.totalAmount || quantity * TICKET_PRICE;
  const discountAmount = appliedPromo?.discountAmount || 0;
  const totalAmount = appliedPromo ? appliedPromo.finalAmount : subtotal;
  const isFree = totalAmount === 0;

  const applyPromo = async () => {
    setPromoError("");
    setPromoLoading(true);
    try {
      const res = await fetch("/api/promo/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoInput, subtotal, quantity }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid code");

      setAppliedPromo({
        code: data.code,
        discountAmount: data.discountAmount,
        finalAmount: data.finalAmount,
        freeCheckout: data.freeCheckout,
      });
    } catch (err: unknown) {
      setAppliedPromo(null);
      setPromoError(err instanceof Error ? err.message : "Could not apply code");
    } finally {
      setPromoLoading(false);
    }
  };

  const removePromo = () => {
    setAppliedPromo(null);
    setPromoInput("");
    setPromoError("");
  };

  const handlePay = async () => {
    if (!attendee || !tickets) return;

    if (promoInput.trim() && !appliedPromo) {
      setError("Click Apply to activate your promo code first, or clear the code box.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      let referralCode: string | null = null;
      try {
        referralCode = sessionStorage.getItem("covra_referral_code");
      } catch {
        referralCode = null;
      }

      const res = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: attendee.fullName,
          email: attendee.email,
          phone: attendee.phone,
          jobTitle: attendee.jobTitle || "",
          company: attendee.company || "",
          quantity: tickets.quantity,
          promoCode: appliedPromo?.code || null,
          referralCode: referralCode || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create order");

      if (data.freeCheckout || data.totalAmount === 0) {
        window.location.href = data.successUrl || `/order/${data.orderId}`;
        return;
      }

      if (data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }

      throw new Error(
        "Could not start payment. Please try again or contact covra.team@gmail.com"
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.";
      setError(
        message.includes("fetch") || message.includes("Network")
          ? "Network error — check your connection and try again. If it continues, use Find my tickets later or email covra.team@gmail.com"
          : message
      );
      setLoading(false);
    }
  };

  if (!ready) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0f2744]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-lg mx-auto px-4 py-10 sm:py-12">
        {/* Steps */}
        <div className="flex items-center justify-center gap-2 mb-8 text-xs font-semibold">
          <span className="flex items-center gap-1.5 text-teal-600">
            <span className="w-6 h-6 rounded-full bg-teal-500 text-white flex items-center justify-center text-[11px]">
              ✓
            </span>
            Details
          </span>
          <span className="w-8 h-px bg-gray-300" />
          <span className="flex items-center gap-1.5 text-teal-600">
            <span className="w-6 h-6 rounded-full bg-teal-500 text-white flex items-center justify-center text-[11px]">
              ✓
            </span>
            Tickets
          </span>
          <span className="w-8 h-px bg-gray-300" />
          <span className="flex items-center gap-1.5 text-[#0f2744]">
            <span className="w-6 h-6 rounded-full bg-[#0f2744] text-white flex items-center justify-center text-[11px]">
              3
            </span>
            Pay
          </span>
        </div>

        <Link
          href="/tickets"
          className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-[#0f2744] mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to tickets
        </Link>

        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
          Checkout
        </h1>
        <p className="text-sm text-gray-600 mb-8">
          Review your order and complete payment.
        </p>

        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-4">
          <h2 className="text-sm font-semibold text-gray-900 mb-3">Attendee</h2>
          <div className="space-y-1.5 text-sm text-gray-700">
            <p>
              <span className="text-gray-500">Name:</span> {attendee?.fullName}
            </p>
            <p>
              <span className="text-gray-500">Email:</span> {attendee?.email}
            </p>
            <p>
              <span className="text-gray-500">Phone:</span> {attendee?.phone}
            </p>
          </div>
        </div>

        {/* Promo */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-4">
          <h2 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <Tag className="w-4 h-4 text-teal-600" />
            Promo code
          </h2>

          {appliedPromo ? (
            <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-sm text-emerald-800">
                <span className="font-semibold font-mono">{appliedPromo.code}</span>
                <span className="ml-2">−{appliedPromo.discountAmount} EGP</span>
              </div>
              <button
                type="button"
                onClick={removePromo}
                className="text-xs font-medium text-emerald-800 underline"
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                value={promoInput}
                onChange={(e) => {
                  setPromoInput(e.target.value.toUpperCase());
                  if (error) setError("");
                }}
                placeholder="ENTER CODE"
                className="flex-1 px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-gray-900 text-sm font-mono focus:outline-none focus:border-[#0f2744]"
              />
              <button
                type="button"
                onClick={applyPromo}
                disabled={promoLoading || !promoInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#0f2744] hover:bg-[#1a3a5c] text-white text-sm font-semibold disabled:opacity-50 flex items-center gap-1"
              >
                {promoLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                Apply
              </button>
            </div>
          )}
          {promoError && <p className="text-sm text-red-600 mt-2">{promoError}</p>}
        </div>

        {/* Summary */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-3">
            Order summary
          </h2>
          <div className="flex items-center justify-between text-sm text-gray-700 mb-2">
            <span>Summit Pass × {quantity}</span>
            <span>{subtotal} EGP</span>
          </div>
          {discountAmount > 0 && (
            <div className="flex items-center justify-between text-sm text-emerald-700 mb-2">
              <span>Discount</span>
              <span>−{discountAmount} EGP</span>
            </div>
          )}
          <div className="border-t border-gray-100 pt-3 flex items-center justify-between">
            <span className="font-semibold text-gray-900">Total</span>
            <span className="text-xl font-bold text-[#0f2744]">
              {totalAmount} EGP
            </span>
          </div>
          {isFree && (
            <p className="text-xs text-emerald-700 mt-2">
              100% discount applied — no payment required.
            </p>
          )}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handlePay}
          disabled={loading}
          className="w-full py-3.5 rounded-xl bg-[#0f2744] hover:bg-[#1a3a5c] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing...
            </>
          ) : isFree ? (
            "Confirm free ticket"
          ) : (
            <>
              <CreditCard className="w-4 h-4" />
              Pay {totalAmount} EGP
            </>
          )}
        </button>

        <p className="text-center text-xs text-gray-400 mt-4">
          {isFree
            ? "No payment gateway needed for free orders"
            : "Secure payment powered by Paymob"}
        </p>
      </div>
    </div>
  );
}
