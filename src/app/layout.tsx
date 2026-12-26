import { ScheduleProvider } from "@/components/Schedule";
import { currentSchedule } from "@/lib/schedule-server";
import type { Metadata } from "next";
import "@fontsource-variable/plus-jakarta-sans/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "@fontsource-variable/noto-sans-arabic/index.css";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://summit.covra.site";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "COVRA Summit | Technology · Business · Entrepreneurship",
    template: "%s | COVRA Summit",
  },
  description:
    "A full-day summit for builders, founders, and professionals in Egypt. Join us on 30 January 2027 at Creative Innovation Hub, Giza.",
  keywords: [
    "COVRA",
    "COVRA Summit",
    "Creative Innovation Hub, Giza",
    "Technology Conference Egypt",
    "Business Summit Cairo",
    "Entrepreneurship Egypt",
    "Startups Giza",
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
    description:
      "Technology · Business · Entrepreneurship. Full-day summit at Creative Innovation Hub, Giza.",
    type: "website",
    locale: "en_US",
    siteName: "COVRA Summit",
  },
  twitter: {
    card: "summary_large_image",
    title: "COVRA Summit — 30 January 2027",
    description:
      "Technology · Business · Entrepreneurship. Creative Innovation Hub, Giza.",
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
