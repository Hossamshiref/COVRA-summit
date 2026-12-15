import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-mono",
  display: "swap",
});

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://summit.covra.site";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "COVRA Summit | Technology · Business · Entrepreneurship",
    template: "%s | COVRA Summit",
  },
  description:
    "A full-day summit for builders, founders, and professionals in Egypt. Join us on 30 January 2027 at Creativa Innovation Hub, Giza.",
  keywords: [
    "COVRA",
    "COVRA Summit",
    "Creativa Giza",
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
      "Technology · Business · Entrepreneurship. Full-day summit at Creativa Innovation Hub, Giza.",
    type: "website",
    locale: "en_US",
    siteName: "COVRA Summit",
  },
  twitter: {
    card: "summary_large_image",
    title: "COVRA Summit — 30 January 2027",
    description:
      "Technology · Business · Entrepreneurship. Creativa Innovation Hub, Giza.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`scroll-smooth ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans bg-gray-50 text-gray-900 min-h-screen flex flex-col antialiased selection:bg-teal-500/20 selection:text-[#0f2744]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
