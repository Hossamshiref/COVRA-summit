import Link from "next/link";

export default function ShippingPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Delivery & Shipping Policy</h1>
        <div className="space-y-4 text-gray-700 leading-relaxed text-sm">
          <p>
            COVRA Summit tickets are <strong>digital products</strong>. There is no physical shipping.
          </p>
          <p>
            After successful payment, your ticket(s) and QR code are delivered instantly by email
            to the address you provided during registration, and are also available on the website.
          </p>
          <p>
            Please ensure your email is correct. If you do not receive your ticket within a few
            minutes, check spam/junk folders or contact{" "}
            <a href="mailto:covra.team@gmail.com" className="text-teal-600 underline">
              covra.team@gmail.com
            </a>
            .
          </p>
          <p>Event location: Creativa Giza, Egypt · Date: 12 December 2026.</p>
        </div>
        <Link href="/" className="inline-block mt-8 text-[#0f2744] font-medium underline">
          ← Back to home
        </Link>
      </div>
    </div>
  );
}