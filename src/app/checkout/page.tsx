"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Help, useText } from "@/components/AppShell";
import Receipt from "@/components/Receipt";
import { Draft, Hold, readDraft, saveDraft } from "@/lib/draft";
import { summit } from "@/lib/event";

type Config = {
  paymobEnabled: boolean;
  instapayEnabled: boolean;
  instapay: { link: string; accountName: string; handle: string };
};
export default function Checkout() {
  const t = useText(),
    router = useRouter();
  const [d, set] = useState<Draft>(),
    [config, cfg] = useState<Config>(),
    [hold, reserve] = useState<Hold | null>(null);
  const [code, promo] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [now, tick] = useState(Date.now);
  const [method, choose] = useState("instapay"),
    [image, qr] = useState(""),
    [file, attach] = useState<File | null>(null);
  useEffect(() => {
    const draft = readDraft<Draft>("draft");
    if (!draft) {
      router.replace("/register");
      return;
    }
    set(draft);
    const h = readDraft<Hold>("hold");
    reserve(h);
    promo(h?.code || "");
    fetch("/api/checkout/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((c: Config) => {
        cfg(c);
        if (!c.instapayEnabled && c.paymobEnabled) choose("paymob");
        if (c.instapay.link)
          import("qrcode")
            .then((q) => q.toDataURL(c.instapay.link, { width: 240 }))
            .then(qr)
            .catch(() => {});
      })
      .catch(() => say(t("Reload to try again.", "حمّل الصفحة تاني.")));
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [router]);
  const remaining = hold
    ? Math.max(0, Math.floor((Date.parse(hold.expires) - now) / 1000))
    : 0;
  const original = (d?.quantity || 0) * summit.price;
  const total = hold?.amount ?? original;
  const retry = t(
    "Try again. If you transferred already, do not pay again. Contact support if needed.",
    "جرّب تاني. لو حوّلت بالفعل ما تدفعش مرة تانية، وتواصل مع الدعم لو محتاج مساعدة.",
  );
  async function requestHold() {
    if (!d) return;
    wait(true);
    say("");
    try {
      const id = hold?.id || crypto.randomUUID();
      const r = await fetch("/api/orders/hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, quantity: d.quantity, code }),
      });
      const result = await r.json();
      if (!r.ok) {
        say(
          result.error?.includes("code")
            ? t(
                "Check your promo code and quantity.",
                "راجع كود الخصم وعدد التذاكر.",
              )
            : t(
                "Could not reserve this quantity. Try again later.",
                "مش قادرين نحجز العدد ده حاليًا. جرب تاني بعد شوية.",
              ),
        );
        return;
      }
      const h = { id, code, ...result };
      reserve(h);
      saveDraft("hold", h);
      tick(Date.now());
    } catch {
      say(retry);
    } finally {
      wait(false);
    }
  }
  async function edit(details = false) {
    wait(true);
    say("");
    try {
      if (hold) {
        const r = await fetch("/api/orders/hold", {
          method: "DELETE",
          body: JSON.stringify({ id: hold.id }),
        });
        if (!r.ok) throw Error();
      }
      saveDraft("hold", null);
      reserve(null);
      attach(null);
      if (details) router.push("/register");
    } catch {
      say(retry);
    } finally {
      wait(false);
    }
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!hold || !d) return;
    const form = new FormData(e.currentTarget);
    if (!form.get("amount")) form.delete("amount");
    if (file) form.set("receipt", file);
    form.set(
      "booking",
      JSON.stringify({
        ...d,
        id: hold.id,
        method,
        ref: sessionStorage.getItem("covra_referral_code"),
      }),
    );
    wait(true);
    say("");
    try {
      const r = await fetch("/api/orders/create", {
        method: "POST",
        body: form,
      });
      const result = await r.json();
      if (!r.ok) {
        const messages: Record<string, string> = {
          expired: t(
            "Renew the reservation below. Do not transfer again.",
            "جدّد الحجز من غير تحويل جديد.",
          ),
          duplicate: t(
            "Receipt or reference already submitted. Check My tickets or contact us.",
            "الإيصال أو المرجع اتسجل قبل كده. راجع تذاكري أو كلمنا.",
          ),
          pending: t(
            "Your earlier transfers are under review. Contact support.",
            "عندك تحويلات تحت المراجعة. كلم الدعم.",
          ),
          details: t(
            "Check your contact and guest details.",
            "راجع بياناتك وبيانات الضيوف.",
          ),
          transfer: t(
            "Check sender and transaction reference.",
            "راجع المرسل ورقم العملية.",
          ),
        };
        say(messages[result.error] || retry);
        wait(false);
        return;
      }
      for (const key of ["draft", "hold", "proof"]) saveDraft(key, null);
      location.replace(result.paymentUrl);
    } catch {
      say(retry);
      wait(false);
    }
  }
  if (!d || !config)
    return (
      <section className="cv-form">
        {msg || t("Loading…", "جاري التحميل…")}
        <Help />
      </section>
    );
  const account = config.instapay;
  const copy = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v);
      say(t("Copied", "تم النسخ"));
    } catch {
      say(t("Select and copy the text.", "حدد النص وانسخه."));
    }
  };
  return (
    <section className="cv-form">
      <div className="h-1 bg-teal-600 rounded-full" />
      <p className="text-teal-800 font-bold text-sm">
        {t("2 of 2 · Review and pay", "٢ من ٢ · المراجعة والدفع")}
      </p>
      <h1 className="cv-title">{t("Your booking", "تفاصيل الحجز")}</h1>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <b>{d.name}</b>
          <p dir="ltr">{d.email}</p>
          <p dir="ltr">{d.phone}</p>
        </div>
        <button
          className="underline text-teal-800"
          disabled={busy}
          onClick={() => edit(true)}
        >
          {t("Edit", "تعديل")}
        </button>
      </div>
      <div className="cv-hint flex justify-between items-center flex-wrap gap-2">
        <span>
          {d.quantity} × 650 {t("EGP", "جنيه")}
        </span>
        <b className="text-xl">
          {total !== original && <del className="text-sm me-2">{original}</del>}
          {total} {t("EGP", "جنيه")}
        </b>
      </div>
      {!hold ? (
        <>
          <details>
            <summary className="font-semibold cursor-pointer">
              {t("Have a promo code?", "عندك كود خصم؟")}
            </summary>
            <input
              aria-label="Promo code"
              className="cv-field"
              maxLength={40}
              value={code}
              onChange={(e) => promo(e.target.value.toUpperCase().trim())}
            />
          </details>
          <p className="text-sm">
            {t(
              "We’ll hold your seats for 20 minutes and show the final price before you transfer.",
              "هنحجز مكانك ٢٠ دقيقة ونعرض السعر النهائي قبل التحويل.",
            )}
          </p>
          <button className="cv-btn" disabled={busy} onClick={requestHold}>
            {t("Check availability & continue", "تأكد من التوافر وكمّل")}
          </button>
        </>
      ) : (
        <>
          <div className="flex justify-between gap-2 flex-wrap text-sm">
            <b>
              {remaining
                ? t("Reserved for ", "الحجز متاح لمدة ") +
                  Math.floor(remaining / 60) +
                  ":" +
                  String(remaining % 60).padStart(2, "0")
                : t(
                    "Reservation expired. Do not send money.",
                    "انتهت مهلة الحجز. ما تحوّلش فلوس.",
                  )}
            </b>
            <button
              className="underline"
              disabled={busy}
              onClick={() => edit()}
            >
              {t("Change promo", "تعديل الكود")}
            </button>
          </div>
          {!remaining && (
            <button className="cv-alt" disabled={busy} onClick={requestHold}>
              {t("Renew reservation", "جدّد الحجز")}
            </button>
          )}
          {total > 0 && config.paymobEnabled && config.instapayEnabled && (
            <select
              className="cv-field"
              value={method}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="instapay">InstaPay</option>
              <option value="paymob">Paymob</option>
            </select>
          )}
          <form className="cv-stack" onSubmit={submit}>
            {total > 0 &&
              method === "instapay" &&
              (config.instapayEnabled ? (
                <>
                  {remaining > 0 && (
                    <>
                      <h2 className="text-xl font-bold">
                        {t("1 · Send via InstaPay", "١ · حوّل بإنستا باي")}
                      </h2>
                      <div className="text-center border rounded-2xl p-4 cv-stack items-center">
                        <b>{account.accountName}</b>
                        {account.handle && (
                          <button
                            className="underline select-all"
                            type="button"
                            onClick={() => copy(account.handle)}
                          >
                            <bdi>{account.handle}</bdi> · {t("Copy", "نسخ")}
                          </button>
                        )}
                        <button
                          className="cv-alt"
                          type="button"
                          onClick={() => copy(String(total))}
                        >
                          {t("Copy amount", "انسخ المبلغ")} · {total}
                        </button>
                        {image && (
                          <img
                            alt="InstaPay QR"
                            className="hidden sm:block w-44"
                            src={image}
                          />
                        )}
                        {account.link && (
                          <a
                            target="_blank"
                            rel="noreferrer"
                            href={account.link}
                            className="cv-btn w-full"
                          >
                            {t("Open InstaPay", "افتح إنستا باي")}
                          </a>
                        )}
                      </div>
                      <p>
                        {t(
                          "Check the recipient and amount, then return to this tab with your receipt.",
                          "راجع اسم المستلم والمبلغ، وارجع للصفحة دي بالإيصال.",
                        )}
                      </p>
                    </>
                  )}
                  <h2 className="text-xl font-bold">
                    {t("2 · Submit proof", "٢ · ابعت الإيصال")}
                  </h2>
                  <Receipt draftKey="proof" expected={total} onFile={attach} />
                  <p className="cv-hint">
                    {t(
                      "Our team checks the transfer within 1–2 hours. We’ll email a tracking link.",
                      "الفريق بيراجع التحويل خلال ساعة لساعتين. هنبعتلك لينك المتابعة بالإيميل.",
                    )}
                  </p>
                </>
              ) : (
                <p>
                  {t("Transfers are unavailable.", "التحويل مش متاح حاليًا.")}
                </p>
              ))}
            <button
              className="cv-btn"
              disabled={
                busy ||
                !!(total && method === "instapay" && !file) ||
                (!remaining && !file)
              }
            >
              {busy
                ? t("Please wait…", "لحظة…")
                : !total
                  ? t("Get tickets", "استلم التذاكر")
                  : method === "instapay"
                    ? t("Submit for review", "ابعت للمراجعة")
                    : t("Pay online", "ادفع أونلاين")}
            </button>
          </form>
        </>
      )}
      {msg && (
        <p className="cv-hint" role="status">
          {msg}
        </p>
      )}
      <Help />
    </section>
  );
}
