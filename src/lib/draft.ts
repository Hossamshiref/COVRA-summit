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
