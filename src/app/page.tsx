import Home from "@/components/Home";
import { supabaseAdmin as db } from "@/lib/supabase";
export const dynamic = "force-dynamic";
export default async function Page() {
  const [sessions, people, partners] = await Promise.all([
    db
      ?.from("summit_settings")
      .select("agenda,poster")
      .eq("published", true)
      .maybeSingle(),
    db
      ?.from("speakers")
      .select("name,role,image_url,bio,badge")
      .eq("is_active", true)
      .order("sort_order"),
    db
      ?.from("sponsors")
      .select("name,tier,image_url,website_url")
      .eq("is_active", true)
      .order("sort_order"),
  ]);
  return (
    <Home
      agenda={sessions?.data?.agenda || []}
      poster={sessions?.data?.poster || null}
      speakers={people?.data || []}
      sponsors={partners?.data || []}
    />
  );
}

export const fetchCache = "force-no-store";
