import { summit, venue } from "@/lib/event";
import Link from "next/link";
import { Mail, Phone, MapPin } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-[#0f2744] text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5 mb-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/media/logo-mark-white.svg"
                alt="COVRA"
                width={32}
                height={32}
                className="w-8 h-8 object-contain"
              />
              <span className="font-extrabold text-lg tracking-tight text-white">
                COVRA Summit
              </span>
            </Link>
            <p className="text-sm text-blue-200 leading-relaxed">
              Technology · Business · Entrepreneurship
              <br />
              30 January 2027 · {venue.label}
            </p>
            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-teal-200">
              Summit Pass · 650 EGP
            </div>
          </div>

          <div>
            <div className="font-semibold text-sm uppercase tracking-wider text-teal-300 mb-3">
              Event
            </div>
            <ul className="space-y-2 text-sm text-blue-200">
              <li>
                <Link
                  href="/#about"
                  className="hover:text-white transition-colors"
                >
                  About
                </Link>
              </li>
              <li>
                <Link
                  href="/#speakers"
                  className="hover:text-white transition-colors"
                >
                  Speakers
                </Link>
              </li>
              <li>
                {/* <Link href="/#sponsors" className="hover:text-white transition-colors">
                  Partners
                </Link> */}
              </li>
              <li>
                <Link
                  href="/register"
                  className="hover:text-white transition-colors"
                >
                  Register
                </Link>
              </li>
              <li>
                {/* <Link href="/sponsor" className="hover:text-white transition-colors">
                  Be a Sponsor
                </Link> */}
              </li>
              <li>
                <Link
                  href="/my-tickets"
                  className="hover:text-white transition-colors"
                >
                  Find my tickets
                </Link>
              </li>
              <li>
                <a
                  href={venue.map}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Venue on Maps
                </a>
              </li>
            </ul>
          </div>

          <div>
            <div className="font-semibold text-sm uppercase tracking-wider text-teal-300 mb-3">
              Legal & Support
            </div>
            <ul className="space-y-2 text-sm text-blue-200">
              <li>
                <Link
                  href="/about"
                  className="hover:text-white transition-colors"
                >
                  About Us
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="hover:text-white transition-colors"
                >
                  Contact Us
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="hover:text-white transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/shipping"
                  className="hover:text-white transition-colors"
                >
                  Delivery & Shipping
                </Link>
              </li>
              <li>
                <Link
                  href="/refund"
                  className="hover:text-white transition-colors"
                >
                  Refund & Cancellation
                </Link>
              </li>
            </ul>
            <div className="text-xs text-blue-200/90 mt-5 space-y-2">
              <a
                href="mailto:covra.team@gmail.com"
                className="flex items-center gap-2 hover:text-white transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-teal-300" />
                covra.team@gmail.com
              </a>
              <a
                href={"tel:" + summit.phone}
                dir="ltr"
                className="flex items-center gap-2 hover:text-white transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-teal-300" />
                {summit.phone}
              </a>
              <p className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-teal-300" />
                {venue.address}
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-blue-300">
          <span>© {new Date().getFullYear()} COVRA. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <Link
              href="/staff/scan"
              className="hover:text-white transition-colors"
            >
              Staff Gate
            </Link>
            <Link href="/admin" className="hover:text-white transition-colors">
              Organizer Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
