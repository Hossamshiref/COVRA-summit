"use client";
import { use, useState, useEffect } from "react";
import Link from "next/link";
import { Calendar, Help, useText } from "@/components/AppShell";
import { summit } from "@/lib/event";
import AttendanceCard, {
  loadArt,
  posterBase,
} from "@/components/AttendanceCard";
import { LockKeyhole, MapPin, Download } from "lucide-react";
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
  const [pass, set] = useState<Pass>(),
    [cancelled, cancel] = useState(false),
    [error, fail] = useState(false),
    [message, say] = useState("");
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
        "30 JAN 2027    /    DOORS 9 AM    /    START 10 AM",
        354,
        34,
        "#0b2c35",
      );
      text(summit.venue, 418, 40, "#0b2c35", 540, 600);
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
        <section className="rounded-3xl overflow-hidden shadow-lg text-center bg-white">
          <div className="pass-head cv-stack">
            <img alt="" src="/media/logo-mark.svg" className="w-12 mx-auto" />
            <p className="font-bold text-sm" dir="ltr">
              COVRA Summit · 30 JAN 2027
            </p>
            <h1 className="text-3xl font-extrabold break-words" dir="auto">
              {pass.name}
            </h1>
            <a
              className="underline text-sm"
              href={summit.map}
              target="_blank"
              rel="noreferrer"
            >
              <MapPin className="inline me-1" size={16} />
              {t(summit.venue, "كرييتف إنوفيشن هَب، الجيزة")}
            </a>
            <p>
              {t(
                "Doors 9 AM · Program 10 AM – 6 PM",
                "الدخول ٩ صباحًا · من ١٠ صباحًا لـ٦ مساءً",
              )}
            </p>
          </div>
          <div className="p-5">
            <b className="text-teal-800">
              {pass.used
                ? t("Already checked in", "تم تسجيل الدخول")
                : t(
                    "Admit one · show at the gate",
                    "دخول فرد واحد · اعرض الكود على البوابة",
                  )}
            </b>
            <img
              alt="QR"
              src={pass.qr}
              className="max-w-full w-64 mx-auto my-3"
            />
            <p className="text-sm text-slate-600">
              <LockKeyhole size={15} className="inline me-1" />
              {t("Keep this QR private.", "احتفظ بالكود لنفسك.")}
            </p>
          </div>
        </section>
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
