"use client";
import { useSchedule } from "@/components/Schedule";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  MapPin,
  CalendarDays,
  Clock,
  Bookmark,
  ArrowRight,
  Copy,
  Check,
  Navigation,
  MessagesSquare,
  Lightbulb,
  MapPinned,
  Search,
} from "lucide-react";
import { Calendar, useText } from "./AppShell";
import { Session, venue } from "@/lib/event";
import { Countdown } from "./Countdown";
type Person = {
  name: string;
  role: string;
  bio?: string;
  image_url?: string;
  badge?: string;
};
type Partner = {
  name: string;
  tier?: string;
  website_url?: string;
  image_url?: string;
};
const safe = (url?: string) =>
  url?.startsWith("https://") || (url?.startsWith("/") && !url.startsWith("//"))
    ? url
    : undefined;
export default function Home({
  agenda,
  poster,
  speakers,
  sponsors,
}: {
  agenda: Session[];
  poster: string | null;
  speakers: Person[];
  sponsors: Partner[];
}) {
  const schedule = useSchedule();
  const t = useText();
  const name = t(venue.name, venue.nameAr);
  const address = t(venue.address, venue.addressAr);
  const program = !!(agenda.length || poster);

  const [saved, save] = useState<string[]>([]);
  const [search, query] = useState("");
  const [mine, filter] = useState(false);
  const matches = agenda.filter(
    (a) =>
      (!mine || saved.includes(a.time + a.title)) &&
      [a.title, a.titleAr, a.details, a.detailsAr, a.speaker, a.time]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const savedCount = agenda.filter((a) =>
    saved.includes(a.time + a.title),
  ).length;
  const [copied, copy] = useState(false);
  const [now, clock] = useState(0);
  const [active, change] = useState(0);
  useEffect(() => {
    const timer = () => clock(Date.now());
    timer();
    const id = setInterval(timer, 30000);
    try {
      const v = JSON.parse(localStorage.getItem("cv-program-2027") || "[]");
      if (Array.isArray(v)) save(v);
    } catch {}
    return () => clearInterval(id);
  }, []);
  function pin(k: string) {
    const next = saved.includes(k)
      ? saved.filter((x) => x !== k)
      : [...saved, k];
    save(next);
    try {
      localStorage.setItem("cv-program-2027", JSON.stringify(next));
    } catch {}
  }
  const day = now >= Date.parse("2027-01-30T00:00:00+02:00"),
    ended = now >= Date.parse(schedule.endISO);
  const names = [
    t("Founders", "المؤسسون"),
    t("Tech teams", "فرق التكنولوجيا"),
    t("Business leaders", "قادة الأعمال"),
  ];
  const reasons = [
    t(
      "Find out how founders tested an idea before investing months in a product.",
      "اعرف إزاي المؤسسين اختبروا فكرتهم قبل ما يستثمروا شهور في تطويرها.",
    ),
    t(
      "Talk to engineers about the decisions that took their product from prototype to launch.",
      "اسأل المهندسين عن القرارات اللي نقلت المنتج من نموذج أولي للإطلاق.",
    ),
    t(
      "Compare notes on reaching new customers and choosing a business partner.",
      "اتبادل خبرات عن الوصول لعملاء جدد واختيار شريك مناسب.",
    ),
  ];
  const prompts = [
    t("What convinced your first customer?", "إيه اللي أقنع أول عميل؟"),
    t(
      "What did you leave out of the first release?",
      "إيه اللي استبعدتوه من أول إصدار؟",
    ),
    t("How did you choose your first market?", "إزاي اخترتوا أول سوق؟"),
  ];
  return (
    <>
      <section className="lab-hero">
        <div className="lab-art">
          <Image
            fill
            priority
            sizes="(max-width: 760px) 100vw, (max-width: 1023px) 67vw, 61vw"
            src={venue.photo}
            className="object-cover"
            alt={name}
          />
        </div>
        <div className="lab-rings" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} style={{ inset: i * 12 }} />
          ))}
        </div>
        <div className="cv-wrap lab-top">
          <div className="lab-date">
            <CalendarDays size={18} />
            {t("30 JANUARY 2027", "٣٠ يناير ٢٠٢٧")} <span />{" "}
            {t(venue.district, venue.districtAr)}
          </div>
          <h1 dir="ltr" className="cv-brand">
            COVRA
            <br />
            <em>Summit</em>
            <sup>’27</sup>
          </h1>
          <p>
            {ended
              ? t(
                  "Thank you for joining us in Cairo.",
                  "شكرًا لحضوركم معانا في القاهرة.",
                )
              : day
                ? t(
                    `Doors open at ${schedule.doors}. Have your QR ready.`,
                    `الدخول الساعة ${schedule.doorsAr}. جهّز كود تذكرتك.`,
                  )
                : t(
                    "Meet the founders, engineers and business leaders building Egypt’s next generation of companies.",
                    "قابل مؤسسين ومهندسين وقادة أعمال بيبنوا الجيل الجاي من الشركات في مصر.",
                  )}
          </p>
          <div className="flex items-center flex-wrap gap-5 mt-7">
            <Link
              className="cv-btn lab-primary"
              href={day ? "/my-tickets" : "/register"}
            >
              {day
                ? t("Open my ticket", "افتح تذكرتي")
                : t("Get your pass · EGP 650", "احجز تذكرتك · ٦٥٠ جنيه")}{" "}
              <ArrowUpRight size={20} />
            </Link>
            <a
              className="lab-more"
              href={program ? "#agenda" : day ? "#venue" : "#people"}
            >
              {program
                ? t("Explore agenda", "شوف الأجندة")
                : day
                  ? t("Directions", "الاتجاهات")
                  : t("Explore the summit", "اكتشف القمة")}{" "}
              ↓
            </a>
          </div>
        </div>
        <a className="lab-location" href="#venue">
          <MapPin size={18} />
          {name}
          <ArrowUpRight size={16} />
        </a>
        <div className="lab-clock">
          <div className="cv-wrap">
            <Countdown />
            <div className="lab-times">
              <Clock size={22} />
              <div>
                <strong>
                  {t(
                    `Doors ${schedule.doors} · Starts ${schedule.start}`,
                    `الدخول ${schedule.doorsAr} · البداية ${schedule.startAr}`,
                  )}
                </strong>
                <small>
                  {t("Saturday · Cairo time", "السبت · بتوقيت القاهرة")}
                </small>
              </div>
            </div>
          </div>
        </div>
      </section>
      <div className="cv-wrap lab-body">
        <section id="people">
          <p className="lab-kicker">{t("Why attend", "ليه تحضر؟")}</p>
          <h2>{t("Who you’ll meet", "مين هتقابل؟")}</h2>
          <div className="lab-people">
            <div>
              {names.map((name, i) => (
                <button
                  key={i}
                  aria-pressed={active === i}
                  onClick={() => change(i)}
                >
                  <small>0{i + 1}</small>
                  {name}
                  <ArrowRight size={22} />
                </button>
              ))}
            </div>
            <article aria-live="polite">
              <p>{reasons[active]}</p>
              <small>{t("Start the conversation", "ابدأ الحوار")}</small>
              <blockquote>“{prompts[active]}”</blockquote>
            </article>
          </div>
        </section>
        <section className="summit-highlights">
          <p className="lab-kicker">{t("The experience", "تجربة القمة")}</p>
          <h2>{t("Make the day yours", "خطّط ليومك")}</h2>
          <div>
            {(
              [
                [
                  Lightbulb,
                  t("Follow an idea", "من الفكرة للإطلاق"),
                  t(
                    "Ask founders how they chose a problem, tested demand and found their first customers.",
                    "اسأل المؤسسين إزاي اختاروا مشكلة واختبروا الطلب ووصلوا لأول عميل.",
                  ),
                  program ? "#agenda" : "#people",
                  program
                    ? t("Explore sessions", "شوف الجلسات")
                    : t("Meet the community", "شوف مين هتقابل"),
                ],
                [
                  MessagesSquare,
                  t("Start a conversation", "ابدأ حوار"),
                  t(
                    "Bring one question from the project you’re working on. Compare approaches with engineers and business leaders.",
                    "جهّز سؤال من مشروعك الحالي، وقارن حلولك بأفكار مهندسين وقادة أعمال.",
                  ),
                  speakers.length ? "#speakers" : "#people",
                  speakers.length
                    ? t("Meet the speakers", "اعرف المتحدثين")
                    : t("Find a question", "اختار سؤال"),
                ],
                [
                  MapPinned,
                  t("Plan your arrival", "جهّز لوصولك"),
                  t(
                    "Save the date, check the palace location and keep your QR ready to show at the gate.",
                    "احفظ الميعاد وحدد طريقك للقصر وجهّز كود تذكرتك عند البوابة.",
                  ),
                  "#venue",
                  t("Plan the route", "حدد طريقك"),
                ],
              ] as const
            ).map(([Icon, title, body, url, link]) => (
              <article key={title}>
                <Icon size={26} />
                <h3>{title}</h3>
                <p>{body}</p>
                <a href={url}>
                  {link} <ArrowUpRight size={16} />
                </a>
              </article>
            ))}
          </div>
        </section>
        {!!speakers.length && (
          <section id="speakers">
            <h2 className="cv-title">{t("Speakers", "المتحدثون")}</h2>
            <div className="grid gap-5 sm:grid-cols-3 lg:grid-cols-4 mt-6">
              {speakers.map((s, i) => (
                <article key={i} className="speaker-feature">
                  {safe(s.image_url) ? (
                    <img
                      src={safe(s.image_url)}
                      alt=""
                      loading="lazy"
                      className="aspect-square object-cover w-full"
                      width="360"
                      height="360"
                      decoding="async"
                    />
                  ) : (
                    <div aria-hidden="true" className="speaker-initial">
                      {s.name.trim().slice(0, 1)}
                    </div>
                  )}
                  <h3 className="text-xl font-bold">{s.name}</h3>
                  <p>{s.role}</p>
                  {s.bio && (
                    <details className="text-sm">
                      <summary className="cursor-pointer font-bold text-teal-800">
                        {t("Biography", "نبذة")}
                      </summary>
                      {s.bio}
                    </details>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}
        {program && (
          <section id="agenda" className="cv-stack schedule-list">
            <h2 className="cv-title">
              {t("Agenda · Cairo time", "الأجندة بتوقيت القاهرة")}
            </h2>
            {poster && (
              <img
                loading="lazy"
                decoding="async"
                className="mx-auto max-w-full"
                alt={t("Summit agenda", "جدول القمة")}
                src={poster}
              />
            )}
            {!!agenda.length && (
              <div className="flex gap-3 flex-wrap items-center">
                <label className="agenda-query">
                  <Search size={17} />
                  <input
                    type="search"
                    aria-label={t("Search sessions", "دور في الجلسات")}
                    placeholder={t("Session or speaker", "الجلسة أو المتحدث")}
                    value={search}
                    onChange={(e) => query(e.target.value)}
                  />
                </label>
                <button
                  className="cv-alt"
                  aria-pressed={mine}
                  onClick={() => filter(!mine)}
                >
                  {mine
                    ? t("Show all sessions", "كل الجلسات")
                    : t("My saved sessions", "جلساتي المحفوظة")}
                </button>
                <span className="text-sm">
                  {savedCount} ·{" "}
                  {t("Saved on this device", "محفوظة على الجهاز ده")}
                </span>
              </div>
            )}
            {mine && !agenda.some((a) => saved.includes(a.time + a.title)) && (
              <p>
                {t(
                  "Bookmark a session to see it here.",
                  "احفظ جلسة عشان تظهر هنا.",
                )}
              </p>
            )}
            {search.trim() && !matches.length && (
              <button
                onClick={() => query("")}
                className="text-teal-800 underline"
              >
                {t("No matches · Clear search", "مفيش نتائج · امسح البحث")}
              </button>
            )}
            {matches.map((a, i) => (
              <article
                className="agenda-slot"
                data-pinned={saved.includes(a.time + a.title)}
                key={a.time + a.title + i}
              >
                <time dir="ltr" className="font-bold text-teal-700">
                  {a.time}
                </time>
                <div>
                  <h3 className="font-bold text-lg">
                    {t(a.title, a.titleAr || a.title)}
                  </h3>
                  {a.speaker}
                  <p>{t(a.details || "", a.detailsAr || a.details || "")}</p>
                </div>
                <button
                  aria-label={t("Save session", "احفظ الجلسة")}
                  className="ms-auto self-start text-teal-800 p-2"
                  aria-pressed={saved.includes(a.time + a.title)}
                  onClick={() => pin(a.time + a.title)}
                >
                  <Bookmark
                    fill={
                      saved.includes(a.time + a.title) ? "currentColor" : "none"
                    }
                  />
                </button>
              </article>
            ))}
          </section>
        )}
        <section className="lab-trip" id="venue">
          <div className="trip-photo">
            <Image
              fill
              alt={name}
              src={venue.photo}
              sizes="(max-width: 760px) 94vw, 520px"
              className="object-cover"
            />
          </div>
          <div>
            <p className="lab-kicker">{t("Getting there", "الوصول للمكان")}</p>
            <h2>{name}</h2>
            <p className="mb-3 font-semibold">
              {t(
                `${venue.street}, ${venue.district} · Opposite Baron Empain Palace`,
                `${venue.streetAr}، ${venue.districtAr} · مقابل قصر البارون`,
              )}
            </p>
            <p>
              {t(
                `Saturday, 30 January · Doors open at ${schedule.doors}. The summit runs from ${schedule.start} to ${schedule.end}, Cairo time.`,
                `السبت ٣٠ يناير · الدخول ${schedule.doorsAr}. القمة من ${schedule.startAr} لـ${schedule.endAr} بتوقيت القاهرة.`,
              )}
            </p>
            <div className="flex gap-3 flex-wrap my-5">
              <a
                className="cv-btn"
                href={venue.map}
                target="_blank"
                rel="noreferrer"
              >
                <Navigation size={16} />
                {t("Directions", "الاتجاهات")}
              </a>
              <a
                className="cv-alt"
                target="_blank"
                rel="noreferrer"
                href={
                  "https://maps.apple.com/?daddr=" +
                  venue.latitude +
                  "," +
                  venue.longitude
                }
              >
                {t("Apple Maps", "خرائط آبل")}
              </a>
              <button
                className="cv-alt"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(address);
                    copy(true);
                  } catch {
                    window.prompt(t("Copy address", "انسخ العنوان"), address);
                  }
                }}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied
                  ? t("Copied", "تم النسخ")
                  : t("Copy address", "انسخ العنوان")}
              </button>
            </div>
            <Calendar />
          </div>
        </section>
        {!day && (
          <section id="passes" className="lab-pass">
            <div>
              <span className="pass-stamp" dir="ltr">
                COVRA SUMMIT / 30 JAN 2027
              </span>
              <strong>{t("General admission", "تذكرة دخول")}</strong>
              <p>
                {t(
                  "Full-day access for one guest. After confirmation, open the private link in your email to save your QR.",
                  "دخول يوم كامل لشخص واحد. بعد تأكيد الحجز هنرسل لك رابط خاص لفتح التذكرة وحفظ كود الدخول.",
                )}
              </p>
            </div>
            <div>
              <b>{t("EGP 650", "٦٥٠ جنيه")}</b>
              <span className="text-sm font-semibold">
                {t("Final price per guest", "السعر النهائي للفرد")}
              </span>
              <Link className="lab-primary cv-btn" href="/register">
                {t("Book now", "احجز دلوقتي")}
                <ArrowUpRight size={17} />
              </Link>
            </div>
          </section>
        )}
        {!!sponsors.length && (
          <section id="sponsors">
            <h2 className="cv-title">{t("Our partners", "شركاؤنا")}</h2>
            <div className="flex flex-wrap gap-5 mt-5">
              {sponsors.map((s, i) => (
                <a
                  key={i}
                  href={safe(s.website_url)}
                  rel="noreferrer"
                  target="_blank"
                  className="cv-panel text-center font-bold"
                >
                  {safe(s.image_url) && (
                    <img
                      loading="lazy"
                      src={safe(s.image_url)}
                      alt=""
                      className="w-40 h-20 object-contain"
                    />
                  )}
                  {s.name}
                  <p className="text-sm font-normal">{s.tier}</p>
                </a>
              ))}
            </div>
          </section>
        )}
        {!day && (
          <section className="sponsor-call">
            <div>
              <p className="lab-kicker">{t("Partnerships", "الشراكات")}</p>
              <h2>{t("Partner with COVRA", "شارك في رعاية القمة")}</h2>
              <p>
                {t(
                  "Tell us about your brand and who you’d like to meet at the summit.",
                  "عرّفنا بشركتك ومين حابب تقابله في القمة.",
                )}
              </p>
            </div>
            <Link href="/sponsor" className="cv-btn">
              {t("Be a Sponsor", "كن راعيًا")}
              <ArrowUpRight size={18} />
            </Link>
          </section>
        )}
      </div>
    </>
  );
}
