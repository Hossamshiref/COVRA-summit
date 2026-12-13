"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  Loader2,
  Ticket as TicketIcon,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";

interface TicketRow {
  id: string;
  ticket_type?: string;
  is_used?: boolean;
}

function SuccessContent() {
  const params = useSearchParams();
  const router = useRouter();
  const orderId = params.get("orderId");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tickets, setTickets] = useState<TicketRow[]>([]);

  useEffect(() => {
    if (!orderId) {
      setError("Missing order id");
      setLoading(false);
      return;
    }

    (async () => {
      try {
        // Prefer tickets linked to this order via existing db helper endpoint pattern
        const res = await fetch(`/api/orders/${orderId}/tickets`);
        if (res.ok) {
          const data = await res.json();
          const list: TicketRow[] = data.tickets || [];
          setTickets(list);
          // If exactly one ticket, go straight to the full ticket page (QR + download)
          if (list.length === 1) {
            router.replace(`/ticket/${list[0].id}`);
            return;
          }
        } else {
          // Fallback: stay on this page with message
          setError("");
        }
      } catch {
        setError("Could not load tickets for this order");
      } finally {
        setLoading(false);
      }
    })();
  }, [orderId, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0f2744]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-12">
      <div className="max-w-lg mx-auto">
        <div className="text-center mb-8">
          <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-gray-900">You&apos;re registered</h1>
          <p className="text-sm text-gray-600 mt-2">
            Your order is confirmed. Open your digital pass to view and download the QR code.
          </p>
          {orderId && (
            <p className="text-xs text-gray-400 mt-2 font-mono">
              Order {orderId.slice(0, 8)}…
            </p>
          )}
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        {tickets.length === 0 && !error && (
          <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
            Order confirmed, but no ticket was found yet. If you just paid, wait a
            moment and refresh. For free promo orders, redeploy with the updated
            create-order API. Contact{" "}
            <a href="mailto:covra.team@gmail.com" className="underline">
              covra.team@gmail.com
            </a>{" "}
            with your order id if this continues.
          </div>
        )}

        <div className="space-y-3">
          {tickets.map((t, i) => (
            <Link
              key={t.id}
              href={`/ticket/${t.id}`}
              className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white border border-gray-200 hover:border-[#0f2744]/40 hover:shadow-sm transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#0f2744]/5 flex items-center justify-center">
                  <TicketIcon className="w-5 h-5 text-[#0f2744]" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-gray-900">
                    Ticket {i + 1}
                  </div>
                  <div className="text-xs text-gray-500 capitalize">
                    {(t.ticket_type || "standard").replace("_", " ")} pass
                  </div>
                </div>
              </div>
              <span className="text-xs font-medium text-[#0f2744] inline-flex items-center gap-1">
                View QR
                <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-8 bg-white rounded-xl border border-gray-200 p-4 text-sm text-gray-600">
          <p className="font-medium text-gray-900 mb-1">On the ticket page you can</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>See the official QR code</li>
            <li>Download / print the pass</li>
            <li>Resend the ticket email (if Resend is configured)</li>
          </ul>
        </div>

        <Link
          href="/"
          className="mt-6 inline-flex justify-center w-full py-3 rounded-xl bg-[#0f2744] text-white text-sm font-semibold"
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
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#0f2744]" />
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
