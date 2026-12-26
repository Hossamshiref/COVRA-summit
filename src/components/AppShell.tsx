"use client";
import Image from "next/image";
import { useSchedule } from "@/components/Schedule";
import { createContext, useState, useEffect, useContext } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { summit, venue } from "@/lib/event";
const Lang = createContext(false);
export function useText() {
  const ar = useContext(Lang);
  return (en: string, arabic: string) => (ar ? arabic : en);
}
export function Calendar() {
  const { calendarURL } = useSchedule();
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
      href={
        "mailto:" +
        summit.email +
        "?subject=" +
        encodeURIComponent(
          t("Help with COVRA Summit ", "محتاج مساعدة في حجز COVRA ") + refCode,
        )
      }
    >
      {t("Email support", "تواصل معانا بالإيميل")}
    </a>
  );
}
export function AppShell({ children }: { children: React.ReactNode }) {
  const clock = useSchedule();
  const path = usePathname();
  const internal = /^\/(admin|staff)/.test(path);
  const [arabic, set] = useState(false);
  useEffect(() => {
    try {
      set(localStorage.getItem("cv-lang") === "ar");
    } catch {}
  }, []);
  const [day, setDay] = useState(false);
  useEffect(() => {
    const update = () =>
      setDay(Date.now() >= Date.parse("2027-01-30T00:00:00+02:00"));
    update();
    const id = setInterval(update, 30000);
    return () => clearInterval(id);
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
      <header
        className={
          path === "/" ? "lab-header no-print" : "bg-white border-b no-print"
        }
      >
        <nav className="cv-wrap h-[74px] flex items-center gap-4 sm:gap-7 font-semibold text-sm">
          <Link href="/" className="me-auto">
            <img
              alt="COVRA"
              src={
                path === "/"
                  ? "/media/logo-full-white.png"
                  : "/media/logo-full.png"
              }
              className="w-[108px] sm:w-[142px] h-11 object-contain"
            />
          </Link>
          {path === "/" && (
            <>
              <a className="hidden md:block" href="#people">
                {ar ? "عن القمة" : "Overview"}
              </a>
              {!day && (
                <a className="hidden md:block" href="#passes">
                  {ar ? "التذاكر" : "Passes"}
                </a>
              )}
              <a href="#venue" className="hidden md:block hover:text-teal-700">
                {ar ? "المكان" : "Venue"}
              </a>
            </>
          )}
          <Link
            className="whitespace-nowrap hover:text-teal-700"
            href="/my-tickets"
          >
            {ar ? "تذاكري" : "My tickets"}
          </Link>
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
          {path === "/" && !day && (
            <Link className="cv-btn max-sm:!hidden" href="/register">
              {ar ? "احجز دلوقتي" : "Book now"}
            </Link>
          )}
        </nav>
      </header>
      <main className="flex-1">
        {path === "/register" || path === "/checkout" ? (
          <div className="cv-booking">
            <aside className="hidden lg:block lg:sticky lg:top-10 rounded-3xl overflow-hidden text-white bg-[#0d2744] shadow-xl">
              <Image
                sizes="400px"
                alt=""
                src={venue.photo}
                width={1122}
                height={1402}
                className="w-full h-auto aspect-[1.07] object-cover object-[50%_72%]"
              />
              <div className="p-7 space-y-5">
                <h2
                  dir="ltr"
                  className="cv-brand text-3xl tracking-tight font-extrabold"
                >
                  COVRA <span className="text-teal-200">Summit</span>
                </h2>
                <div className="space-y-2 text-sm">
                  <p className="font-bold text-teal-200">
                    {ar ? "السبت ٣٠ يناير ٢٠٢٧" : "Saturday, 30 January 2027"}
                  </p>
                  <p>
                    {ar
                      ? `الدخول ${clock.doorsAr} · البداية ${clock.startAr}`
                      : `Doors ${clock.doors} · Starts ${clock.start}`}
                  </p>
                  <a
                    className="underline block"
                    href={venue.map}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {ar ? venue.addressAr : venue.address}
                  </a>
                </div>
                <p className="border-t border-white/20 pt-5 text-sm leading-relaxed">
                  {ar
                    ? "التذكرة بتصدر بعد تأكيد Paymob. إيصال إنستا باي بيراجعه الفريق خلال ساعة لساعتين."
                    : "Paymob tickets are issued after confirmation. InstaPay receipts are reviewed within 1–2 hours."}
                </p>
              </div>
            </aside>
            {children}
          </div>
        ) : (
          children
        )}
      </main>
      <footer className="bg-white border-t no-print">
        <div className="cv-wrap py-9 flex items-center gap-x-5 gap-y-4 flex-wrap text-sm">
          <strong className="me-auto">© COVRA Summit 2027</strong>
          {[
            ["about", "About", "عن القمة"],
            ["sponsor", "Be a Sponsor", "كن راعيًا"],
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
          <div className="fixed bottom-0 inset-x-0 bg-white border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:hidden z-20">
            <Link
              className="cv-btn w-full"
              href={day ? "/my-tickets" : "/register"}
            >
              {day
                ? ar
                  ? "افتح تذكرتي"
                  : "Open my ticket"
                : ar
                  ? "احجز تذكرتك · ٦٥٠ جنيه"
                  : "Book your pass · EGP 650"}
            </Link>
          </div>
        </>
      )}
    </Lang.Provider>
  );
}
