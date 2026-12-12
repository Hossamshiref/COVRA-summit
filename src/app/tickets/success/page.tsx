"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Suspense } from "react";

function SuccessContent() {
  const params = useSearchParams();
  const orderId = params.get("orderId");

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center">
        <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-gray-900 mb-2">You're registered</h1>
        <p className="text-sm text-gray-600 mb-6">
          Your order was confirmed
          {orderId ? ` (${orderId.slice(0, 8)}…)` : ""}.
          Check your email for the ticket when email delivery is enabled.
        </p>
        <Link
          href="/"
          className="inline-flex justify-center w-full py-3 rounded-xl bg-[#0f2744] text-white text-sm font-semibold"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}

export default function TicketSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center text-gray-500 text-sm">
          Loading...
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}