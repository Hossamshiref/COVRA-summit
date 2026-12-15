"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Ticket, Loader2 } from "lucide-react";

const TICKET_PRICE = 650;
const MAX_QUANTITY = 10;

export default function TicketsPage() {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [ready, setReady] = useState(false);

  const totalAmount = quantity * TICKET_PRICE;

  useEffect(() => {
    const attendee = sessionStorage.getItem("covra_attendee_info");
    if (!attendee) {
      router.replace("/register");
      return;
    }
    setReady(true);
  }, [router]);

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
        <Loader2 className="w-6 h-6 animate-spin text-[#0f2744]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-lg mx-auto px-4 py-12 sm:py-16">
        {/* Steps */}
        <div className="flex items-center justify-center gap-2 mb-10 text-xs font-semibold">
          <span className="flex items-center gap-1.5 text-teal-600">
            <span className="w-6 h-6 rounded-full bg-teal-500 text-white flex items-center justify-center text-[11px]">
              ✓
            </span>
            Details
          </span>
          <span className="w-8 h-px bg-gray-300" />
          <span className="flex items-center gap-1.5 text-[#0f2744]">
            <span className="w-6 h-6 rounded-full bg-[#0f2744] text-white flex items-center justify-center text-[11px]">
              2
            </span>
            Tickets
          </span>
          <span className="w-8 h-px bg-gray-300" />
          <span className="flex items-center gap-1.5 text-gray-400">
            <span className="w-6 h-6 rounded-full bg-gray-200 text-gray-500 flex items-center justify-center text-[11px]">
              3
            </span>
            Pay
          </span>
        </div>

        <Link
          href="/register"
          className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-[#0f2744] mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </Link>

        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
          Choose your tickets
        </h1>
        <p className="text-gray-600 text-sm mb-8">
          One Summit Pass — full access to the day&apos;s program.
        </p>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-300">
          <div className="bg-[#0f2744] text-white px-6 py-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <Ticket className="w-5 h-5 text-teal-300" />
            </div>
            <div>
              <div className="font-semibold">Summit Pass</div>
              <div className="text-xs text-blue-200">Full event access · 30 Jan 2027</div>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div className="text-center mb-8">
              <div className="flex items-baseline justify-center gap-1">
                <span className="text-5xl font-bold text-[#0f2744]">650</span>
                <span className="text-gray-500 text-lg">EGP</span>
              </div>
              <p className="text-sm text-gray-500 mt-2">per ticket</p>
            </div>

            <ul className="space-y-2.5 mb-8">
              {[
                "All keynote & stage sessions",
                "Technology, business & entrepreneurship tracks",
                "Networking & breaks",
                "Official badge",
                "Digital ticket with QR code",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-sm text-gray-700">
                  <CheckCircle2 className="w-4 h-4 text-teal-500 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>

            <div className="border-t border-gray-100 pt-6">
              <label className="block text-sm font-medium text-gray-700 mb-3 text-center">
                Number of tickets
              </label>
              <div className="flex items-center justify-center gap-5">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="w-11 h-11 rounded-xl border-2 border-gray-200 text-gray-900 text-xl font-bold hover:bg-gray-50 disabled:opacity-40 transition-all active:scale-95"
                >
                  −
                </button>
                <span className="text-3xl font-bold text-gray-900 w-12 text-center tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(MAX_QUANTITY, q + 1))}
                  disabled={quantity >= MAX_QUANTITY}
                  className="w-11 h-11 rounded-xl border-2 border-gray-200 text-gray-900 text-xl font-bold hover:bg-gray-50 disabled:opacity-40 transition-all active:scale-95"
                >
                  +
                </button>
              </div>
            </div>

            <div className="mt-8 p-4 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-between">
              <span className="text-sm text-gray-600">
                {quantity} × 650 EGP
              </span>
              <span className="text-xl font-bold text-[#0f2744]">{totalAmount} EGP</span>
            </div>

            <button
              type="button"
              onClick={handleContinue}
              className="mt-6 w-full py-3.5 rounded-xl bg-[#0f2744] hover:bg-[#1a3a5c] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99]"
            >
              Continue to checkout
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
