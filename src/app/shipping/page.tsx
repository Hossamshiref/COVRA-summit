import { venue } from "@/lib/event";
import Link from "next/link";

export default function ShippingPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16 sm:py-20">
        <p className="text-sm font-semibold text-teal-600 mb-3">LEGAL</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-2">
          Delivery & Shipping Policy
        </h1>
        <p className="text-sm text-gray-500 mb-10">
          Applies to COVRA Summit tickets
        </p>

        <div className="space-y-8 text-gray-700 leading-relaxed">
          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              Digital delivery only
            </h2>
            <p>
              COVRA Summit tickets are digital products. There is no physical
              shipping of goods.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              How you receive your ticket
            </h2>
            <p className="mb-2">
              After successful payment, your ticket and QR code are delivered:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-sm">
              <li>By email to the address you used at registration</li>
              <li>On the website ticket page linked in the confirmation</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Timing</h2>
            <p>
              InstaPay review usually takes 1–2 hours. Track your booking in My
              tickets. After approval, check your inbox and spam folder, then
              contact{" "}
              <a
                href="mailto:covra.team@gmail.com"
                className="text-teal-700 underline"
              >
                covra.team@gmail.com
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              Event access
            </h2>
            <p>
              Show your QR ticket at the entrance on{" "}
              <span className="font-medium text-gray-900">30 January 2027</span>{" "}
              at {venue.address}. Ticket price:{" "}
              <span className="font-medium text-gray-900">650 EGP</span>.
            </p>
          </section>
        </div>

        <Link
          href="/"
          className="inline-block mt-12 text-sm font-medium text-[#0f2744] hover:underline"
        >
          ← Back to home
        </Link>
      </div>
    </div>
  );
}
