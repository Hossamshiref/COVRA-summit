"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Download, Trash2, Camera } from "lucide-react";
import { useText } from "./AppShell";
import { summit } from "@/lib/event";

export async function loadArt(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export function posterBase(canvas: HTMLCanvasElement, mark?: HTMLImageElement) {
  const ctx = canvas.getContext("2d")!;
  const bg = ctx.createLinearGradient(0, 0, 1080, canvas.height);
  bg.addColorStop(0, "#0f3851");
  bg.addColorStop(0.55, "#091f39");
  bg.addColorStop(1, "#105264");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, canvas.height);
  ctx.save();
  ctx.translate(540, 520);
  ctx.rotate(-0.42);
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 480 + i * 32, 225 + i * 18, 0, 0, Math.PI * 2);
    ctx.strokeStyle = i === 4 ? "#64e7cc99" : "#64e7cc30";
    ctx.stroke();
  }
  ctx.restore();
  function text(
    value: string,
    y: number,
    size: number,
    color = "#ffffff",
    x = 540,
    weight = 800,
    max = 960,
  ) {
    ctx.textAlign = x === 540 ? "center" : x < 540 ? "left" : "right";
    ctx.direction = "ltr";
    ctx.fillStyle = color;
    ctx.font =
      weight +
      " " +
      size +
      'px "Plus Jakarta Sans Variable","Noto Sans Arabic Variable",sans-serif';
    ctx.fillText(value, x, y, max);
  }
  if (mark) {
    ctx.drawImage(mark, 65, 58, 72, 72);
    text("COVRA Summit", 112, 48, "#fff", 156);
    text("2027", 112, 48, "#64e7cc", 1015);
  } else {
    ctx.fillStyle = "#64e7cc";
    ctx.fillRect(102, 111, 200, 4);
    ctx.fillRect(778, 111, 200, 4);
    text("30 JAN 2027", 130, 50, "#64e7cc");
  }
  return { ctx, text };
}

