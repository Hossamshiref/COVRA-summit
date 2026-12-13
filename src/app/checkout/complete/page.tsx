"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2, CheckCircle2, AlertTriangle } from "lucide-react";

/**
 * Return URL after Paymob (configure this in Paymob dashboard):
 * https://summit.covra.site/checkout/complete?order=<ORDER_UUID>
 *
 * Also works as: /checkout/complete?orderId=...
 */
function CompleteInner() {
  const router = useRouter();
  const params = useSearchParams();
  const orderId =
    params.get("order") ||
    params.get("orderId") ||
    params.get("merchant_order_id") ||
    "";

  const [status, setStatus] = useState<"loading" | "ok" | "pending" | "error">(
    "loading"
  );
  const [message, setMessage] = useState("Confirming your payment…");

  useEffect(() => {
    if (!orderId) {
      setStatus("error");
      setMessage("Missing order reference. Use Find my tickets with your email.");
      return;
    }

    let tries = 0;
    const maxTries = 8;

    const poll = async () => {
      tries += 1;
      try {
        const res = await fetch(`/api/orders/${orderId}/tickets`);
        const data = await res.json();
        if (res.ok && data.tickets && data.tickets.length > 0) {
          setStatus("ok");
          setMessage("Payment confirmed. Opening your tickets…");
          setTimeout(() => router.replace(`/order/${orderId}`), 800);
          return;
        }
        // Order may exist but webhook not finished yet
        if (res.ok) {
          setStatus("pending");
          setMessage("Payment received — preparing your tickets…");
          if (tries < maxTries) {
            setTimeout(poll, 1500);
          } else {
            // Still send user to order page; tickets may appear shortly
            router.replace(`/order/${orderId}`);
          }
          return;
        }
        if (tries < maxTries) {
          setTimeout(poll, 1500);
        } else {
          setStatus("error");
          setMessage(
            "We could not load tickets yet. Try Find my tickets with your registration email."
          );
        }
      } catch {
        if (tries < maxTries) setTimeout(poll, 1500);
        else {
          setStatus("error");
          setMessage("Network error while confirming payment.");
        }
      }
    };

    poll();
  }, [orderId, router]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-4">
        {status === "loading" || status === "pending" ? (
          <Loader2 className="w-10 h-10 animate-spin text-[#0f2744] mx-auto" />
        ) : status === "ok" ? (
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
        ) : (
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
        )}
        <h1 className="text-xl font-bold text-[#0f2744]">COVRA Summit</h1>
        <p className="text-sm text-gray-600">{message}</p>
        {status === "error" && (
          <div className="space-y-2 pt-2">
            <Link
              href="/my-tickets"
              className="block w-full py-2.5 rounded-xl bg-[#0f2744] text-white text-sm font-semibold"
            >
              Find my tickets
            </Link>
            <Link href="/" className="block text-sm text-gray-500 underline">
              Home
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CheckoutCompletePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#0f2744]" />
        </div>
      }
    >
      <CompleteInner />
    </Suspense>
  );
}
