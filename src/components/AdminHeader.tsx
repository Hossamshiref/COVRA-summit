"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  ShoppingCart,
  Ticket,
  Users,
  Handshake,
  Inbox,
  Tag,
  Link2,
  QrCode,
  ExternalLink,
  LogOut,
  Loader2,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart, exact: false },
  { href: "/admin/tickets", label: "Tickets", icon: Ticket, exact: false },
  { href: "/admin/speakers", label: "Speakers", icon: Users, exact: false },
  { href: "/admin/sponsors", label: "Sponsors", icon: Handshake, exact: false },
  {
    href: "/admin/sponsor-inquiries",
    label: "Requests",
    icon: Inbox,
    exact: false,
  },
  { href: "/admin/promo-codes", label: "Promos", icon: Tag, exact: false },
  {
    href: "/admin/referral-links",
    label: "Referrals",
    icon: Link2,
    exact: false,
  },
];

export function AdminHeader() {
  const pathname = usePathname() || "/admin";
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      router.push("/admin/login");
      router.refresh();
    }
  };

  return (
    <header className="bg-[#0f2744] text-white border-b border-white/10 sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-1 sm:gap-4">
          <Link href="/admin" className="flex items-center gap-2.5 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/media/logo-mark-white.svg"
              alt="COVRA"
              width={28}
              height={28}
              className="w-7 h-7 object-contain"
            />
            <div>
              <span className="font-bold text-sm sm:text-base tracking-tight block leading-none">
                COVRA Admin
              </span>
              <span className="text-[10px] text-teal-300 font-medium">
                Summit Control Panel
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/staff/scan"
              aria-label="Gate scanner"
              className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/30 text-teal-200 text-xs font-semibold transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Gate Scanner</span>
            </Link>
            <Link
              href="/"
              aria-label="View site"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-blue-100 text-xs font-medium transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View Site</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 text-xs font-medium transition-colors disabled:opacity-50"
            >
              {loggingOut ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              <span className="max-sm:sr-only">Logout</span>
            </button>
          </div>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto pb-2.5 -mx-1 px-1 scrollbar-none">
          {NAV_ITEMS.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                aria-current={active ? "page" : undefined}
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-white text-[#0f2744]"
                    : "text-blue-200 hover:text-white hover:bg-white/10"
                }`}
              >
                <item.icon className="w-3.5 h-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
