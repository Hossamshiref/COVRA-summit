"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Help, useText } from "@/components/AppShell";
import Receipt from "@/components/Receipt";
import { Draft, Hold, readDraft, saveDraft } from "@/lib/draft";
import { summit } from "@/lib/event";

type Config = {
  paymobEnabled: boolean;
  paymobIsLive: boolean;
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
  const [progress, upload] = useState(0);
  const [returned, back] = useState(false);
  useEffect(() => {
    const resume = () => {
      if (sessionStorage.getItem("cv-transfer") === "started") {
        sessionStorage.removeItem("cv-transfer");
        back(true);
        document
          .getElementById("submit-receipt")
          ?.scrollIntoView({ block: "center" });
      }
    };
    window.addEventListener("focus", resume);
    return () => window.removeEventListener("focus", resume);
  }, []);
  const [method, choose] = useState("instapay"),
    [image, qr] = useState(""),
    [file, attach] = useState<File | null>(null);
  useEffect(() => {
    const draft = readDraft<Draft>("draft");
    if (!draft) {
      saveDraft("hold", null);
      router.replace("/register");
      return;
    }
    set(draft);
    const h = readDraft<Hold>("hold");
    reserve(h);
    promo(h?.code || readDraft<string>("promo-link") || "");
    saveDraft("promo-link", null);
    if (h && readDraft<string>("sent") === h.id) {
      say(
        t(
          "A submission was started. Check My tickets before sending payment again.",
          "بدأت إرسال الإيصال. راجع تذاكري قبل أي تحويل جديد.",
        ),
      );
    }
    fetch("/api/checkout/config", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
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
  const [quote, setQuote] = useState<
    number | "invalid" | "offline" | "limited" | null
  >(null);
  const [attemptNo, retryPromo] = useState(0);
  const quantity = d?.quantity;
  useEffect(() => {
    if (hold || !code || !quantity) return;
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 8000);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/promo/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, quantity }),
          signal: controller.signal,
        });
        const data = await response.json();
        if (!active) return;
        if (
          response.ok &&
          data.valid &&
          Number.isInteger(data.finalAmount) &&
          data.finalAmount >= 0 &&
          data.finalAmount <= original
        )
          setQuote(data.finalAmount);
        else if (response.status === 429) setQuote("limited");
        else if ([400, 404].includes(response.status)) setQuote("invalid");
        else setQuote("offline");
      } catch {
        if (active) setQuote("offline");
      } finally {
        clearTimeout(timeout);
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [code, quantity, original, hold, attemptNo]);
  const total = hold?.amount ?? (typeof quote === "number" ? quote : original);
  const retry = t(
    "Try again. If you transferred already, do not pay again. Contact support if needed.",
    "جرّب تاني. لو حوّلت بالفعل ما تدفعش مرة تانية، وتواصل مع الدعم لو محتاج مساعدة.",
  );
  async function requestHold() {
    if (!d) return;
    wait(true);
    say("");
    try {
      const attempt = readDraft<{ id: string; code: string; quantity: number }>(
        "requestId",
      );
      const id =
        hold?.id ||
        (attempt?.code === code && attempt?.quantity === d.quantity
          ? attempt.id
          : crypto.randomUUID());
      if (!saveDraft("requestId", { id, code, quantity: d.quantity }))
        throw Error();
      const r = await fetch("/api/orders/hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, quantity: d.quantity, code }),
      });
      const result = await r.json();
      if (!r.ok) {
        if (!hold && result.error?.includes("code")) setQuote("invalid");
        if (r.status === 409 && !hold) saveDraft("requestId", null);
        say(
          r.status === 503
            ? t(
                "Booking is temporarily unavailable. Please contact us before paying.",
                "الحجز مش متاح حاليًا. كلّمنا قبل ما تحوّل.",
              )
            : r.status === 429
              ? t(
                  "Too many attempts. Please wait before trying again.",
                  "محاولات كتير. استنى شوية قبل ما تجرب تاني.",
                )
              : result.error?.includes("code")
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
      if (result.orderId) {
        for (const key of ["draft", "hold", "proof", "requestId"])
          saveDraft(key, null);
        location.replace("/order/" + encodeURIComponent(result.orderId));
        return;
      }
      const h = { id, code, ...result };
      if (!saveDraft("hold", h)) throw Error();
      reserve(h);
      saveDraft("requestId", null);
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
      saveDraft("requestId", null);
      reserve(null);
      setQuote(null);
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
    if (!hold || !d || !remaining || busy) return;
    const form = new FormData(e.currentTarget);
    if (!saveDraft("sent", hold.id)) {
      say(retry);
      return;
    }
    if (!form.get("amount")) form.delete("amount");
    if (file && method === "instapay") form.set("receipt", file);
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
      upload(0);
      const r = await new Promise<Response>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/orders/create");
        xhr.timeout = 60000;
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable)
            upload(Math.round((e.loaded * 100) / e.total));
        };
        xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(Error());
        xhr.onload = () =>
          resolve(new Response(xhr.responseText, { status: xhr.status }));
        xhr.send(form);
      });
      const result = await r.json();
      if (!r.ok) {
        if (r.status < 500) saveDraft("sent", null);
        if (result.error === "expired")
          reserve({ ...hold, expires: new Date(0).toISOString() });
        const messages: Record<string, string> = {
          busy: t(
            "Please wait a few minutes before retrying. Do not pay twice.",
            "استنى شوية وجرب تاني من غير تحويل جديد.",
          ),
          image: t(
            "Please choose a clear JPG, PNG or WebP receipt.",
            "اختار إيصال واضح بصيغة JPG أو PNG أو WebP.",
          ),
          unavailable: t(
            "Payment is unavailable. Contact us before sending money.",
            "الدفع غير متاح. كلمنا قبل التحويل.",
          ),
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
      for (const key of ["draft", "hold", "proof", "requestId", "sent"])
        saveDraft(key, null);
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
  const copied = (text: string) => {
    say(text);
    setTimeout(() => say((m) => (m === text ? "" : m)), 2200);
  };
  const copy = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v);
      copied(t("Copied", "تم النسخ"));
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
          <details open={!!code}>
            <summary className="font-semibold cursor-pointer">
              {t("Have a promo code?", "عندك كود خصم؟")}
            </summary>
            <input
              aria-label="Promo code"
              className="cv-field"
              maxLength={40}
              disabled={busy}
              dir="ltr"
              autoComplete="off"
              aria-describedby="promo-feedback"
              aria-invalid={quote === "invalid"}
              value={code}
              onChange={(e) => {
                const next = e.target.value.toUpperCase().trim();
                if (next !== code) {
                  setQuote(null);
                  say("");
                  promo(next);
                }
              }}
            />
          </details>
          <div
            id="promo-feedback"
            role="status"
            className="text-sm empty:hidden"
          >
            {code && (
              <div className="flex flex-wrap gap-3 items-center">
                {typeof quote === "number" ? (
                  <strong className="text-teal-800">
                    {t(
                      `Code applied. You save ${original - quote} EGP.`,
                      `الكود شغّال. وفّرت ${original - quote} جنيه.`,
                    )}
                  </strong>
                ) : quote === null ? (
                  t("Checking code…", "بنتأكد من الكود…")
                ) : (
                  <span className="text-red-800">
                    {quote === "invalid"
                      ? t(
                          "Code unavailable for this booking.",
                          "الكود مش متاح للحجز ده.",
                        )
                      : quote === "limited"
                        ? t("Try again in a minute.", "جرّب تاني بعد دقيقة.")
                        : t(
                            "Couldn’t verify the code.",
                            "معرفناش نتحقق من الكود.",
                          )}
                  </span>
                )}
                {(quote === "offline" || quote === "limited") && (
                  <button
                    className="underline"
                    onClick={() => {
                      setQuote(null);
                      retryPromo((n) => n + 1);
                    }}
                  >
                    {t("Retry", "جرّب تاني")}
                  </button>
                )}
                <button
                  className="underline"
                  disabled={busy}
                  onClick={() => {
                    promo("");
                    setQuote(null);
                    say("");
                  }}
                >
                  {t("Remove code", "إزالة الكود")}
                </button>
              </div>
            )}
          </div>
          {total > 0 && config.instapayEnabled && (
            <p className="flex items-center gap-2 text-sm font-semibold text-teal-800">
              <span className="w-2 h-2 rounded-full bg-teal-600" />
              {t(
                "InstaPay · transfer and upload a receipt",
                "إنستا باي · حوّل المبلغ وارفع الإيصال",
              )}
            </p>
          )}
          <p className="text-sm">
            {t(
              "Your 20-minute reservation starts only when you continue.",
              "مهلة الحجز ٢٠ دقيقة وبتبدأ بس لما تدوس كمّل.",
            )}
          </p>
          <button
            className="cv-btn"
            disabled={busy || (!!code && typeof quote !== "number")}
            onClick={requestHold}
          >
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
              <option value="paymob">
                {config.paymobIsLive ? "Paymob" : "Paymob · TEST"}
              </option>
            </select>
          )}
          {total > 0 && method === "paymob" && (
            <p className="cv-hint">
              {config.paymobIsLive
                ? t(
                    "Continue to secure payment on Paymob. Your tickets appear after confirmation.",
                    "هتكمّل الدفع على Paymob وتذاكرك هتظهر بعد تأكيد الدفع.",
                  )
                : t(
                    "Paymob Test Mode · Use test cards only. No valid tickets will be issued.",
                    "اختبار Paymob فقط. استخدم كروت الاختبار. التذاكر دي مش صالحة للدخول.",
                  )}
            </p>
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
                            onClick={() =>
                              sessionStorage.setItem("cv-transfer", "started")
                            }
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
                  {returned && (
                    <p className="cv-hint">
                      {t(
                        "Already transferred? Upload the receipt below. Do not send another payment.",
                        "حوّلت؟ ارفع الإيصال هنا من غير ما تحوّل تاني.",
                      )}
                    </p>
                  )}
                  <h2 id="submit-receipt" className="text-xl font-bold">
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
            {busy && file && (
              <div role="status">
                <progress
                  className="w-full accent-teal-700"
                  value={progress}
                  max="100"
                />
                {progress < 100
                  ? progress + "%"
                  : t("Saving receipt…", "بنحفظ الإيصال…")}
              </div>
            )}
            <button
              className="cv-btn"
              disabled={
                busy ||
                !!(total && method === "instapay" && !file) ||
                !remaining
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
        <p
          className="cv-hint sticky bottom-3 shadow-lg border border-teal-200 z-10"
          role="status"
        >
          {msg}
        </p>
      )}
      <Help />
    </section>
  );
}
