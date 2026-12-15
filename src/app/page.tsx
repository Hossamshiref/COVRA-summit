import Link from "next/link";

export const dynamic = "force-dynamic";
export const revalidate = 0;
import { Countdown } from "@/components/Countdown";
import {
  Calendar,
  MapPin,
  Clock,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Rocket,
  Users,
  TrendingUp,
  ExternalLink,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";

const MAPS_URL = "https://maps.app.goo.gl/5X8kghvh6QyU7oDJ8";
const MAPS_EMBED =
  "https://www.google.com/maps?q=Creativa+Innovation+Hub+Giza+Dokki&output=embed";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

async function getSpeakers() {
  const { data } = await supabase
    .from("speakers")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  return data || [];
}

async function getSponsors() {
  const { data } = await supabase
    .from("sponsors")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  return data || [];
}

export default async function HomePage() {
  const speakers = await getSpeakers();
  const sponsors = await getSponsors();

  return (
    <div className="bg-white text-gray-900">
      {/* Hero */}
      <section className="relative bg-[#0f2744] text-white overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-teal-500/15 via-transparent to-transparent" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-24 md:pt-28 md:pb-32">
          <div className="text-center max-w-4xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-medium text-teal-300 mb-8 animate-[fadeIn_0.6s_ease-out]">
              30 January 2027 · Creativa Innovation Hub, Giza
            </div>
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight mb-6">
              COVRA Summit
            </h1>
            <p className="text-xl sm:text-2xl text-blue-100 font-light mb-4">
              Technology · Business · Entrepreneurship
            </p>
            <p className="text-base text-blue-200/85 max-w-2xl mx-auto mb-10 leading-relaxed">
              A full-day summit for builders, founders, and professionals —
              practical talks on startups, growth, personal branding, and the
              technology shaping modern business.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
              <Link
                href="/register"
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0f2744] font-semibold text-base transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20"
              >
                Register Now
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                href="/sponsor"
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/25 text-white font-medium text-base transition-all"
              >
                Be a Sponsor
              </Link>
            </div>
            <Countdown />
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="relative -mt-12 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { value: "+10", label: "Sessions" },
              { value: "1 Day", label: "Full program" },
              { value: "+50", label: "Speakers" },
            ].map((s) => (
              <div
                key={s.label}
                className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 text-center hover:shadow-md transition-shadow duration-300"
              >
                <div className="text-4xl font-bold text-[#0f2744] mb-1">{s.value}</div>
                <div className="text-sm font-medium text-gray-500 uppercase tracking-wide">
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About */}
      <section id="about" className="py-24 scroll-mt-20 animate-fade-up">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-teal-600 mb-4">
                <Lightbulb className="w-4 h-4" />
                ABOUT THE SUMMIT
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-6 leading-tight">
                Where technology meets business and entrepreneurship
              </h2>
              <p className="text-lg text-gray-600 leading-relaxed mb-8">
                COVRA Summit brings together founders, operators, and ambitious
                professionals for one focused day of conversations that matter —
                from building products and brands to growing companies and
                navigating opportunity in the region.
              </p>
              <ul className="space-y-4">
                {[
                  "Technology trends that impact real businesses",
                  "Entrepreneurship, startups, and practical growth lessons",
                  "Personal branding, identity, and how teams tell their story",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-teal-500 mt-0.5 shrink-0" />
                    <span className="text-gray-700">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-gray-50 rounded-2xl border border-gray-200 p-8 hover:border-teal-200/60 transition-colors duration-300">
              <h3 className="text-lg font-semibold text-gray-900 mb-6">Event details</h3>
              <div className="space-y-5">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-[#0f2744]/5 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5 text-[#0f2744]" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">30 January 2027</div>
                    <div className="text-sm text-gray-500">Full day program</div>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-[#0f2744]/5 flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5 text-[#0f2744]" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">Creativa Innovation Hub</div>
                    <div className="text-sm text-gray-500">Dokki, Giza, Egypt</div>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-[#0f2744]/5 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-[#0f2744]" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">10:00 AM – 6:00 PM</div>
                    <div className="text-sm text-gray-500">Cairo time (Egypt)</div>
                  </div>
                </div>
              </div>
              <Link
                href="/register"
                className="mt-8 w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#0f2744] hover:bg-[#1a3a5c] text-white font-semibold text-sm transition-all hover:scale-[1.01]"
              >
                Secure your seat — 650 EGP
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Themes */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <div className="text-sm font-semibold text-teal-600 mb-3">WHAT YOU&apos;LL EXPLORE</div>
            <h2 className="text-3xl font-bold text-gray-900">Three pillars. One day.</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: Rocket,
                title: "Entrepreneurship",
                text: "Building startups, scaling teams, and lessons from people who shipped.",
              },
              {
                icon: TrendingUp,
                title: "Business & growth",
                text: "Strategy, investment conversations, and how modern companies grow.",
              },
              {
                icon: Users,
                title: "Identity & branding",
                text: "Personal brand, company story, and how presence shapes opportunity.",
              },
            ].map((card) => (
              <div
                key={card.title}
                className="bg-white rounded-2xl border border-gray-200 p-8 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300"
              >
                <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-5">
                  <card.icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{card.title}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{card.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Speakers — hidden until admin adds at least one */}
      {speakers.length > 0 && (
      <section id="speakers" className="py-24 scroll-mt-20 animate-fade-up">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="text-sm font-semibold text-teal-600 mb-3">SPEAKERS</div>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
              Voices from the field
            </h2>
            <p className="text-lg text-gray-600">
              Practitioners and leaders sharing real experience — not theory alone.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {speakers.map((speaker: {
                id: string;
                name: string;
                title?: string;
                company?: string;
                bio?: string;
                image_url?: string;
                badge?: string;
              }) => (
                <div
                  key={speaker.id}
                  className="bg-white rounded-2xl border border-gray-200 overflow-hidden hover:shadow-md transition-all duration-300 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/5] relative overflow-hidden bg-gray-100">
                    {speaker.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={speaker.image_url}
                        alt={speaker.name}
                        className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">
                        Photo soon
                      </div>
                    )}
                    {speaker.badge && (
                      <div className="absolute top-3 left-3">
                        <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-[#0f2744] text-white">
                          {speaker.badge}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="font-semibold text-gray-900">{speaker.name}</div>
                    <div className="text-sm text-teal-700/90 mt-0.5 font-medium">
                      {[speaker.title, speaker.company].filter(Boolean).join(" · ")}
                    </div>
                    {speaker.bio && (
                      <p className="text-xs text-gray-500 mt-2 leading-relaxed line-clamp-3">
                        {speaker.bio}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
        </div>
      </section>
      )}

      {/* Partners — hidden until at least one sponsor */}
      {sponsors.length > 0 && (
      <section id="sponsors" className="py-24 bg-gray-50 scroll-mt-20 animate-fade-up">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <div className="text-sm font-semibold text-teal-600 mb-3">PARTNERS</div>
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Supporting the summit</h2>
            <p className="text-gray-600 text-sm">
              Interested in partnering?{" "}
              <Link href="/sponsor" className="text-teal-700 font-medium underline">
                Be a sponsor
              </Link>
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-12">
              {sponsors.map((s: { id: string; name: string; logo_url?: string; website_url?: string }) => {
                const inner = s.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.logo_url} alt={s.name} className="h-10 md:h-12 object-contain opacity-80 hover:opacity-100 transition-opacity" />
                ) : (
                  <span className="text-sm font-semibold text-gray-500">{s.name}</span>
                );
                return s.website_url ? (
                  <a key={s.id} href={s.website_url} target="_blank" rel="noreferrer" className="block">
                    {inner}
                  </a>
                ) : (
                  <div key={s.id}>{inner}</div>
                );
              })}
            </div>
        </div>
      </section>
      )}

      {/* Venue */}
      <section id="venue" className="py-24 scroll-mt-20 animate-fade-up">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0f2744] mb-2">Venue</h2>
            <p className="text-gray-600">Our location and how you can get here</p>
          </div>

          <div className="rounded-2xl border border-gray-200 overflow-hidden bg-white shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-2">
              <div className="p-6 sm:p-8 space-y-6 order-2 lg:order-1">
                <div className="rounded-xl overflow-hidden border border-gray-100 bg-gray-100 aspect-[16/10]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/venue.jpg"
                    alt="Creativa Innovation Hub — Giza"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
                    Address
                  </h3>
                  <p className="font-semibold text-gray-900">Creativa Innovation Hub — Giza</p>
                  <p className="text-sm text-gray-600 mt-1 leading-relaxed">
                    Dokki, Giza Governorate
                    <br />
                    Egypt
                  </p>
                </div>

                <a
                  href={MAPS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0f2744] font-bold text-sm transition-all hover:scale-[1.02] shadow-md shadow-teal-500/20"
                >
                  GET DIRECTIONS
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>

              <div className="min-h-[320px] lg:min-h-full order-1 lg:order-2 relative">
                <iframe
                  title="Creativa Innovation Hub Giza map"
                  src={MAPS_EMBED}
                  className="absolute inset-0 w-full h-full border-0 grayscale-[20%]"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-[#0f2744] text-white">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to join?</h2>
          <p className="text-blue-200 mb-8">
            One ticket. Full access. 30 January 2027 at Creativa Giza.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/register"
              className="px-8 py-3.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0f2744] font-semibold transition-all"
            >
              Get tickets — 650 EGP
            </Link>
            <Link
              href="/my-tickets"
              className="px-8 py-3.5 rounded-xl border border-white/25 hover:bg-white/10 font-medium transition-all"
            >
              Find my tickets
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
