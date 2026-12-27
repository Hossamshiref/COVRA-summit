import { drainMail } from "@/lib/booking-mail";
export const maxDuration = 120;
export const dynamic = "force-dynamic";

// Daily safety net if publishing the wake-up failed or an old deployment expired.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (
    !secret ||
    process.env.VERCEL_ENV !== "production" ||
    request.headers.get("authorization") !== "Bearer " + secret
  )
    return new Response(null, { status: 404 });
  await drainMail();
  return new Response(null, { status: 204 });
}
