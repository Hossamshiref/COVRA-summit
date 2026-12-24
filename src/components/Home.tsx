"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, MapPin, CalendarDays, Clock } from "lucide-react";
import { Calendar, useText, Help } from "./AppShell";
import { Session, summit } from "@/lib/event";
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
  const t = useText();
  const program = !!(agenda.length || poster);
  return (
    <>
      <section className="summit-hero bg-[#0d2744] text-white">
        <div className="cv-wrap relative grid lg:grid-cols-[1fr_1.04fr] gap-7 lg:gap-14 py-8 lg:py-20 items-center">
          <div className="cv-stack !gap-5 lg:!gap-6">
            <div className="flex items-center gap-2 font-semibold text-teal-200">
              <CalendarDays size={19} />
              {t("Saturday, 30 January 2027", "السبت ٣٠ يناير ٢٠٢٧")}
            </div>
            <h1
              dir="ltr"
              className="cv-brand text-[clamp(3.6rem,8vw,6.7rem)] tracking-[-.055em] font-extrabold leading-[.98]"
            >
              COVRA
              <br />
              <span className="text-[#64e7cc]">Summit</span>
            </h1>
            <p className="text-base sm:text-xl text-slate-100 leading-relaxed max-w-[47ch]">
              {t(
                "One day in Dokki with Egypt’s founders, engineers and business leaders. Bring your questions about building a product and finding your first customers.",
                "يوم في الدقي مع مؤسسين ومهندسين وقادة أعمال من مصر. اسألهم إزاي بنوا منتجاتهم ووصلوا لأول عميل.",
              )}
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <span className="sm:hidden text-teal-200 font-semibold text-sm">
                {t(
                  "Doors 9 AM · Starts 10 AM",
                  "الدخول ٩ صباحًا · البداية ١٠ صباحًا",
                )}
              </span>
              <Link
                className="cv-btn max-sm:!hidden !bg-[#64e7cc] !text-[#0d2744]"
                href="/register"
              >
                {t("Get your pass · EGP 650", "احجز تذكرتك · ٦٥٠ جنيه")}{" "}
                <ArrowUpRight size={20} />
              </Link>
              {program && (
                <a href="#agenda" className="underline">
                  {t("Explore agenda", "شوف الأجندة")}
                </a>
              )}
            </div>
          </div>
          <div
            id="venue"
            className="rounded-3xl overflow-hidden bg-white text-[#0d2744] shadow-2xl"
          >
            <div className="aspect-[1.5] relative">
              <Image
                fill
                priority
                sizes="(max-width:1024px) 95vw, 550px"
                src="/venue.jpg"
                alt={summit.venue}
                className="object-cover"
              />
            </div>
            <div className="p-5 sm:p-7 cv-stack text-sm">
              <a
                href={summit.map}
                className="flex items-center gap-2 font-bold underline"
                target="_blank"
                rel="noreferrer"
              >
                <MapPin size={19} className="shrink-0 text-teal-700" />
                {t(
                  summit.venue,
                  "مركز إبداع مصر الرقمية كريتيفا، الدقي، الجيزة",
                )}
              </a>
              <p className="flex gap-2 items-center">
                <Clock size={19} />
                {t(
                  "Doors 9 AM · Summit 10 AM – 6 PM · Cairo time",
                  "الدخول ٩ صباحًا · القمة من ١٠ صباحًا لـ٦ مساءً بتوقيت القاهرة",
                )}
              </p>
              <Calendar />
            </div>
          </div>
        </div>
      </section>
      <div className="cv-wrap py-14 space-y-16">
        <section>
          <h2 className="cv-title">{t("Who you’ll meet", "مين هتقابل؟")}</h2>
          <div className="grid sm:grid-cols-3 gap-4 mt-6">
            {[
              [
                t("Founders", "مؤسسين"),
                t(
                  "Compare notes on finding the right customer and testing an idea.",
                  "ناقش إزاي تلاقي أول عميل وتختبر فكرتك.",
                ),
              ],
              [
                t("Tech teams", "فرق تقنية"),
                t(
                  "Ask engineers how they turn a prototype into a working product.",
                  "اسأل المهندسين عن تحويل النموذج الأولي لمنتج حقيقي.",
                ),
              ],
              [
                t("Business professionals", "متخصصين في الأعمال"),
                t(
                  "Talk about reaching new markets and finding the right partners.",
                  "اتكلم عن الوصول لأسواق جديدة واختيار الشركاء.",
                ),
              ],
            ].map(([title, body], i) => (
              <div key={i} className="cv-panel cv-stack">
                <span className="text-teal-700 font-bold">0{i + 1}</span>
                <h3 className="text-xl font-bold">{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
        </section>
        {!!speakers.length && (
          <section id="speakers">
            <h2 className="cv-title">{t("Speakers", "المتحدثون")}</h2>
            <div className="grid gap-5 sm:grid-cols-3 lg:grid-cols-4 mt-6">
              {speakers.map((s, i) => (
                <article key={i} className="cv-panel cv-stack">
                  {safe(s.image_url) && (
                    <img
                      src={safe(s.image_url)}
                      alt=""
                      loading="lazy"
                      className="aspect-square rounded-xl object-cover"
                    />
                  )}
                  <h3 className="text-xl font-bold">{s.name}</h3>
                  <p>{s.role}</p>
                  {s.bio && (
                    <details>
                      <summary>{t("Biography", "نبذة")}</summary>
                      {s.bio}
                    </details>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}
        {program && (
          <section id="agenda" className="cv-stack">
            <h2 className="cv-title">
              {t("Agenda · Cairo time", "الأجندة بتوقيت القاهرة")}
            </h2>
            {poster && (
              <img
                className="mx-auto max-w-full"
                alt={t("Summit agenda", "جدول القمة")}
                src={poster}
              />
            )}
            {agenda.map((a, i) => (
              <article className="cv-panel flex gap-5" key={i}>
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
              </article>
            ))}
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
        <section className="max-w-3xl mx-auto cv-stack">
          <h2 className="cv-title">{t("Before you book", "قبل ما تحجز")}</h2>
          {[
            [
              t("What does the pass cover?", "التذكرة بتشمل إيه؟"),
              t(
                "EGP 650 per person for the full day. Each guest receives a separate QR pass.",
                "٦٥٠ جنيه للفرد لليوم كله. لكل ضيف تذكرة منفصلة بكود QR.",
              ),
            ],
            [
              t("When will I get my pass?", "هستلم التذكرة إمتى؟"),
              t(
                "Upload your InstaPay receipt. We’ll review it within 1–2 hours and email your ticket. You can follow your order here too.",
                "ارفع إيصال إنستا باي. هنراجعه خلال ساعة لساعتين ونبعتلك التذكرة بالإيميل. تقدر تتابع الطلب من الموقع كمان.",
              ),
            ],
            [
              t("What do I show at the gate?", "أجيب إيه معايا؟"),
              t(
                "Save your ticket to your phone and show its QR at the door. Each code works once.",
                "احفظ التذكرة على موبايلك وورّي الكود عند الدخول. كل كود بيشتغل مرة واحدة.",
              ),
            ],
          ].map(([q, a]) => (
            <details className="cv-panel" key={q}>
              <summary className="font-bold cursor-pointer">{q}</summary>
              <p className="mt-3">{a}</p>
            </details>
          ))}
          <Help />
        </section>
      </div>
    </>
  );
}
