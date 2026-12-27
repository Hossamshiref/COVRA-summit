"use client";
import { useSchedule } from "@/components/Schedule";
import { use, useRef, useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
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
  const [saving, download] = useState(""),
    [resending, sending] = useState(false);
  const [pass, set] = useState<Pass>(),
    [cancelled, cancel] = useState(false),
    [error, fail] = useState(false),
    [message, say] = useState("");
  const clock = useSchedule();
  const t = useText();
  useEffect(() => {
    const controller = new AbortController();
    set(undefined);
    cancel(false);
    fail(false);
    say("");
    let sequence = 0;
    const refresh = async () => {
      if (document.hidden || controller.signal.aborted) return;
      const request = ++sequence;
      try {
        const r = await fetch("/api/ticket/" + id, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (controller.signal.aborted || sequence !== request) return;
        if (r.status === 410 || r.status === 403) {
          large.current?.close();
          set(undefined);
          cancel(r.status === 410);
          fail(r.status === 403);
          return;
        }
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!controller.signal.aborted && request === sequence) {
          if (data.used) large.current?.close();
          cancel(false);
          set(data);
          fail(false);
        }
      } catch {
        if (!controller.signal.aborted && request === sequence) fail(true);
      }
    };
    void refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [id]);
  async function save(format: "png" | "pdf") {
    if (!pass || saving || pass.used || pass.id !== id) return;
    const filename = "covra-pass-" + id.slice(0, 8);
    download(format);
    say("");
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
      c.roundRect(30, 526, 1020, 1020, 40);
      c.fill();
      c.imageSmoothingEnabled = false;
      c.drawImage(
        img,
        Math.round(540 - img.naturalWidth / 2),
        Math.round(1036 - img.naturalHeight / 2),
      );
      text(
        pass.used ? "CHECKED IN" : "ADMIT ONE    /    KEEP PRIVATE",
        1610,
        36,
        "#0b2c35",
      );
      const url = canvas.toDataURL();
      if (format === "pdf") {
        const { jsPDF } = await import("jspdf");
        const pdf = new jsPDF({ unit: "px", format: [1080, 1660] });
        pdf.addImage(url, "PNG", 0, 0, 1080, 1660, undefined, "FAST");
        pdf.save(filename + ".pdf");
        say(
          t(
            "PDF prepared. Check Downloads before you arrive.",
            "جهزنا ملف PDF. اتأكد إنه في التنزيلات قبل الوصول.",
          ),
        );
        return;
      }
      const a = document.createElement("a");
      a.download = filename + ".png";
      a.href = url;
      a.click();
      say(
        t(
          "Image prepared. Open the saved file once before travelling.",
          "الصورة جاهزة. افتح الملف المحفوظ مرة قبل ما تتحرك.",
        ),
      );
    } catch {
      say(
        t("Download failed. Try a screenshot.", "تعذر الحفظ. جرّب لقطة شاشة."),
      );
    } finally {
      download("");
    }
  }
  async function resend() {
    if (resending) return;
    sending(true);
    const ok = await fetch("/api/ticket/send-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId: id }),
    })
      .then((r) => (r.status === 202 ? "queued" : r.ok))
      .catch(() => false);
    sending(false);
    say(
      ok === "queued"
        ? t(
            "Your email is queued. You can save your pass now.",
            "رسالتك في انتظار الإرسال. تقدر تحفظ تذكرتك دلوقتي.",
          )
        : ok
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
  if (!pass || pass.id !== id)
    return (
      <div className="cv-form">
        {error ? (
          <>
            <p role="status">
              {t(
                "We couldn’t open this pass. Check your connection or request a new link.",
                "مقدرناش نفتح التذكرة. راجع اتصالك أو اطلب رابط جديد.",
              )}
            </p>
            <button className="cv-alt" onClick={() => location.reload()}>
              {t("Try again", "حاول تاني")}
            </button>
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
          <div className="entry-identity entry-palace">
            <Image
              fill
              src={venue.photo}
              sizes="(max-width:560px) 94vw, 510px"
              alt=""
              className="entry-photo"
            />
            <div className="entry-brand" dir="ltr">
              <img
                alt=""
                src="/media/logo-mark-white.svg"
                width="32"
                height="32"
              />{" "}
              COVRA Summit <span>30 JAN 2027</span>
            </div>
            <p className="entry-kind flex flex-wrap justify-between gap-2">
              {t("General admission", "دخول عام")}
              <bdi>#{id.slice(0, 8).toUpperCase()}</bdi>
            </p>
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
          {error && (
            <p role="status">
              {t(
                "Showing the last loaded pass. Reconnect to check its status.",
                "آخر نسخة اتفتحت. اتصل بالنت لتحديث حالة التذكرة.",
              )}
            </p>
          )}
          {!pass.used && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  className="cv-btn"
                  disabled={!!saving}
                  onClick={() => save("png")}
                >
                  <Download className="hidden sm:block" size={18} />
                  {saving === "png" ? "…" : t("Save", "احفظ")} PNG
                </button>
                <button
                  className="cv-btn"
                  disabled={!!saving}
                  onClick={() => save("pdf")}
                >
                  <Download className="hidden sm:block" size={18} />
                  {saving === "pdf" ? "…" : t("Save", "احفظ")} PDF
                </button>
              </div>
            </>
          )}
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

          <button disabled={resending} className="underline" onClick={resend}>
            {t("Email this pass again", "إعادة إرسال التذكرة")}
          </button>
          {message && <p role="status">{message}</p>}
          <p className="text-sm text-center">
            {t(
              "Save a file to open offline. Each guest needs their own QR for one entry.",
              "احفظ الملف عشان تفتحه من غير نت. كل ضيف له كود خاص لدخول مرة واحدة.",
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
