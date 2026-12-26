"use client";
import { summit, venue } from "@/lib/event";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Download, Trash2, Camera } from "lucide-react";
import { useText } from "./AppShell";

export async function loadArt(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

const ink = "#0b2c35",
  paper = "#fcf6e9",
  mint = "#83ebcb",
  jade = "#006c61";
function arch(
  c: CanvasRenderingContext2D,
  x: number,
  bottom: number,
  size: number,
  color: string,
) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x - size / 2, bottom - size, size, size, [
    size / 2,
    size / 2,
    0,
    0,
  ]);
  c.fill();
}
function portrait(h: number) {
  return h === 1080
    ? { side: 508, top: 180 }
    : h === 1920
      ? { side: 770, top: 367 }
      : { side: 650, top: 211 };
}
export function posterBase(canvas: HTMLCanvasElement, mark?: HTMLImageElement) {
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 1080, canvas.height);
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
    ctx.fillStyle = mint;
    ctx.fillRect(0, 0, 1080, 518);
    ctx.drawImage(mark, 62, 53, 76, 76);
    text("COVRA Summit", 108, 48, ink, 156);
    text("2027", 108, 48, ink, 1015);
    ctx.fillStyle = jade;
    ctx.fillRect(65, 148, 950, 2);
  }
  return { ctx, text };
}

