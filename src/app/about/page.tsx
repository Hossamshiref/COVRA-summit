import { venue } from "@/lib/event";
import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16 sm:py-20">
        <p className="text-sm font-semibold text-teal-600 mb-3">ABOUT</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-6">
          About COVRA Summit
        </h1>
        <div className="space-y-5 text-gray-700 leading-relaxed">
          <p>
            <span className="font-semibold text-gray-900">COVRA Summit</span> is
            a full-day gathering in Egypt focused on technology, business, and
            entrepreneurship — practical conversations for founders, operators,
            and professionals who build.
          </p>
          <p>
            Expect sessions on startups and growth, personal and company
            branding, and the technology shaping modern work — with space to
            meet peers and partners.
          </p>
        </div>
        <div className="mt-10 rounded-2xl border border-gray-200 bg-gray-50 p-6 space-y-3">
          <h2 className="font-semibold text-gray-900">Event details</h2>
          <ul className="text-sm text-gray-700 space-y-2">
            <li>
              <span className="text-gray-500">Date:</span>{" "}
              <span className="font-medium">30 January 2027</span>
            </li>
            <li>
              <span className="text-gray-500">Location:</span>{" "}
              <a
                className="font-medium text-teal-700 hover:underline"
                href={venue.map}
                target="_blank"
                rel="noreferrer"
              >
                {venue.address} ↗
              </a>
            </li>
            <li>
              <span className="text-gray-500">Ticket:</span>{" "}
              <span className="font-medium">650 EGP</span> — full access pass
            </li>
          </ul>
        </div>
        <Link
          href="/"
          className="inline-block mt-10 text-sm font-medium text-[#0f2744] hover:underline"
        >
          ← Back to home
        </Link>
      </div>
    </div>
  );
}
