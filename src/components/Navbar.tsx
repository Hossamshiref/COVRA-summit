"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X, Ticket, Search, Handshake } from "lucide-react";

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-gray-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/media/logo-mark-color.png"
              alt="COVRA"
              width={36}
              height={36}
              className="w-9 h-9 object-contain transition-transform duration-300 group-hover:scale-105"
            />
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg tracking-tight text-[#0f2744] group-hover:text-teal-700 transition-colors">
                COVRA
              </span>
              <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-[0.14em] px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200/70">
                Summit
              </span>
            </div>
          </Link>

          <div className="hidden lg:flex items-center gap-7">
            <Link href="/#about" className="text-sm font-medium text-gray-600 hover:text-[#0f2744] transition-colors">
              About
            </Link>
            {/* <Link href="/#speakers" className="text-sm font-medium text-gray-600 hover:text-[#0f2744] transition-colors">
              Speakers
            </Link> */}
            {/* <Link href="/#sponsors" className="text-sm font-medium text-gray-600 hover:text-[#0f2744] transition-colors">
              Partners
            </Link> */}
            <Link href="/#venue" className="text-sm font-medium text-gray-600 hover:text-[#0f2744] transition-colors">
              Venue
            </Link>
            <Link href="/contact" className="text-sm font-medium text-gray-600 hover:text-[#0f2744] transition-colors">
              Contact
            </Link>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            {/* <Link
              href="/sponsor"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-teal-700 hover:bg-teal-50 text-sm font-semibold transition-colors"
            >
              <Handshake className="w-4 h-4" />
              Be a Sponsor
            </Link> */}
            <Link
              href="/my-tickets"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-200 text-[#0f2744] hover:border-[#0f2744]/40 hover:bg-gray-50 text-sm font-semibold transition-all"
            >
              <Search className="w-4 h-4" />
              My Tickets
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0f2744] hover:bg-[#1a3a5c] text-white text-sm font-semibold transition-all hover:scale-[1.02] shadow-sm"
            >
              <Ticket className="w-4 h-4 text-teal-300" />
              Get Tickets
            </Link>
          </div>

          <div className="md:hidden flex items-center gap-2">
            <Link
              href="/register"
              className="px-3 py-1.5 rounded-lg bg-[#0f2744] text-white text-xs font-semibold"
            >
              Get Tickets
            </Link>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-gray-600 hover:text-[#0f2744]"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 py-4 space-y-1">
          {[
            ["/#about", "About"],
            ["/#speakers", "Speakers"],
            ["/#sponsors", "Partners"],
            ["/#venue", "Venue"],
            ["/contact", "Contact Us"],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 text-sm font-medium text-gray-700 hover:text-[#0f2744]"
            >
              {label}
            </Link>
          ))}
          <div className="pt-3 space-y-2 border-t border-gray-100">
            <Link
              href="/sponsor"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full text-center py-2.5 rounded-lg bg-teal-500 text-[#0f2744] font-semibold text-sm"
            >
              Be a Sponsor
            </Link>
            <Link
              href="/my-tickets"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full text-center py-2.5 rounded-lg border border-[#0f2744]/25 text-[#0f2744] font-semibold text-sm"
            >
              Find my tickets
            </Link>
            <Link
              href="/register"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full text-center py-2.5 rounded-lg bg-[#0f2744] text-white font-semibold text-sm"
            >
              Get Tickets
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}
