"use client";
import { useSchedule } from "@/components/Schedule";
import { use, useRef, useState, useEffect } from "react";
import Link from "next/link";
import { Calendar, Help, useText } from "@/components/AppShell";
import { venue } from "@/lib/event";
import AttendanceCard, {
  loadArt,
  posterBase,
} from "@/components/AttendanceCard";
import { Maximize2, LockKeyhole, MapPin, Download } from "lucide-react";
type Pass = {
  id: string;
  name: string;
  qr: string;
  used: boolean;
  wallets: Record<string, boolean>;
};
export default function Ticket({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const large = useRef<HTMLDialogElement>(null);
  const [pass, set] = useState<Pass>(),
    [cancelled, cancel] = useState(false),
    [error, fail] = useState(false),
    [message, say] = useState("");
  const clock = useSchedule();
  const t = useText();
  useEffect(() => {
    fetch("/api/ticket/" + id, { cache: "no-store" })
      .then((r) => {
        if (r.status === 410) cancel(true);
        return r.ok ? r.json() : Promise.reject();
      })
      .then(set)
      .catch(() => fail(true));
  }, [id]);
  async function save(format: "png" | "pdf") {
    if (!pass) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1660;
      const [mark, img] = await Promise.all([
        loadArt("/media/logo-mark.svg"),
        loadArt(pass.qr),
        document.fonts.ready,
      ]);
      const { ctx: c, text } = posterBase(canvas, mark);
      text(pass.name, 261, 74, "#0b2c35");
      text(
        `30 JAN 2027    /    DOORS ${clock.doors}    /    START ${clock.start}`,
        354,
        34,
        "#0b2c35",
      );
      text(venue.name, 418, 42, "#0b2c35", 540, 750);
      text(`${venue.street}, ${venue.district}`, 470, 32, "#0b2c35", 540, 600);
      c.fillStyle = "#fff";
      c.beginPath();
      c.roundRect(93, 535, 894, 894, 54);
      c.fill();
      c.imageSmoothingEnabled = false;
      c.drawImage(
        img,
        Math.round(540 - img.naturalWidth / 2),
        Math.round(982 - img.naturalHeight / 2),
      );
      text(
        pass.used ? "CHECKED IN" : "ADMIT ONE    /    KEEP PRIVATE",
        1550,
        46,
        "#0b2c35",
      );
      const url = canvas.toDataURL();
      if (format === "pdf") {
        const { jsPDF } = await import("jspdf");
        const pdf = new jsPDF({ unit: "px", format: [1080, 1660] });
        pdf.addImage(url, "PNG", 0, 0, 1080, 1660);
        pdf.save("covra-pass.pdf");
        return;
      }
      const a = document.createElement("a");
      a.download = "covra-pass.png";
      a.href = url;
      a.click();
    } catch {
      say(
        t("Download failed. Try a screenshot.", "تعذر الحفظ. جرّب لقطة شاشة."),
      );
    }
  }
  async function resend() {
    const ok = await fetch("/api/ticket/send-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId: id }),
    })
      .then((r) => r.ok)
      .catch(() => false);
    say(
      ok
        ? t(
            "Sent to the address on this pass.",
            "بعتناها على الإيميل المسجل للتذكرة.",
          )
        : t("Please try later.", "حاول بعد شوية."),
    );
  }
  if (cancelled)
    return (
      <div className="cv-form">
        {t("This ticket has been cancelled.", "التذكرة دي اتلغت.")}
        <Help />
      </div>
    );
  if (!pass)
    return (
      <div className="cv-form">
        {error ? (
          <>
            <Link className="cv-btn" href="/my-tickets">
              {t("Get a new ticket link", "استرجع رابط التذكرة")}
            </Link>
            <Help />
          </>
        ) : (
          "…"
        )}
      </div>
    );
  return (
    <div className="mx-auto my-9 w-[min(92%,1024px)] grid gap-7 lg:grid-cols-2 items-start">
      <div className="cv-stack max-w-lg w-full mx-auto">
        <section className="entry-pass">
          <div className="entry-identity">
            <div className="entry-brand" dir="ltr">
              <img
                alt=""
                src="/media/logo-mark-white.svg"
                width="32"
                height="32"
              />{" "}
              COVRA Summit <span>30 JAN 2027</span>
            </div>
            <p className="entry-kind">{t("General admission", "دخول عام")}</p>
            <h1 dir="auto">{pass.name}</h1>
            <div className="entry-details">
              <a
                className="hover:underline"
                href={venue.map}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin className="inline me-1" size={15} />
                {t(venue.address, venue.addressAr)} ↗
              </a>
              <p>
                {t(
                  `Doors ${clock.doors} · Starts ${clock.start} · Cairo time`,
                  `الدخول ${clock.doorsAr} · البداية ${clock.startAr} بتوقيت القاهرة`,
                )}
              </p>
            </div>
          </div>
          <div className="entry-scan">
            <b className={pass.used ? "text-amber-900" : "text-teal-800"}>
              {pass.used
                ? t("Already checked in", "تم تسجيل الدخول")
                : t(
                    "Show at the gate · One entry",
                    "اعرض الكود على البوابة · دخول مرة واحدة",
                  )}
            </b>
            <button
              type="button"
              className="entry-enlarge"
              onClick={() => large.current?.showModal()}
            >
              <img alt="QR" src={pass.qr} width="264" height="264" />
              <span>
                <Maximize2 size={15} />
                {t("Enlarge QR", "كبّر الكود")}
              </span>
            </button>
            <p className="text-xs text-slate-600">
              <LockKeyhole size={13} className="inline me-1" />
              {t("Keep this QR private.", "احتفظ بالكود لنفسك.")}
            </p>
          </div>
        </section>
        <dialog
          ref={large}
          className="entry-dialog"
          aria-label={t("Gate pass", "تذكرة الدخول")}
        >
          <b dir="auto">{pass.name}</b>
          <img src={pass.qr} alt={t("Entry code", "كود الدخول")} />
          <p>
            {pass.used
              ? t("Already checked in", "تم تسجيل الدخول")
              : t("COVRA Summit · Admit one", "قمة كوفرا · دخول فرد واحد")}
          </p>
          <button
            type="button"
            className="cv-alt mt-3"
            onClick={() => large.current?.close()}
          >
            {t("Close", "إغلاق")}
          </button>
        </dialog>
        <div className="no-print cv-stack">
          <div className="grid grid-cols-2 gap-2">
            <button className="cv-btn" onClick={() => save("png")}>
              <Download className="hidden sm:block" size={18} />
              {t("Save", "احفظ")} PNG
            </button>
            <button className="cv-btn" onClick={() => save("pdf")}>
              <Download className="hidden sm:block" size={18} />
              {t("Save", "احفظ")} PDF
            </button>
          </div>
          {!pass.used &&
            Object.entries(pass.wallets).map(
              ([key, enabled]) =>
                enabled && (
                  <a
                    className="cv-alt capitalize"
                    key={key}
                    href={"/api/ticket/" + id + "/wallet?vendor=" + key}
                  >
                    {key} Wallet
                  </a>
                ),
            )}

          <button className="underline" onClick={resend}>
            {t("Email this pass again", "إعادة إرسال التذكرة")}
          </button>
          {message && <p role="status">{message}</p>}
          <p className="text-sm text-center">
            {t(
              "Save a copy before arrival. Each pass admits one guest once.",
              "احفظ نسخة قبل الوصول. كل تذكرة لدخول شخص واحد مرة واحدة.",
            )}
          </p>
          <Calendar />
          <Help />
        </div>
      </div>
      <div className="max-w-lg w-full mx-auto no-print">
        <AttendanceCard />
      </div>
    </div>
  );
}
