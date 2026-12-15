import { cookies } from "next/headers";
import crypto from "crypto";

export const STAFF_SESSION_COOKIE = "covra_staff_session";
const STAFF_SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24 hours

function getStaffSecret(): string {
  const secret =
    process.env.ADMIN_AUTH_SECRET ||
    process.env.QR_SIGNING_SECRET ||
    process.env.PAYMOB_HMAC_SECRET;
  if (secret && secret.length >= 16) return `staff:${secret}`;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Auth secret is not configured in production");
  }
  return "dev-only-covra-staff-secret-do-not-use-in-prod";
}

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function isStaffAuthConfigured(): boolean {
  return Boolean(process.env.STAFF_PASSWORD);
}

export function verifyStaffPassword(password: string): boolean {
  const expected = process.env.STAFF_PASSWORD;
  if (!expected) return false;
  return safeEqual(password, expected);
}

export function createStaffSessionToken(): string {
  const issuedAt = Date.now();
  const payload = `staff:${issuedAt}`;
  const sig = crypto
    .createHmac("sha256", getStaffSecret())
    .update(payload)
    .digest("hex");
  return `${sig}.${Buffer.from(payload).toString("base64url")}`;
}

export function verifyStaffSessionToken(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const [sig, data] = parts;
    if (!sig || !data) return false;

    const payload = Buffer.from(data, "base64url").toString("utf8");
    const [role, tsRaw] = payload.split(":");
    const issuedAt = Number(tsRaw);

    if (role !== "staff" || !Number.isFinite(issuedAt)) return false;
    if (
      Date.now() - issuedAt > STAFF_SESSION_MAX_AGE_MS ||
      issuedAt > Date.now() + 60_000
    ) {
      return false;
    }

    const expected = crypto
      .createHmac("sha256", getStaffSecret())
      .update(payload)
      .digest("hex");

    const sigBuf = Buffer.from(sig, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expBuf.length) return false;

    return crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

export async function isStaffAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(STAFF_SESSION_COOKIE)?.value;
    if (!token) return false;
    return verifyStaffSessionToken(token);
  } catch {
    return false;
  }
}
