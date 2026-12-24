import { createHash } from "crypto";
import { supabaseAdmin } from "./supabase";
export async function rateLimit({
  identifier,
  limit = 10,
  windowMs = 60000,
}: {
  identifier: string;
  limit?: number;
  windowMs?: number;
}) {
  if (!supabaseAdmin) return { success: false, unavailable: true };
  const bucket = createHash("sha256").update(identifier).digest("hex");
  const { data, error } = await supabaseAdmin.rpc("take_attempt", {
    bucket,
    seconds: Math.ceil(windowMs / 1000),
    quota: limit,
  });
  return { success: !error && data === true, unavailable: Boolean(error) };
}
