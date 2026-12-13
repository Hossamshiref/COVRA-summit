"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Ticket, Search, ExternalLink } from "lucide-react";

interface FoundTicket {
  id: string;
  orderId: string;
  ticketType: string;
  isUsed: boolean;
  createdAt?: string;
}

export default function MyTicketsPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tickets, setTickets] = useState<FoundTicket[]>([]);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setTickets([]);
    setSearched(true);
    try {
      const res = await fetch("/api/tickets/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lookup failed");
      setTickets(data.tickets || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-lg mx-auto px-4 py-12">
        <h1 className="text-2xl font-bold text-[#0f2744] mb-2">Find my tickets</h1>
        <p className="text-sm text-gray-600 mb-8">
          Enter the email you used at registration to open your digital passes anytime.
        </p>

        <form onSubmit={handleSearch} className="space-y-3 mb-8">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            className="w-full px-4 py-3 rounded-xl border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-[#0f2744]"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#0f2744] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Find tickets
          </button>
        </form>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {searched && !loading && !error && tickets.length === 0 && (
          <p className="text-sm text-gray-500 text-center">
            No confirmed tickets found for this email.
          </p>
        )}

        <div className="space-y-3">
          {tickets.map((t, i) => (
            <Link
              key={t.id}
              href={`/ticket/${t.id}`}
              className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white border border-gray-200 hover:border-[#0f2744]/30 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#0f2744]/5 flex items-center justify-center">
                  <Ticket className="w-5 h-5 text-[#0f2744]" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-gray-900">
                    Ticket {i + 1}
                  </div>
                  <div className="text-xs text-gray-500">
                    {t.isUsed ? "Already checked in" : "Valid"} · Summit Pass
                  </div>
                </div>
              </div>
              <span className="text-xs font-medium text-[#0f2744] inline-flex items-center gap-1">
                Open
                <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>

        <Link href="/" className="block text-center text-sm text-gray-500 mt-10 underline">
          Back to home
        </Link>
      </div>
    </div>
  );
}
