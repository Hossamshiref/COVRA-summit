import { summit, venue } from "@/lib/event";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 py-16 sm:py-20">
        <p className="text-sm font-semibold text-teal-600 mb-3">CONTACT</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
          Contact Us
        </h1>
        <p className="text-gray-600 mb-10 max-w-xl">
          For ticket support, partnerships, or general inquiries, reach us using
          the details below. We typically respond within 1–2 business days.
        </p>

        <div className="space-y-4">
          <div className="flex items-start gap-4 p-5 rounded-2xl border border-gray-200 bg-gray-50">
            <Mail className="w-5 h-5 text-[#0f2744] mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold text-gray-900 text-sm">Email</div>
              <a
                href="mailto:covra.team@gmail.com"
                className="text-teal-700 hover:underline text-sm"
              >
                covra.team@gmail.com
              </a>
            </div>
          </div>

          <div className="flex items-start gap-4 p-5 rounded-2xl border border-gray-200 bg-gray-50">
            <Phone className="w-5 h-5 text-[#0f2744] mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold text-gray-900 text-sm">Phone</div>
              <a
                href={"tel:" + summit.phone}
                dir="ltr"
                className="text-teal-700 hover:underline text-sm"
              >
                {summit.phone}
              </a>
            </div>
          </div>

          <div className="flex items-start gap-4 p-5 rounded-2xl border border-gray-200 bg-gray-50">
            <MapPin className="w-5 h-5 text-[#0f2744] mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold text-gray-900 text-sm">
                Event venue
              </div>
              <a
                className="text-teal-700 hover:underline text-sm"
                href={venue.map}
                target="_blank"
                rel="noreferrer"
              >
                {venue.address} ↗
              </a>
            </div>
          </div>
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
