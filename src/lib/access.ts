import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { summit } from "./event";
import { isAdminAuthenticated } from "./admin-auth";
type Kind = "order" | "ticket";
function sign(scope: string) {
  const key = process.env.TICKET_ACCESS_SECRET || process.env.ADMIN_AUTH_SECRET;
  if (!key || key.length < 16) throw new Error("Missing ticket access secret");
  return crypto
    .createHmac("sha256", key)
    .update("access:" + scope)
    .digest("base64url");
}
function proof(kind: Kind, id: string) {
  const expiry = Date.now() + 7 * 86400000;
  return expiry + "." + sign([kind, id, expiry].join(":"));
}
function valid(kind: Kind, id: string, token = "") {
  const [expires, mac] = token.split(".");
  if (!mac || !(Number(expires) > Date.now())) return false;
  const expected = Buffer.from(sign([kind, id, expires].join(":")));
  const actual = Buffer.from(mac);
  return (
    expected.length === actual.length &&
    crypto.timingSafeEqual(expected, actual)
  );
}
export function privateLink(kind: Kind, id: string) {
  return `${summit.base}/api/access/${kind}/${id}?token=${proof(kind, id)}`;
}
export function grant(res: NextResponse, kind: Kind, id: string) {
  res.cookies.set(`cv_${kind}_${id}`, proof(kind, id), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: summit.base.startsWith("https:"),
    maxAge: 604800,
  });
  return res;
}
export async function allowed(req: NextRequest, kind: Kind, id: string) {
  return (
    valid(kind, id, req.cookies.get(`cv_${kind}_${id}`)?.value) ||
    (await isAdminAuthenticated())
  );
}
export function exchange(kind: Kind, id: string, token: string) {
  if (!["order", "ticket"].includes(kind) || !valid(kind, id, token))
    return NextResponse.redirect(summit.base + "/my-tickets");
  const res = NextResponse.redirect(summit.base + "/" + kind + "/" + id);
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return grant(res, kind, id);
}

export function bookingId(key: string) {
  const h = crypto
    .createHash("sha256")
    .update(sign("booking:" + key))
    .digest("hex");
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    "4" + h.slice(13, 16),
    "a" + h.slice(17, 20),
    h.slice(20, 32),
  ].join("-");
}
