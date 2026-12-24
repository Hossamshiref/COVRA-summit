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
  return Boolean(process.env.STAFF_ACCOUNTS || process.env.STAFF_PASSWORD);
}

export function verifyStaffPassword(password: string, user: string): boolean {
  if (process.env.STAFF_ACCOUNTS) {
    const accounts = JSON.parse(process.env.STAFF_ACCOUNTS);
    return (
      /^[a-zA-Z0-9_-]{2,40}$/.test(user) &&
      Object.hasOwn(accounts, user) &&
      typeof accounts[user] === "string" &&
      safeEqual(password, accounts[user])
    );
  }
  const expected = process.env.STAFF_PASSWORD;
  if (!expected) return false;
  return safeEqual(password, expected);
}

export function createStaffSessionToken(user: string): string {
  const issuedAt = Date.now();
  const payload = `staff:${issuedAt}:${process.env.STAFF_ACCOUNTS ? user : "staff"}`;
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
    const [role, tsRaw, user] = payload.split(":");
    const issuedAt = Number(tsRaw);

    if (
      process.env.STAFF_ACCOUNTS &&
      (!user || !Object.hasOwn(JSON.parse(process.env.STAFF_ACCOUNTS), user))
    )
      return false;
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

export async function gateInfo(gate: unknown) {
  const token = (await cookies()).get(STAFF_SESSION_COOKIE)?.value;
  const scanned_by =
    token && verifyStaffSessionToken(token)
      ? Buffer.from(token.split(".")[1], "base64url")
          .toString()
          .split(":")[2] || "staff"
      : "admin";
  return {
    scanned_by,
    gate:
      String(gate || "Main")
        .trim()
        .slice(0, 40) || "Main",
  };
}
