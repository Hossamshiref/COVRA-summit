"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, CreditCard } from "lucide-react";

const TICKET_PRICE = 625;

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

export default function CheckoutPage() {
  const router = useRouter();
  const [attendee, setAttendee] = useState<AttendeeInfo | null>(null);
  const [tickets, setTickets] = useState<TicketsInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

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
  const totalAmount = tickets?.totalAmount || quantity * TICKET_PRICE;

  const handlePay = async () => {
    if (!attendee || !tickets) return;

    setLoading(true);
    setError("");

    try {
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
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to create order");
      }

      // لو Paymob رجّع لينك دفع
      if (data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }

      // لو Mock mode
      if (data.mockRedirect || data.orderId) {
        window.location.href =
          data.paymentUrl ||
          data.mockRedirect ||
          `/checkout/mock-paymob?orderId=${data.orderId}`;
        return;
      }

      throw new Error("No payment URL returned");
    } catch (err: any) {
      setError(err.message || "Something went wrong. Please try again.");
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
      <div className="max-w-lg mx-auto px-4 py-10">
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

        {/* Attendee */}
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
            {attendee?.company && (
              <p>
                <span className="text-gray-500">Company:</span> {attendee.company}
              </p>
            )}
          </div>
        </div>

        {/* Order summary */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-3">Order summary</h2>
          <div className="flex items-center justify-between text-sm text-gray-700 mb-2">
            <span>
              Summit Pass × {quantity}
            </span>
            <span>{quantity * TICKET_PRICE} EGP</span>
          </div>
          <div className="border-t border-gray-100 pt-3 flex items-center justify-between">
            <span className="font-semibold text-gray-900">Total</span>
            <span className="text-xl font-bold text-[#0f2744]">{totalAmount} EGP</span>
          </div>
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
          ) : (
            <>
              <CreditCard className="w-4 h-4" />
              Pay {totalAmount} EGP
            </>
          )}
        </button>

        <p className="text-center text-xs text-gray-400 mt-4">
          Secure payment powered by Paymob
        </p>
      </div>
    </div>
  );
}