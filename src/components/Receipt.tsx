"use client";
import { useEffect, useRef, useState } from "react";
import { digits, readDraft, saveDraft } from "@/lib/draft";
import { useText } from "./AppShell";

async function compress(file: File) {
  if (
    file.size > 16000000 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error();
  const source = await createImageBitmap(file);
  const scale = Math.min(1, 2200 / source.width, 2600 / source.height);
  const canvas = document.createElement("canvas");
  canvas.width = source.width * scale;
  canvas.height = source.height * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  source.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.9),
  );
  if (!blob || blob.size > 4000000) throw Error();
  return new File([blob], "receipt.jpg", { type: "image/jpeg" });
}
export default function Receipt({
  draftKey,
  expected,
  onFile,
}: {
  draftKey: string;
  expected: number;
  onFile: (f: File | null) => void;
}) {
  const t = useText();
  const [file, set] = useState<File | null>(null),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [preview, show] = useState("");
  const [fields, update] = useState(
    () => readDraft<Record<string, string>>(draftKey) || {},
  );
  const version = useRef(0);
  useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file);
      show(url);
      return () => URL.revokeObjectURL(url);
    }
    show("");
  }, [file]);
  useEffect(() => {
    saveDraft(draftKey, fields);
  }, [fields, draftKey]);
  async function select(input: HTMLInputElement) {
    const n = ++version.current;
    onFile(null);
    set(null);
    say("");
    if (!input.files?.[0]) return;
    try {
      const small = await compress(input.files[0]);
      if (n === version.current) {
        set(small);
        onFile(small);
        void scan(small);
      }
    } catch {
      input.value = "";
      say(
        t(
          "Choose a smaller JPG, PNG or WebP.",
          "اختار صورة أصغر بصيغة JPG أو PNG أو WebP.",
        ),
      );
    }
  }
  async function scan(source: File) {
    wait(true);
    say("");
    const n = version.current;
    try {
      const { createWorker } = await import("tesseract.js");
      const root = location.origin + "/ocr";
      const worker = await createWorker(["eng", "ara"], 1, {
        workerPath: root + "/worker.min.js",
        langPath: root,
        corePath: root + "/tesseract-core-lstm.wasm.js",
      });
      try {
        const text = digits((await worker.recognize(source)).data.text)
          .replace(/[,٬]/g, "")
          .replace(/٫/g, ".");
        if (n !== version.current) return;
        const ref = text.match(
          /(?:ref(?:erence)?|transaction\s*id|رقم العملية|الرقم المرجعي)[\s#:.-]*(?:no\.?)?\s*([0-9A-Z-]{6,40})/i,
        )?.[1];
        const amount =
          text.match(
            /(?:EGP|المبلغ|amount)\s*[: ]*\s*(\d+(?:\.\d{1,2})?)/i,
          )?.[1] || text.match(/(\d+(?:\.\d{1,2})?)\s*(?:EGP|جنيه)/i)?.[1];
        update((prev) => ({
          ...prev,
          reference: prev.reference || ref || "",
          amount: prev.amount || amount || "",
        }));
        say(
          t(
            "Check the details and fill any missing fields. The team confirms payment.",
            "راجع البيانات وكمّل الناقص. الفريق هو اللي بيأكد الدفع.",
          ),
        );
      } finally {
        await worker.terminate();
      }
    } catch {
      say(t("Enter the details manually.", "اكتب البيانات يدويًا."));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="cv-stack">
      <label>
        {t("Transfer screenshot", "صورة إيصال التحويل")}
        <input
          className="cv-field"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
          onChange={(e) => select(e.currentTarget)}
        />
      </label>
      {file && (
        <>
          <img
            alt={t("Receipt preview", "معاينة الإيصال")}
            className="max-h-44 object-contain"
            src={preview}
          />
          <button
            type="button"
            className="cv-alt"
            disabled={busy}
            onClick={() => scan(file!)}
          >
            {busy
              ? t("Reading…", "جاري القراءة…")
              : t(
                  "Read details on this device · optional",
                  "اقرأ البيانات على الجهاز · اختياري",
                )}
          </button>
        </>
      )}
      <p role="status" hidden={!msg}>
        {msg}
      </p>
      {(["sender", "reference", "amount"] as const).map((k, i) => (
        <label key={k}>
          {
            [
              t("Sender’s name or mobile", "اسم المرسل أو موبايله"),
              t("Transaction reference", "رقم مرجع التحويل"),
              t("Amount on receipt · optional", "المبلغ في الإيصال · اختياري"),
            ][i]
          }
          <input
            className="cv-field"
            name={k}
            required={i !== 2}
            type={i === 2 ? "number" : "text"}
            inputMode={i === 2 ? "decimal" : "text"}
            min={1}
            step="0.01"
            pattern={i === 1 ? "[A-Za-z0-9\\-]{5,80}" : undefined}
            minLength={i === 0 ? 3 : 5}
            maxLength={i === 0 ? 120 : 80}
            value={fields[k] || ""}
            onChange={(e) => update({ ...fields, [k]: digits(e.target.value) })}
          />
        </label>
      ))}
      {fields.amount && +fields.amount !== expected && (
        <p className="text-amber-900" role="alert">
          {t(
            "Amount differs from your total. Check before sending.",
            "المبلغ مختلف عن الإجمالي. راجع إيصالك قبل الإرسال.",
          )}
        </p>
      )}
    </div>
  );
}
