"use client";

import { useState } from "react";
import Link from "next/link";
import { Handshake, Send, CheckCircle2, Loader2 } from "lucide-react";

const inputClass =
  "w-full px-4 py-3 rounded-xl border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2744]/15 focus:border-[#0f2744] transition-all";

export default function SponsorPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [social, setSocial] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/sponsor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, company, social, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send inquiry");
      setSent(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#0f2744] text-teal-300 mb-4 shadow-lg shadow-[#0f2744]/20">
            <Handshake className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-bold text-[#0f2744] mb-2">Be a Sponsor</h1>
          <p className="text-gray-600 text-sm leading-relaxed">
            Partner with COVRA Summit and put your brand in front of founders,
            operators, and professionals focused on technology, business, and
            entrepreneurship.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8">
          {sent ? (
            <div className="text-center py-8 space-y-3">
              <CheckCircle2 className="w-12 h-12 text-teal-500 mx-auto" />
              <h2 className="text-lg font-semibold text-gray-900">Request received</h2>
              <p className="text-sm text-gray-500">
                Thanks — our team will review your details and get back to you.
              </p>
              <Link href="/" className="inline-block text-sm text-[#0f2744] font-medium underline mt-4">
                Back to home
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">Your name</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Full name" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">Work email</label>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="you@company.com" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">Phone number</label>
                <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="01012345678" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">Company / brand</label>
                <input required value={company} onChange={(e) => setCompany(e.target.value)} className={inputClass} placeholder="Company name" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">Your social media link</label>
                <input type="url" value={social} onChange={(e) => setSocial(e.target.value)} className={inputClass} placeholder="https://linkedin.com/company/…" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1.5">How would you like to partner?</label>
                <textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Booth, stage mention, workshop, other…" className={`${inputClass} resize-none`} />
              </div>
              {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">{error}</p>
              )}
              <button type="submit" disabled={loading} className="w-full py-3.5 rounded-xl bg-[#0f2744] hover:bg-[#1a3a5c] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (<><Send className="w-4 h-4" />Submit request</>)}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
