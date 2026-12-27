import { handleCallback } from "@vercel/queue";
import { drainMail } from "@/lib/booking-mail";
export const maxDuration = 120;

const consume = handleCallback<{ wake: boolean }>(async (message) => {
  if (process.env.VERCEL_ENV !== "production" || message?.wake !== true) return;
  await drainMail();
});
export function POST(request: Request) {
  return consume(request);
}
