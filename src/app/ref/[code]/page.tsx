"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * Public referral entry point.
 * Example: https://summit.covra.site/ref/ahmed
 * Stores the code in sessionStorage and sends the visitor to the homepage.
 * Attribution stays for the rest of the browser session (including later /register → checkout).
 */
export default function ReferralRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const [message, setMessage] = useState("Loading…");

  useEffect(() => {
    const raw = params?.code;
    const code =
      typeof raw === "string"
        ? raw.trim().toLowerCase()
        : Array.isArray(raw)
          ? String(raw[0] || "").trim().toLowerCase()
          : "";

    if (!code || code.length < 1 || code.length > 40) {
      setMessage("Invalid link");
      router.replace("/");
      return;
    }

    // Only allow safe characters for codes
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(code)) {
      setMessage("Invalid link");
      router.replace("/");
      return;
    }

    try {
      sessionStorage.setItem("covra_referral_code", code);
    } catch {
      // sessionStorage may be blocked; still continue
    }

    setMessage("Redirecting…");
    router.replace("/");
  }, [params, router]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-3">
      <Loader2 className="w-7 h-7 animate-spin text-[#0f2744]" />
      <p className="text-sm text-gray-500">{message}</p>
    </div>
  );
}
