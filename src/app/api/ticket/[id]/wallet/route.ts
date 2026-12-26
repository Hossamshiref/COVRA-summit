import { currentSchedule } from "@/lib/schedule-server";
import { describe } from "@/lib/schedule";
import { NextRequest, NextResponse } from "next/server";
import { sign } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { db } from "@/lib/supabase";
import { summit, venue } from "@/lib/event";
import { allowed } from "@/lib/access";
import { wallets } from "@/lib/wallets";
import { PKPass } from "passkit-generator";

const e = process.env;
const encode = (x: unknown) =>
  Buffer.from(JSON.stringify(x)).toString("base64url");
const pem = (s: string) => s.replace(/\\n/g, "\n");
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const t = await db.getTicketById(id);
  if (
    !t ||
    !t.order ||
    t.order.payment_status !== "paid" ||
    t.is_used ||
    t.revoked_at ||
    !t.qr_code?.trim() ||
    (!(await allowed(req, "ticket", id)) &&
      !(await allowed(req, "order", t.order_id)))
  )
    return new NextResponse(null, { status: 403 });
  const clock = describe(await currentSchedule());
  const vendor = req.nextUrl.searchParams.get("vendor");
  const name = t.guest_name || t.order.user_name;
  if (vendor === "google" && wallets.google) {
    const classId = e.GOOGLE_WALLET_CLASS!;
    const eventTicketObjects = [
      {
        id: classId.split(".")[0] + "." + id,
        classId,
        state: "ACTIVE",
        ticketHolderName: name,
        linksModuleData: {
          uris: [
            {
              uri: venue.map,
              description: "Open venue in Maps",
              id: "directions",
            },
          ],
        },
        textModulesData: [
          { id: "venue", header: "Venue", body: venue.address },
          { id: "schedule", header: "Cairo time", body: clock.times },
        ],
        barcode: { type: "QR_CODE", value: t.qr_code },
      },
    ];
    const jwt =
      encode({ alg: "RS256", typ: "JWT" }) +
      "." +
      encode({
        iss: e.GOOGLE_WALLET_EMAIL,
        aud: "google",
        typ: "savetowallet",
        iat: Math.floor(Date.now() / 1000),
        origins: [new URL(summit.base).origin],
        payload: { eventTicketObjects },
      });
    const signature = sign(
      "RSA-SHA256",
      Buffer.from(jwt),
      pem(e.GOOGLE_WALLET_KEY!),
    ).toString("base64url");
    const response = NextResponse.redirect(
      "https://pay.google.com/gp/v/save/" + jwt + "." + signature,
    );
    response.headers.set("Cache-Control", "private,no-store");
    return response;
  }
  if (vendor === "apple" && wallets.apple) {
    const icon = await readFile(
      join(process.cwd(), "public", "media", "icon.png"),
    );
    const pass = new PKPass(
      { "icon.png": icon, "icon@2x.png": icon },
      {
        wwdr: pem(e.APPLE_WWDR!),
        signerCert: pem(e.APPLE_CERT!),
        signerKey: pem(e.APPLE_KEY!),
        signerKeyPassphrase: e.APPLE_KEY_PASSWORD,
      },
      {
        serialNumber: id,
        passTypeIdentifier: e.APPLE_PASS_ID,
        teamIdentifier: e.APPLE_TEAM_ID,
        organizationName: "COVRA",
        description: summit.name,
        logoText: summit.name,
      },
    );
    pass.type = "eventTicket";
    pass.primaryFields.push({ key: "name", label: "ATTENDEE", value: name });
    pass.secondaryFields.push(
      { key: "date", label: "DOORS", value: `30 Jan 2027 · ${clock.doors}` },
      { key: "venue", label: "VENUE", value: venue.name },
    );
    pass.backFields.push(
      { key: "address", label: "ADDRESS", value: venue.address },
      { key: "map", label: "MAP", value: venue.map },
      {
        key: "schedule",
        label: "Program",
        value: clock.times,
      },
    );
    pass.setBarcodes({
      format: "PKBarcodeFormatQR",
      message: t.qr_code,
      messageEncoding: "utf-8",
    });
    return new NextResponse(new Uint8Array(pass.getAsBuffer()), {
      headers: {
        "Content-Type": "application/vnd.apple.pkpass",
        "Content-Disposition": "attachment; filename=covra.pkpass",
        "Cache-Control": "private,no-store",
      },
    });
  }
  return new NextResponse(null, { status: 404 });
}