const center = { zoom: 1, x: 0, y: 0 };
export default function AttendanceCard() {
  const t = useText();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement>();
  const input = useRef<HTMLInputElement>(null);
  const [assets, setAssets] = useState<{
    venue: HTMLImageElement;
    mark: HTMLImageElement;
  }>();
  const [useVenue, setUseVenue] = useState(false);
  const [crop, setCrop] = useState(center);
  const [error, fail] = useState(false);
  const [height, resize] = useState(1350);
  const { side, top } = portrait(height);
  const [posted, post] = useState("");
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const [busy, wait] = useState(false);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    Promise.all([
      loadArt(venue.photo),
      loadArt("/media/logo-mark-white.svg"),
      document.fonts.ready,
    ])
      .then(([venue, mark]) => setAssets({ venue, mark }))
      .catch(() => setBroken(true));
  }, []);
  useEffect(() => {
    if (!assets || !canvas.current) return;

    const { ctx: c, text } = posterBase(canvas.current);
    const bottom = top + side,
      story = height === 1920,
      square = height === 1080;
    const head = story ? 218 : square ? 72 : 89;
    const band = story ? height - 258 : square ? height - 94 : height - 118;
    // A continuous view through the arch when the guest chooses the venue.
    const backdrop = assets.venue;
    const scale = Math.max(
      1080 / backdrop.naturalWidth,
      bottom / (0.8 * backdrop.naturalHeight),
    );
    const w = backdrop.naturalWidth * scale,
      h = backdrop.naturalHeight * scale;
    const drawPalace = () =>
      c.drawImage(backdrop, (1080 - w) / 2, bottom - 0.8 * h, w, h);
    c.fillStyle = ink;
    c.fillRect(0, 0, 1080, height);
    drawPalace();
    const shade = c.createLinearGradient(0, 0, 0, band);
    shade.addColorStop(0, "rgba(6,30,46,0.93)");
    shade.addColorStop((head + 40) / band, "rgba(6,30,46,0.80)");
    shade.addColorStop(0.38, "rgba(6,30,46,0.38)");
    shade.addColorStop(0.58, "rgba(6,30,46,0.42)");
    shade.addColorStop(bottom / band, "rgba(6,30,46,0.77)");
    shade.addColorStop(0.85, "rgba(6,30,46,0.96)");
    shade.addColorStop(1, "#061e2e");
    c.fillStyle = shade;
    c.fillRect(0, 0, 1080, band);
    text("30 JAN 2027", head + 11, 34, paper, 46, 750, 420);
    text(venue.name, head + 10, 28, paper, 1034, 700, 416);
    c.drawImage(assets.mark, 502, head - 38, 76, 76);
    c.fillStyle = "rgba(252,246,233,0.6)";
    c.fillRect(46, head + 57, 988, 2);
    arch(c, 540, bottom, side + 26, mint);
    c.save();
    c.beginPath();
    c.roundRect(540 - side / 2, top, side, side, [side / 2, side / 2, 0, 0]);
    c.clip();
    if (photo) {
      const zoom = (side / Math.min(photo.width, photo.height)) * crop.zoom;
      const width = photo.width * zoom,
        imgHeight = photo.height * zoom;
      c.drawImage(
        photo,
        540 - width / 2 + ((width - side) * crop.x) / 200,
        top + (side - imgHeight) / 2 + ((imgHeight - side) * crop.y) / 200,
        width,
        imgHeight,
      );
    } else drawPalace();
    c.restore();
    c.fillStyle = mint;
    c.fillRect(540 - side / 2 - 13, bottom, side + 26, 12);
    const offset = story ? 72 : square ? 0 : 25;
    text(
      "I’m attending",
      bottom + offset + (square ? 96 : 128),
      square ? 84 : 108,
      paper,
      540,
      650,
    );
    text(
      "COVRA Summit",
      bottom + offset + (square ? 212 : 275),
      132,
      mint,
      540,
      800,
      978,
    );
    c.fillStyle = ink;
    c.fillRect(0, band, 1080, height - band);
    c.textBaseline = "middle";
    text("summit.covra.site", band + (height - band) / 2, 42, paper, 540, 650);
    c.textBaseline = "alphabetic";
  }, [assets, photo, crop, height, side, top]);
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
          "Tap the frame to add your photo. It stays on your device. Your name and QR won’t appear on the card.",
          "اضغط على الإطار واختار صورتك. الصورة بتفضل على جهازك والكارت مفيهوش اسمك أو كود الدخول.",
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
          <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            {[1350, 1920, 1080].map((size, i) => (
              <button
                key={size}
                aria-pressed={height === size}
                className={
                  "py-3 rounded-lg " +
                  (height === size ? "bg-white shadow text-teal-800" : "")
                }
                onClick={() => resize(size)}
              >
                {["4:5", "9:16", "1:1"][i]}
              </button>
            ))}
          </div>
          <div className="relative w-full max-w-[360px] mx-auto">
            <canvas
              ref={canvas}
              width="1080"
              height={height}
              className="rounded-2xl ring-1 ring-black/10 w-full max-w-[360px] mx-auto"
              aria-label={t("Attendance card preview", "معاينة كارت الحضور")}
            />
            <button
              type="button"
              disabled={busy || !assets}
              style={{
                top: ((top + side / 2) / height) * 100 + "%",
                width: (side / 1080) * 100 + "%",
                borderRadius: "50% 50% 0 0",
                touchAction: photo ? "none" : "auto",
                cursor: photo ? "move" : "pointer",
              }}
              onPointerDown={(e) => {
                if (photo) {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = {
                    x: e.clientX,
                    y: e.clientY,
                    left: crop.x,
                    top: crop.y,
                  };
                }
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d || !photo) return;
                const scale =
                  (e.currentTarget.clientWidth * crop.zoom) /
                  Math.min(photo.width, photo.height);
                const move = (delta: number, base: number, n: number) =>
                  Math.min(
                    100,
                    Math.max(
                      -100,
                      base +
                        (200 * delta) /
                          Math.max(1, n * scale - e.currentTarget.clientWidth),
                    ),
                  );
                setCrop({
                  ...crop,
                  x: move(e.clientX - d.x, d.left, photo.width),
                  y: move(e.clientY - d.y, d.top, photo.height),
                });
              }}
              onLostPointerCapture={() => (drag.current = null)}
              onClick={(e) => {
                if (!photo || e.detail === 0) input.current?.click();
              }}
              aria-label={
                photo || useVenue
                  ? t("Replace card image", "بدّل صورة الكارت")
                  : t("Your photo", "صورتك هنا")
              }
              className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 aspect-square rounded-full flex flex-col justify-center items-center gap-1 text-white focus-visible:ring-4 focus-visible:ring-white"
            >
              {!photo && !useVenue && (
                <span className="absolute inset-0 rounded-t-full bg-[#0b2c35] flex flex-col items-center justify-center gap-1">
                  <span className="absolute inset-2 rounded-t-full border-2 border-dashed border-teal-300/60" />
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
              disabled={busy || !assets}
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
            disabled={busy || !assets || (!photo && !useVenue)}
            onClick={download}
          >
            <Download size={18} />
            {t("Save a social card", "احفظ كارت المشاركة")}
          </button>
          {(photo || useVenue) && (
            <>
              <button
                className="cv-alt"
                onClick={async () => {
                  try {
                    const note = t(
                      `I’m attending COVRA Summit on 30 January 2027 at ${venue.label}. ${summit.base}`,
                      `هكون في COVRA Summit يوم ٣٠ يناير ٢٠٢٧ في ${venue.labelAr}. ${summit.base}`,
                    );
                    const blob = await new Promise<Blob | null>((resolve) =>
                      canvas.current?.toBlob(resolve),
                    );
                    if (!blob) return;
                    const files = [
                      new File([blob], "covra.png", { type: blob.type }),
                    ];
                    if (navigator.canShare?.({ files })) {
                      await navigator.share({ files, text: note });
                      return;
                    }
                    await navigator.clipboard.writeText(note);
                    post(
                      t(
                        "Caption copied. Attach your saved card.",
                        "نسخنا النص. أرفق الكارت بعد حفظه.",
                      ),
                    );
                  } catch {
                    post(
                      t(
                        "Save the card to share it manually.",
                        "احفظ الكارت وشاركه يدويًا.",
                      ),
                    );
                  }
                }}
              >
                {t("Share or copy caption", "شارك أو انسخ النص")}
              </button>
              <p role="status">{posted}</p>
            </>
          )}
        </>
      )}
    </section>
  );
}
