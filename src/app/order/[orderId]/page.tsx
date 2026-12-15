"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  Loader2,
  Ticket as TicketIcon,
  ExternalLink,
  MapPin,
} from "lucide-react";

const MAPS_URL = "https://maps.app.goo.gl/5X8kghvh6QyU7oDJ8";

interface TicketRow {
  id: string;
  ticket_type?: string;
  is_used?: boolean;
}

function OrderContent() {
  const params = useParams();
  const orderId = params.orderId as string;
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!orderId) return;
    (async () => {
      try {
        const res = await fetch(`/api/orders/${orderId}/tickets`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load order");
        setTickets(data.tickets || []);
        setName(data.order?.user_name || "");
        setStatus(data.order?.payment_status || "");
        // Clear completed registration draft so next order starts fresh
        if ((data.tickets || []).length > 0) {
          try {
            sessionStorage.removeItem("covra_attendee_info");
            sessionStorage.removeItem("covra_tickets");
          } catch {
            // ignore
          }
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    })();
  }, [orderId]);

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
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-[#0f2744]">
            {status === "paid" ? "Registration confirmed" : "Order status"}
          </h1>
          {name && (
            <p className="text-sm text-gray-600 mt-2">
              Welcome, <span className="font-semibold">{name}</span>
            </p>
          )}
          <p className="text-sm text-gray-500 mt-1">
            COVRA Summit · 30 January 2027
          </p>
          <a
            href={MAPS_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-teal-700 font-medium mt-3 underline"
          >
            <MapPin className="w-4 h-4" />
            Creativa Giza — Open in Google Maps
          </a>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-sm">
            {error}
          </div>
        )}

        <h2 className="text-sm font-semibold text-gray-900 mb-3">
          Your tickets ({tickets.length})
        </h2>

        <div className="space-y-3">
          {tickets.map((t, i) => (
            <Link
              key={t.id}
              href={`/ticket/${t.id}`}
              className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white border border-gray-200 hover:border-[#0f2744]/30 hover:shadow-sm transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#0f2744]/5 flex items-center justify-center">
                  <TicketIcon className="w-5 h-5 text-[#0f2744]" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-gray-900">
                    Ticket {i + 1}
                  </div>
                  <div className="text-xs text-gray-500">
                    {t.is_used ? "Already checked in" : "Summit Pass · Open QR"}
                  </div>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 text-[#0f2744]" />
            </Link>
          ))}
        </div>

        {!tickets.length && !error && (
          <p className="text-sm text-gray-500 text-center py-6">
            No tickets found for this order yet.
          </p>
        )}

        <p className="text-xs text-gray-500 text-center mt-8">
          Lost the email? Use{" "}
          <Link href="/my-tickets" className="text-teal-700 underline">
            Find my tickets
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function OrderPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#0f2744]" />
        </div>
      }
    >
      <OrderContent />
    </Suspense>
  );
}
