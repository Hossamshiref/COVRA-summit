import crypto from "crypto";
import QRCode from "qrcode";
import { QRDataPayload, TicketType } from "@/types";

function getQrSecret(): string {
  const secret =
    process.env.QR_SIGNING_SECRET || process.env.PAYMOB_HMAC_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("QR_SIGNING_SECRET is not configured in production");
  }
  return "covra-dev-ticket-signing-secret";
}

/**
 * Creates a cryptographic signature for a ticket payload
 */
export function generateTicketSignature(
  ticketId: string,
  orderId: string,
  timestamp: number,
): string {
  const data = `${ticketId}:${orderId}:${timestamp}`;
  return crypto.createHmac("sha256", getQrSecret()).update(data).digest("hex");
}

/**
 * Creates signed QR payload string
 */
export function createSignedQRPayload(
  ticketId: string,
  orderId: string,
  ticketType: TicketType,
  userName: string,
  timestamp: number = Date.now(),
): string {
  const sig = generateTicketSignature(ticketId, orderId, timestamp);
  const payload: QRDataPayload = {
    ticketId,
    orderId,
    type: ticketType,
    name: userName,
    timestamp,
    sig,
  };
  return JSON.stringify(payload);
}

/**
 * Verifies a QR payload string
 */
export function verifyTicketPayload(payloadString: string): {
  valid: boolean;
  payload?: QRDataPayload;
  error?: string;
} {
  try {
    const payload = JSON.parse(payloadString) as QRDataPayload;
    if (
      !payload.ticketId ||
      !payload.orderId ||
      !payload.timestamp ||
      !payload.sig
    ) {
      return { valid: false, error: "Invalid QR format or missing fields" };
    }

    const expectedSig = generateTicketSignature(
      payload.ticketId,
      payload.orderId,
      payload.timestamp,
    );

    const sigBuf = Buffer.from(String(payload.sig), "utf8");
    const expBuf = Buffer.from(expectedSig, "utf8");
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return {
        valid: false,
        error:
          "Signature mismatch. QR code may be counterfeit or tampered with.",
      };
    }

    return { valid: true, payload };
  } catch {
    return { valid: false, error: "Malformed QR code payload" };
  }
}

/**
 * Generates QR code as base64 Data URL (image/png)
 */
export async function generateQRCodeDataURL(payload: string): Promise<string> {
  // Keep the module grid pixel-aligned in both downloadable formats.
  const modules =
    QRCode.create(payload, { errorCorrectionLevel: "H" }).modules.size + 8;
  return await QRCode.toDataURL(payload, {
    errorCorrectionLevel: "H",
    margin: 4,
    scale: Math.floor(996 / modules),
    color: {
      dark: "#0f2744",
      light: "#ffffff",
    },
  });
}
