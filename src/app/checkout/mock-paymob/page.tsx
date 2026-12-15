"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CreditCard,
  Smartphone,
  Store,
  Lock,
  Loader2,
  CheckCircle,
  XCircle,
  AlertTriangle,
} from "lucide-react";

function MockPaymobInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId");
  const amount = searchParams.get("amount") || "650";

  const [paymentType, setPaymentType] = useState<"card" | "wallet" | "fawry">("card");
  const [processing, setProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSimulatePayment = async (success: boolean) => {
    if (!orderId) {
      setErrorMsg("Order ID not provided");
      return;
    }

    setProcessing(true);
    setErrorMsg("");
    setStatusMessage(
      success
        ? "Simulating Paymob payment approval..."
        : "Simulating rejected / cancelled payment..."
    );

    try {
      const res = await fetch("/api/paymob/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          transactionId: `TXN-PAYMOB-${Date.now()}`,
          success,
          amount_cents: parseInt(amount, 10) * 100,
          currency: "EGP",
          is_voided: false,
          is_refunded: false,
          source_data: {
            type:
              paymentType === "card"
                ? "card"
                : paymentType === "wallet"
                ? "wallet"
                : "cash",
            sub_type: paymentType === "wallet" ? "vodafone_cash" : "visa",
            pan: "411111******1111",
          },
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to process transaction in webhook");
      }

      if (!success) {
        setStatusMessage("Payment marked as failed. Returning to checkout...");
        setProcessing(false);
        setTimeout(() => {
          router.push("/checkout");
        }, 1500);
        return;
      }

      setStatusMessage("Payment successful! Opening your tickets...");
      setTimeout(() => {
        router.push(`/order/${orderId}`);
      }, 800);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error simulating payment webhook"
      );
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-xl mx-auto rounded-2xl bg-white border border-gray-200 overflow-hidden shadow-lg">
        <div className="bg-[#0f2744] text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-400 text-[#0f2744] font-extrabold flex items-center justify-center text-xs tracking-wider">
              PM
            </div>
            <div>
              <span className="font-bold text-white text-sm tracking-wide">
                PAYMOB SANDBOX
              </span>
              <span className="block text-[10px] text-teal-300 font-mono">
                TEST / DEVELOPMENT MODE
              </span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-blue-200 block">Amount to Pay</span>
            <span className="text-xl font-black text-white">{amount} EGP</span>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              Paymob Test Gateway simulation is active for local testing without live
              Paymob credentials.
            </span>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="space-y-3">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Payment Method
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentType("card")}
                className={`p-3 rounded-xl border text-center transition-all ${
                  paymentType === "card"
                    ? "bg-[#0f2744]/5 border-[#0f2744] text-[#0f2744]"
                    : "bg-white border-gray-200 text-gray-600"
                }`}
              >
                <CreditCard className="w-5 h-5 mx-auto mb-1" />
                <span className="text-[11px] font-bold block">Credit Card</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentType("wallet")}
                className={`p-3 rounded-xl border text-center transition-all ${
                  paymentType === "wallet"
                    ? "bg-[#0f2744]/5 border-[#0f2744] text-[#0f2744]"
                    : "bg-white border-gray-200 text-gray-600"
                }`}
              >
                <Smartphone className="w-5 h-5 mx-auto mb-1" />
                <span className="text-[11px] font-bold block">Mobile Wallet</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentType("fawry")}
                className={`p-3 rounded-xl border text-center transition-all ${
                  paymentType === "fawry"
                    ? "bg-[#0f2744]/5 border-[#0f2744] text-[#0f2744]"
                    : "bg-white border-gray-200 text-gray-600"
                }`}
              >
                <Store className="w-5 h-5 mx-auto mb-1" />
                <span className="text-[11px] font-bold block">Fawry Pay</span>
              </button>
            </div>
          </div>

          {statusMessage && (
            <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-center text-xs text-teal-800 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => handleSimulatePayment(true)}
              className="w-full py-3.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0f2744] font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Complete Test Payment ({amount} EGP)</span>
            </button>

            <button
              type="button"
              disabled={processing}
              onClick={() => handleSimulatePayment(false)}
              className="w-full py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-red-600 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Simulate Failed / Cancelled Payment</span>
            </button>
          </div>
        </div>

        <div className="bg-gray-50 p-3 text-center border-t border-gray-200 text-[11px] text-gray-500 flex items-center justify-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-teal-600" />
          <span>COVRA Summit Test Payment Harness</span>
        </div>
      </div>
    </div>
  );
}

export default function MockPaymobPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#0f2744]" />
        </div>
      }
    >
      <MockPaymobInner />
    </Suspense>
  );
}
