"use client";
import { use, useState, useEffect } from "react";
import Link from "next/link";
import { Calendar, Help, useText } from "@/components/AppShell";
import { summit } from "@/lib/event";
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
    [error, fail] = useState(false),
    [message, say] = useState("");
  const t = useText();
  useEffect(() => {
    fetch("/api/ticket/" + id, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(set)
      .catch(() => fail(true));
  }, [id]);
  async function save(format: "png" | "pdf" | "social") {
    if (!pass) return;
    try {
      const social = format === "social";
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = social ? 1080 : 1660;
      const c = canvas.getContext("2d")!;
      c.fillStyle = "#0d2744";
      c.fillRect(0, 0, 1080, canvas.height);
      function line(value: string, y: number, size: number, color = "white") {
        c.textAlign = "center";
        c.fillStyle = color;
        c.font = "bold " + size + "px Arial";
        c.fillText(value, 540, y, 980);
      }
      line("COVRA Summit", 164, 106, "#64e7cc");
      line(social ? t("I’m attending", "هكون موجود") : pass.name, 330, 68);
      line("30 JAN 2027   /   DOKKI, GIZA", 460, 48);
      line("Doors 9 AM   ·   Program 10 AM – 6 PM", 560, 40);
      line("Creativa Innovation Hub", 635, 44);
      if (social) {
        line("summit.covra.site", 900, 55, "#64e7cc");
      } else {
        const img = new Image();
        img.src = pass.qr;
        await img.decode();
        c.imageSmoothingEnabled = false;
        c.drawImage(img, 220, 755, 640, 640);
        line(
          pass.used ? "CHECKED IN" : "ADMIT ONE   ·   KEEP PRIVATE",
          1540,
          45,
          "#64e7cc",
        );
      }
      const url = canvas.toDataURL();
      if (format === "pdf") {
        const { jsPDF } = await import("jspdf");
        const pdf = new jsPDF({ unit: "px", format: [1080, 1660] });
        pdf.addImage(url, "PNG", 0, 0, 1080, 1660);
        pdf.save("covra-pass.pdf");
        return;
      }
      const a = document.createElement("a");
      a.download = social ? "covra-social.png" : "covra-pass.png";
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
    <div className="mx-auto my-9 w-[min(92%,480px)] cv-stack">
      <section className="rounded-3xl overflow-hidden shadow-lg text-center bg-white">
        <div className="bg-[#0d2744] text-white p-7 cv-stack">
          <p className="text-teal-200 font-bold" dir="ltr">
            COVRA Summit · 30 JAN 2027
          </p>
          <h1 className="text-3xl font-bold break-words">{pass.name}</h1>
          <a className="underline" href={summit.map}>
            {t(summit.venue, "كريتيفا · الدقي، الجيزة")}
          </a>
          <p>
            {t(
              "Doors 9 AM · Program 10 AM – 6 PM",
              "الدخول ٩ صباحًا · من ١٠ صباحًا لـ٦ مساءً",
            )}
          </p>
        </div>
        <div className="border-t-2 border-dashed p-5">
          <b className="text-teal-800">
            {pass.used
              ? t("Already checked in", "تم تسجيل الدخول")
              : t(
                  "Admit one · show at the gate",
                  "دخول فرد واحد · اعرض الكود على البوابة",
                )}
          </b>
          <img alt="QR" src={pass.qr} className="max-w-full w-80 mx-auto" />
          <p>{t("Keep this QR private.", "احتفظ بالكود لنفسك.")}</p>
        </div>
      </section>
      <div className="no-print cv-stack">
        <div className="grid grid-cols-2 gap-2">
          <button className="cv-btn" onClick={() => save("png")}>
            {t("Save", "احفظ")} PNG
          </button>
          <button className="cv-btn" onClick={() => save("pdf")}>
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
        <button className="cv-alt" onClick={() => save("social")}>
          {t(
            "Save a social card without my QR or name",
            "احفظ صورة للمشاركة بدون الاسم أو الكود",
          )}
        </button>
        <button className="underline" onClick={resend}>
          {t("Email this pass again", "إعادة إرسال التذكرة")}
        </button>
        <p role="status">{message}</p>
        <Calendar />
        <Help />
      </div>
    </div>
  );
}
