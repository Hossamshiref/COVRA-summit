"use client";
import { createContext, useState, useEffect, useContext } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { calendarURL, summit } from "@/lib/event";
const Lang = createContext(false);
export function useText() {
  const ar = useContext(Lang);
  return (en: string, arabic: string) => (ar ? arabic : en);
}
export function Calendar() {
  const t = useText();
  return (
    <div className="flex gap-3 flex-wrap text-sm font-semibold">
      <a
        className="underline"
        href={calendarURL}
        target="_blank"
        rel="noreferrer"
      >
        {t("Google Calendar", "تقويم جوجل")}
      </a>
      <a className="underline" href="/calendar.ics" download>
        {t("Apple Calendar · ICS", "تقويم آبل · ICS")}
      </a>
    </div>
  );
}
export function Help({ refCode = "" }: { refCode?: string }) {
  const t = useText();
  return (
    <a
      className="text-teal-800 underline font-semibold"
      target="_blank"
      rel="noreferrer"
      href={
        "https://wa.me/" +
        summit.phone.slice(1) +
        "?text=" +
        encodeURIComponent(
          t("Help with COVRA Summit ", "محتاج مساعدة في حجز COVRA ") + refCode,
        )
      }
    >
      {t("WhatsApp support", "تواصل معانا على واتساب")}
    </a>
  );
}
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const internal = /^\/(admin|staff)/.test(path);
  const [arabic, set] = useState(false);
  useEffect(() => {
    try {
      set(localStorage.getItem("cv-lang") === "ar");
    } catch {}
  }, []);
  const ar = arabic && !internal;
  useEffect(() => {
    const stage = (
      {
        "/": "home",
        "/register": "register",
        "/checkout": "checkout",
      } as Record<string, string>
    )[path];
    if (!stage || navigator.doNotTrack === "1") return;
    const report = (step: string) => {
      navigator.sendBeacon?.("/api/count", step);
    };
    report(stage);
    const error = () => report("error");
    window.addEventListener("error", error);
    return () => window.removeEventListener("error", error);
  }, [path]);
  useEffect(() => {
    document.documentElement.lang = ar ? "ar" : "en";
    document.documentElement.dir = ar ? "rtl" : "ltr";
  }, [ar]);
  if (internal) return <main className="flex-1 min-h-screen">{children}</main>;
  return (
    <Lang.Provider value={ar}>
      <header className="bg-white border-b no-print">
        <nav className="cv-wrap h-[74px] flex items-center gap-4 sm:gap-7 font-semibold text-sm">
          <Link href="/" className="me-auto">
            <img
              alt="COVRA"
              src="/media/logo-full.png"
              className="w-[108px] sm:w-[142px] h-11 object-contain"
            />
          </Link>
          <Link href="/my-tickets">{ar ? "تذاكري" : "My tickets"}</Link>
          <button
            onClick={() => {
              set(!ar);
              try {
                localStorage.setItem("cv-lang", ar ? "en" : "ar");
              } catch {}
            }}
            className="rounded-full border px-3 py-2"
          >
            {ar ? "EN" : "عربي"}
          </button>
          {path === "/" && (
            <Link className="cv-btn max-sm:!hidden" href="/register">
              {ar ? "احجز دلوقتي" : "Book now"}
            </Link>
          )}
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="bg-white border-t no-print">
        <div className="cv-wrap py-9 flex items-center gap-x-5 gap-y-4 flex-wrap text-sm">
          <strong className="me-auto">© COVRA Summit 2027</strong>
          {[
            ["about", "About", "عن القمة"],
            ["sponsor", "Partner with us", "كن شريكًا"],
            ["privacy", "Privacy", "الخصوصية"],
            ["refund", "Refunds", "الاسترداد"],
            ["shipping", "Delivery", "التسليم"],
            ["contact", "Contact", "تواصل معنا"],
          ].map(([url, en, arab]) => (
            <Link key={url} href={"/" + url}>
              {ar ? arab : en}
            </Link>
          ))}
          <a href={"tel:" + summit.phone} dir="ltr">
            010 2946 5591
          </a>
        </div>
      </footer>
      {path === "/" && (
        <>
          <div className="h-20 sm:hidden" />
          <div className="fixed bottom-0 inset-x-0 bg-white border-t px-4 py-3 sm:hidden z-20">
            <Link className="cv-btn w-full" href="/register">
              {ar ? "احجز تذكرتك · ٦٥٠ جنيه" : "Book your pass · EGP 650"}
            </Link>
          </div>
        </>
      )}
    </Lang.Provider>
  );
}