const center = { zoom: 1, x: 0, y: 0 };
export default function AttendanceCard() {
  const t = useText();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement>();
  const input = useRef<HTMLInputElement>(null);
  const [venue, setVenue] = useState<HTMLImageElement>();
  const [useVenue, setUseVenue] = useState(false);
  const [crop, setCrop] = useState(center);
  const [error, fail] = useState(false);
  const [busy, wait] = useState(false);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    Promise.all([loadArt("/venue-hero.webp"), document.fonts.ready])
      .then(([image]) => setVenue(image))
      .catch(() => setBroken(true));
  }, []);
  useEffect(() => {
    if (!venue || !canvas.current) return;
    const { ctx: c, text } = posterBase(canvas.current);
    const image = photo || venue;
    const scale = (560 / Math.min(image.width, image.height)) * crop.zoom;
    const w = image.width * scale,
      h = image.height * scale;
    c.save();
    c.beginPath();
    c.arc(540, 507, 280, 0, Math.PI * 2);
    c.strokeStyle = "#64e7cc";
    c.lineWidth = 18;
    c.stroke();
    c.clip();
    c.drawImage(
      image,
      540 - w / 2 + ((w - 560) * crop.x) / 200,
      507 - h / 2 + ((h - 560) * crop.y) / 200,
      w,
      h,
    );
    c.restore();
    text("I’m attending", 936, 119);
    text("COVRA Summit", 1058, 112, "#64e7cc");
    text(summit.venue, 1168, 48, "#fff", 540, 600);
    text("summit.covra.site", 1280, 39, "#a9eee6", 540, 600);
  }, [venue, photo, crop]);
  async function select(file: File) {
    fail(false);
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      fail(true);
      return;
    }
    wait(true);
    const url = URL.createObjectURL(file);
    try {
      const image = await loadArt(url);
      setPhoto(image);
      setUseVenue(false);
      setCrop(center);
    } catch {
      fail(true);
    } finally {
      URL.revokeObjectURL(url);
      wait(false);
    }
  }
  function download() {
    if (!canvas.current || (!photo && !useVenue)) return;
    const a = document.createElement("a");
    a.href = canvas.current.toDataURL("image/png");
    a.download = "covra-social.png";
    a.click();
  }
  return (
    <section className="cv-panel cv-stack no-print">
      <h2 className="font-extrabold text-2xl">
        {t("Share your plans", "شارك حضورك")}
      </h2>
      <p className="text-sm text-slate-600">
        {t(
          "Tap the circle to choose your photo. It stays on your device. Your name and QR won’t appear on the card.",
          "اضغط على الدايرة واختار صورتك. الصورة بتفضل على جهازك والكارت مفيهوش اسمك أو كود الدخول.",
        )}
      </p>
      {broken ? (
        <p role="alert">
          {t(
            "Reload to preview the card.",
            "حمّل الصفحة تاني عشان تشوف الكارت.",
          )}
        </p>
      ) : (
        <>
          <div className="relative w-full max-w-[360px] mx-auto">
            <canvas
              ref={canvas}
              width="1080"
              height="1350"
              className="rounded-2xl w-full max-w-[360px] mx-auto"
              aria-label={t("Attendance card preview", "معاينة كارت الحضور")}
            />
            <button
              type="button"
              disabled={busy || !venue}
              onClick={() => input.current?.click()}
              aria-label={
                photo || useVenue
                  ? t("Replace card image", "بدّل صورة الكارت")
                  : t("Your photo", "صورتك هنا")
              }
              className="absolute left-1/2 top-[37.556%] -translate-x-1/2 -translate-y-1/2 w-[51.852%] aspect-square rounded-full flex flex-col justify-center items-center gap-1 text-white focus-visible:ring-4 focus-visible:ring-white"
            >
              {!photo && !useVenue && (
                <span className="absolute inset-0 rounded-full bg-[#103650] flex flex-col items-center justify-center gap-1">
                  <span className="absolute inset-2 rounded-full border-2 border-dashed border-teal-300/60" />
                  <Camera size={32} className="text-teal-200" />
                  <strong className="text-base sm:text-xl">
                    {t("Your photo", "صورتك هنا")}
                  </strong>
                  <span className="text-xs text-teal-100">
                    {t("Tap to add", "اضغط للإضافة")}
                  </span>
                </span>
              )}
            </button>
          </div>
          <div className="flex gap-2">
            <label className="cv-alt flex-1 cursor-pointer focus-within:ring-2">
              <ImagePlus size={19} />
              {photo
                ? t("Change photo", "غيّر الصورة")
                : t("Add your photo", "ضيف صورتك")}
              <input
                ref={input}
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void select(file);
                }}
              />
            </label>
            {photo && (
              <button
                className="cv-alt"
                disabled={busy}
                aria-label={t("Remove photo", "احذف الصورة")}
                onClick={() => {
                  setPhoto(undefined);
                  setCrop(center);
                  fail(false);
                }}
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
          {!photo && (
            <button
              type="button"
              className="text-sm text-teal-800 underline"
              disabled={busy || !venue}
              onClick={() => {
                setUseVenue(!useVenue);
                fail(false);
              }}
            >
              {useVenue
                ? t("Remove venue photo", "شيل صورة المكان")
                : t(
                    "Use the venue photo instead",
                    "استخدم صورة المكان بدل صورتي",
                  )}
            </button>
          )}
          {error && (
            <p role="alert">
              {t(
                "Choose a JPG, PNG or WebP up to 10 MB.",
                "اختار JPG أو PNG أو WebP لحد ١٠ ميجا.",
              )}
            </p>
          )}
          {photo && (
            <div className="grid gap-2">
              {(["zoom", "x", "y"] as const).map((key, i) => (
                <label key={key} className="flex items-center gap-3 text-sm">
                  <span className="w-24">
                    {
                      [
                        t("Zoom", "تكبير"),
                        t("Horizontal", "أفقي"),
                        t("Vertical", "رأسي"),
                      ][i]
                    }
                  </span>
                  <input
                    dir="ltr"
                    className="min-w-0 flex-1 accent-teal-700"
                    type="range"
                    min={i ? -100 : 1}
                    max={i ? 100 : 3}
                    step={i ? 1 : 0.01}
                    value={crop[key]}
                    onChange={(e) =>
                      setCrop({ ...crop, [key]: +e.target.value })
                    }
                  />
                </label>
              ))}
            </div>
          )}
          <button
            className="cv-btn"
            disabled={busy || !venue || (!photo && !useVenue)}
            onClick={download}
          >
            <Download size={18} />
            {t("Save a social card", "احفظ كارت المشاركة")}
          </button>
        </>
      )}
    </section>
  );
}
