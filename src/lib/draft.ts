import { Guest } from "./event";
export type Draft = {
  name: string;
  email: string;
  phone: string;
  job: string;
  company: string;
  quantity: number;
  guests: Guest[];
};
export type Hold = {
  id: string;
  amount: number;
  expires: string;
  reference?: string;
  code: string;
};
export function readDraft<T>(key: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem("cv-" + key) || "null");
  } catch {
    return null;
  }
}
export function saveDraft(key: string, value: unknown) {
  try {
    if (value === null) sessionStorage.removeItem("cv-" + key);
    else sessionStorage.setItem("cv-" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export const digits = (s: string) =>
  s.replace(/[٠-٩]/g, (x) => String(x.charCodeAt(0) - 1632));

const orderId = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

// Pointers only. Access still requires the order-specific HttpOnly cookie.
// Do not persist the provider URL, the payment secret or the customer's details.
export function recentOrderPath(sameTabOnly = false) {
  const last = readDraft<{ id: string; until: number }>("submitted");
  if (last && last.until > Date.now() && orderId.test(last.id))
    return "/order/" + last.id;
  if (!sameTabOnly) {
    try {
      const id = document.cookie.match(/(?:^|;\s*)cv_recent=([^;]+)/)?.[1];
      if (id && orderId.test(id)) return "/order/" + id;
    } catch {
      /* Cookies can be disabled. */
    }
  }
  return null;
}

export function rememberSubmission(id: string) {
  if (!orderId.test(id)) throw Error("Invalid booking response");
  const saved = saveDraft("submitted", { id, until: Date.now() + 1200000 });
  try {
    document.cookie =
      "cv_recent=" +
      id +
      "; Path=/; Max-Age=1200; SameSite=Lax" +
      (location.protocol === "https:" ? "; Secure" : "");
    sessionStorage.removeItem("cv-transfer");
  } catch {
    /* The order link is also available on the handoff screen. */
  }
  if (saved) {
    for (const key of [
      "hold",
      "proof",
      "requestId",
      "sent",
      "choice",
      "draft",
      "promo-link",
    ])
      saveDraft(key, null);
  }
  return "/order/" + id;
}
