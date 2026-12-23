"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  CreditCard,
  Tag,
  Check,
  Smartphone,
  Copy,
  Upload,
  X,
  ExternalLink,
} from "lucide-react";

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

interface CheckoutConfig {
  paymobEnabled: boolean;
  paymobIsLive: boolean;
  instapayEnabled: boolean;
  instapay: {
    handle: string;
    accountName: string;
    link: string;
  };
}

export default function CheckoutPage() {
  const router = useRouter();
  const [attendee, setAttendee] = useState<AttendeeInfo | null>(null);
  const [tickets, setTickets] = useState<TicketsInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  const [config, setConfig] = useState<CheckoutConfig | null>(null);
  const [configError, setConfigError] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"instapay" | "paymob">("instapay");
  const [copiedHandle, setCopiedHandle] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);

  const [instapaySender, setInstapaySender] = useState("");
  const [instapayReference, setInstapayReference] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);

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

    fetch("/api/checkout/config")
      .then((res) => res.json())
      .then((cfg: CheckoutConfig) => {
        setConfig(cfg);
        if (cfg.paymobIsLive) {
          setPaymentMethod("paymob");
        } else if (cfg.instapayEnabled) {
          setPaymentMethod("instapay");
        } else if (cfg.paymobEnabled) {
          setPaymentMethod("paymob");
        }
      })
      .catch(() => setConfigError(true));
  }, [router]);

  const quantity = tickets?.quantity || 1;
  const subtotal = quantity * TICKET_PRICE;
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

  const copyInstapayHandle = async () => {
    const val = config?.instapay.handle || "";
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedHandle(true);
      setTimeout(() => setCopiedHandle(false), 2000);
    } catch {
      // ignore
    }
  };

  const copyAmount = async () => {
    try {
      await navigator.clipboard.writeText(String(totalAmount));
      setCopiedAmount(true);
      setTimeout(() => setCopiedAmount(false), 2000);
    } catch {
      setError("Could not copy the amount. Please enter it manually.");
    }
  };

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp", "image/heic"].includes(file.type)) {
      setError("Please select a PNG, JPG, WEBP or HEIC image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Receipt image must be smaller than 5 MB.");
      return;
    }
    setError("");
    setReceiptFile(file);
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptPreview(URL.createObjectURL(file));
  };

  const clearReceipt = () => {
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptFile(null);
    setReceiptPreview(null);
  };

  const handlePay = async () => {
    if (!attendee || !tickets) return;

    if (promoInput.trim() && !appliedPromo) {
      setError("Click Apply to activate your promo code first, or clear the code box.");
      return;
    }

    if (!isFree && paymentMethod === "instapay") {
      if (!instapaySender.trim() || instapaySender.trim().length < 3) {
        setError("Please enter the InstaPay handle or phone number you transferred from.");
        return;
      }
      if (!instapayReference.trim() || instapayReference.trim().length < 4) {
        setError("Please enter the transaction reference number from your InstaPay receipt.");
        return;
      }
      if (!receiptFile) {
        setError("Please upload a screenshot of your InstaPay transfer.");
        return;
      }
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

      let res: Response;

      if (!isFree && paymentMethod === "instapay" && receiptFile) {
        const formData = new FormData();
        formData.append("fullName", attendee.fullName);
        formData.append("email", attendee.email);
        formData.append("phone", attendee.phone);
        formData.append("jobTitle", attendee.jobTitle || "");
        formData.append("company", attendee.company || "");
        formData.append("quantity", String(tickets.quantity));
        if (appliedPromo?.code) formData.append("promoCode", appliedPromo.code);
        if (referralCode) formData.append("referralCode", referralCode);
        formData.append("paymentMethod", "instapay");
        formData.append("instapaySender", instapaySender.trim());
        formData.append("instapayReference", instapayReference.trim());
        formData.append("receipt", receiptFile);

        res = await fetch("/api/orders/create", {
          method: "POST",
          body: formData,
        });
      } else {
        res = await fetch("/api/orders/create", {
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
            paymentMethod: isFree ? undefined : paymentMethod,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create order");

      if (data.freeCheckout || data.totalAmount === 0 || data.pendingReview) {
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

  if (!ready || (!config && !configError)) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0f2744]" />
      </div>
    );
  }

  if (configError || !config) {
    return <div className="min-h-screen bg-gray-50 px-4 py-20 text-center"><h1 className="text-xl font-bold text-[#0f2744]">Payment details are temporarily unavailable</h1><p className="mt-3 text-sm text-gray-600">Please refresh this page in a moment. You have not been charged.</p><button onClick={() => window.location.reload()} className="mt-5 rounded-xl bg-[#0f2744] px-5 py-3 text-sm font-semibold text-white">Retry</button></div>;
  }

  const showPaymob = config.paymobEnabled;
  const showInstapay = config.instapayEnabled;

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
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-4">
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

        {/* Payment Method Selector */}
        {!isFree && (
          <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6 space-y-4">
            <h2 className="text-sm font-semibold text-gray-900">{showPaymob ? "Payment method" : "Pay with InstaPay"}</h2>

            {!showPaymob && showInstapay && <p className="text-sm leading-relaxed text-gray-600">Transfer the exact amount, then upload your receipt. Our team checks payments within 1–2 hours and emails your tickets after confirmation.</p>}

            {showPaymob && showInstapay && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("instapay")}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    paymentMethod === "instapay"
                      ? "border-[#0f2744] bg-[#0f2744]/5"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm text-gray-900">
                    <Smartphone className="w-4 h-4 text-teal-600" />
                    InstaPay
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    Upload receipt · Review in 1–2 hours
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("paymob")}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    paymentMethod === "paymob"
                      ? "border-[#0f2744] bg-[#0f2744]/5"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm text-gray-900">
                    <CreditCard className="w-4 h-4 text-[#0f2744]" />
                    Card / Wallet
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    Paymob instant checkout
                  </div>
                </button>
              </div>
            )}

            {paymentMethod === "instapay" && (
              <div className="space-y-4 pt-1">
                <div className="rounded-xl bg-[#0f2744] text-white p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                      InstaPay Transfer Details
                    </span>
                    <span className="text-xs font-bold bg-teal-500 text-[#0f2744] px-2.5 py-0.5 rounded-full">
                      {totalAmount} EGP
                    </span>
                  </div>

                  <div className="bg-white/10 rounded-xl p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-blue-200">
                        InstaPay Address / Phone
                      </div>
                      <div className="font-mono font-bold text-sm text-white select-all break-all">
                        {config.instapay.handle || "Use the payment link below"}
                      </div>
                      <div className="text-[11px] text-teal-200 mt-0.5">
                        Account: {config.instapay.accountName}
                      </div>
                    </div>
                    {config.instapay.handle && <button
                      type="button"
                      onClick={copyInstapayHandle}
                      aria-label="Copy InstaPay address"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white text-[#0f2744] text-xs font-semibold hover:bg-teal-100 shrink-0"
                    >
                      {copiedHandle ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>}
                  </div>

                  <button type="button" onClick={copyAmount} aria-label="Copy exact transfer amount" className="flex w-full items-center justify-between rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-sm text-white hover:bg-white/15">
                    <span>Exact amount to transfer</span><span className="inline-flex items-center gap-2 font-bold">{totalAmount} EGP {copiedAmount ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</span>
                  </button>

                  {config?.instapay.link && (
                    <a
                      href={config.instapay.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300 hover:text-teal-200 underline"
                    >
                      Open InstaPay payment link
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {config.instapay.link && <p className="text-[11px] leading-relaxed text-blue-100">The link opens InstaPay in a new tab. Return here after transferring to upload your receipt.</p>}
                </div>

                <ol className="grid grid-cols-3 gap-2 text-center text-xs text-gray-700">
                  {["1. Transfer", "2. Upload receipt", "3. Get tickets"].map((step) => <li key={step} className="rounded-lg bg-teal-50 px-2 py-2 font-semibold">{step}</li>)}
                </ol>
                <p className="text-xs leading-relaxed text-gray-600">Before sending, check that the recipient name in InstaPay matches the account shown above. A screenshot alone does not confirm payment.</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Your InstaPay handle / phone <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={instapaySender}
                      onChange={(e) => setInstapaySender(e.target.value)}
                      placeholder="ahmed@instapay or 010..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-[#0f2744]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Transaction Reference No. <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={instapayReference}
                      onChange={(e) => setInstapayReference(e.target.value.toUpperCase())}
                      placeholder="e.g. 435812904"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 bg-white text-gray-900 text-sm font-mono focus:outline-none focus:border-[#0f2744]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Transfer screenshot <span className="text-red-500">*</span>
                  </label>

                  {receiptPreview ? (
                    <div className="relative rounded-xl border border-gray-200 bg-gray-50 p-3 flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={receiptPreview}
                        alt="Transfer receipt preview"
                        className="w-16 h-16 rounded-lg object-cover border border-gray-200"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-gray-900 truncate">
                          {receiptFile?.name}
                        </div>
                        <div className="text-[11px] text-emerald-700">
                          Ready for verification
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={clearReceipt}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50"
                        title="Remove"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 hover:border-[#0f2744]/50 bg-gray-50/70 px-4 py-6 cursor-pointer transition-colors">
                      <Upload className="w-5 h-5 text-[#0f2744]" />
                      <span className="text-xs font-semibold text-gray-700">
                        Click to upload transfer screenshot
                      </span>
                      <span className="text-[11px] text-gray-400">
                        PNG, JPG, or WEBP (max 5 MB)
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleReceiptChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handlePay}
          disabled={loading || (!isFree && !showPaymob && !showInstapay)}
          className="w-full py-3.5 rounded-xl bg-[#0f2744] hover:bg-[#1a3a5c] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing...
            </>
          ) : isFree ? (
            "Confirm free ticket"
          ) : paymentMethod === "instapay" ? (
            <>
              <Smartphone className="w-4 h-4 text-teal-300" />
              Submit InstaPay Transfer ({totalAmount} EGP)
            </>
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
            : paymentMethod === "instapay"
            ? "We review transfers within 1–2 hours. Your QR tickets appear here and are emailed after confirmation."
            : "Secure payment powered by Paymob"}
        </p>
      </div>
    </div>
  );
}
