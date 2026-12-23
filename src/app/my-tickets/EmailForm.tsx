"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Loader2, ShieldCheck } from "lucide-react";

export default function MyTicketsPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/tickets/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Please try again shortly.");
      }
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again shortly.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-12 sm:py-20">
      <div className="mx-auto max-w-lg">
        <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-gray-600 hover:text-[#0f2744]">
          <ArrowLeft className="h-4 w-4" /> Back to home
        </Link>
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="bg-[#0f2744] px-6 py-7 text-white sm:px-8">
            <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-teal-300">
              {sent ? <ShieldCheck className="h-6 w-6" /> : <Mail className="h-6 w-6" />}
            </span>
            <h1 className="text-2xl font-bold">Find your tickets</h1>
            <p className="mt-2 text-sm text-blue-100">Your digital passes are sent to your registration email.</p>
          </div>
          <div className="space-y-5 p-6 sm:p-8">
            {sent ? (
              <div role="status" className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
                If this email has confirmed tickets, we&apos;ve sent their links to <strong>{email.trim()}</strong>. Check your inbox and spam folder.
              </div>
            ) : (
              <form onSubmit={handleSearch} className="space-y-4">
                <div>
                  <label htmlFor="ticket-email" className="mb-2 block text-sm font-semibold text-gray-800">Registration email</label>
                  <input id="ticket-email" type="email" autoComplete="email" required value={email}
                    onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"
                    className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100" />
                </div>
                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f2744] px-4 py-3.5 text-sm font-semibold text-white hover:bg-[#1a3a5c] disabled:opacity-60">
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Email my ticket links
                </button>
              </form>
            )}
            {sent && <button type="button" onClick={() => setSent(false)} className="text-sm font-semibold text-teal-800 underline">Try another email</button>}
            <p className="text-xs leading-relaxed text-gray-500">For your privacy, tickets are only sent to the email used when booking. Need help? <a href="mailto:covra.team@gmail.com" className="font-medium text-teal-800 underline">Contact our team</a>.</p>
          </div>
        </div>
      </div>
    </main>
  );
}
