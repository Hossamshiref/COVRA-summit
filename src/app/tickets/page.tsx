"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Ticket } from "lucide-react";

const TICKET_PRICE = 650;
const MAX_QUANTITY = 10;

export default function TicketsPage() {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [ready, setReady] = useState(false);

  const totalAmount = quantity * TICKET_PRICE;

  // لازم يكون سجّل بياناته الأول
  useEffect(() => {
    const attendee = sessionStorage.getItem("covra_attendee_info");
    if (!attendee) {
      router.replace("/register");
      return;
    }
    setReady(true);
  }, [router]);

  const decrease = () => {
    setQuantity((q) => Math.max(1, q - 1));
  };

  const increase = () => {
    setQuantity((q) => Math.min(MAX_QUANTITY, q + 1));
  };

  const handleContinue = () => {
    sessionStorage.setItem(
      "covra_tickets",
      JSON.stringify({
        quantity,
        unitPrice: TICKET_PRICE,
        totalAmount,
        ticketType: "summit",
      })
    );
    router.push("/checkout");
  };

  if (!ready) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500 text-sm">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-lg mx-auto px-4 py-10">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/register"
            className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-[#0f2744] mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to registration
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Choose your tickets
          </h1>
          <p className="text-gray-600 mt-2 text-sm">
            One pass type for everyone. Full access to COVRA Summit.
          </p>
        </div>

        {/* Ticket card */}
        <div className="bg-white rounded-2xl border-2 border-[#0f2744] shadow-sm overflow-hidden">
          <div className="bg-[#0f2744] text-white px-6 py-4 flex items-center gap-3">
            <Ticket className="w-5 h-5 text-teal-300" />
            <div>
              <div className="font-semibold">Summit Pass</div>
              <div className="text-xs text-blue-200">Full event access</div>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {/* Price */}
            <div className="text-center mb-8">
              <div className="flex items-baseline justify-center gap-1">
                <span className="text-5xl font-bold text-[#0f2744]">650</span>
                <span className="text-gray-500 text-lg">EGP</span>
              </div>
              <p className="text-sm text-gray-500 mt-2">per ticket</p>
            </div>

            {/* Includes */}
            <ul className="space-y-2.5 mb-8">
              {[
                "All Keynote Sessions",
                "Both Technical Tracks",
                "Networking & Coffee Breaks",
                "Official Event Badge",
                "Digital Ticket with QR Code",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-sm text-gray-700">
                  <CheckCircle2 className="w-4 h-4 text-teal-500 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>

            {/* Quantity */}
            <div className="border-t border-gray-100 pt-6">
              <label className="block text-sm font-medium text-gray-700 mb-3 text-center">
                Number of tickets
              </label>
              <div className="flex items-center justify-center gap-5">
                <button
                  type="button"
                  onClick={decrease}
                  disabled={quantity <= 1}
                  className="w-11 h-11 rounded-xl border-2 border-gray-300 text-gray-900 text-xl font-bold hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  −
                </button>
                <span className="text-3xl font-bold text-gray-900 w-12 text-center tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={increase}
                  disabled={quantity >= MAX_QUANTITY}
                  className="w-11 h-11 rounded-xl border-2 border-gray-300 text-gray-900 text-xl font-bold hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  +
                </button>
              </div>
              <p className="text-xs text-gray-400 text-center mt-2">
                Max {MAX_QUANTITY} tickets per order
              </p>
            </div>

            {/* Total */}
            <div className="mt-8 p-4 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-between">
              <span className="text-sm text-gray-600">
                {quantity} × 650 EGP
              </span>
              <span className="text-xl font-bold text-[#0f2744]">
                {totalAmount} EGP
              </span>
            </div>

            {/* CTA */}
            <button
              type="button"
              onClick={handleContinue}
              className="mt-6 w-full py-3.5 rounded-xl bg-[#0f2744] hover:bg-[#1a3a5c] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              Continue to Checkout
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          You can pay securely on the next step via Paymob.
        </p>
      </div>
    </div>
  );
}