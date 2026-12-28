import { summit, venue } from "@/lib/event";
import { ScheduleProvider } from "@/components/Schedule";
import { currentSchedule } from "@/lib/schedule-server";
import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "@fontsource-variable/noto-sans-arabic/index.css";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const photo = { url: venue.photo, width: 1122, height: 1402, alt: venue.label };

export const viewport: Viewport = { colorScheme: "only light" };

export const metadata: Metadata = {
  metadataBase: new URL(summit.base),
  title: {
    default: "COVRA Summit | Technology · Business · Entrepreneurship",
    template: "%s | COVRA Summit",
  },
  description: `Join founders, engineers and business leaders at COVRA Summit on ${summit.date} at ${venue.label}.`,
  keywords: [
    "COVRA",
    "COVRA Summit",
    venue.name,
    venue.district,
    "Technology Conference Egypt",
    "Business Summit Cairo",
    "Entrepreneurship Egypt",
    "Startups Cairo",
  ],
  icons: {
    icon: [
      { url: "/media/icon.png", type: "image/png" },
      { url: "/media/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/media/icon.png",
  },
  openGraph: {
    title: "COVRA Summit — 30 January 2027",
    description: `Technology · Business · Entrepreneurship. Join us at ${venue.label}.`,
    images: [photo],
    type: "website",
    locale: "en_US",
    siteName: "COVRA Summit",
  },
  twitter: {
    card: "summary_large_image",
    title: "COVRA Summit — 30 January 2027",
    description: `Technology · Business · Entrepreneurship. ${venue.label}.`,
    images: [photo],
  },
};

export const dynamic = "force-dynamic";
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="font-sans bg-gray-50 text-gray-900 min-h-screen flex flex-col antialiased selection:bg-teal-500/20 selection:text-[#0f2744]">
        <ScheduleProvider initial={await currentSchedule()}>
          <AppShell>{children}</AppShell>
        </ScheduleProvider>
      </body>
    </html>
  );
}
