// Only these labels cross the wire. Never send URLs, form values, IDs,
// browser fingerprints, exception messages or raw stack traces.
export const screens = [
  "Home",
  "Registration",
  "Checkout",
  "Payment return",
  "Order",
  "Ticket",
  "Ticket lookup",
  "Sponsorship",
  "Referral",
  "Information",
  "Gate",
  "Admin",
] as const;
export const causes = [
  "Network",
  "Script loading",
  "Storage",
  "Rendering",
  "Layout",
  "Timeout",
  "TypeError",
  "ReferenceError",
  "SyntaxError",
  "RangeError",
  "Other",
] as const;
export const browsers = [
  "Instagram",
  "Facebook",
  "Samsung",
  "Edge",
  "Firefox",
  "Chrome",
  "Safari",
  "Other",
] as const;

export function screenName(path: string): (typeof screens)[number] {
  if (path === "/") return "Home";
  if (path === "/register") return "Registration";
  if (path === "/checkout") return "Checkout";
  if (path.startsWith("/checkout/")) return "Payment return";
  if (path.startsWith("/order/")) return "Order";
  if (path.startsWith("/ticket/")) return "Ticket";
  if (path === "/my-tickets" || path.startsWith("/tickets"))
    return "Ticket lookup";
  if (path === "/sponsor") return "Sponsorship";
  if (path.startsWith("/ref/")) return "Referral";
  if (path.startsWith("/staff/")) return "Gate";
  if (path.startsWith("/admin")) return "Admin";
  return "Information";
}

function browserName(): (typeof browsers)[number] {
  const ua = navigator.userAgent;
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "Facebook";
  if (/SamsungBrowser/i.test(ua)) return "Samsung";
  if (/Edg\w*\//.test(ua)) return "Edge";
  if (/Firefox|FxiOS/.test(ua)) return "Firefox";
  if (/Chrome|CriOS/.test(ua)) return "Chrome";
  if (/Safari/.test(ua)) return "Safari";
  return "Other";
}

function classify(message: string): (typeof causes)[number] {
  if (/ChunkLoadError|Loading chunk|dynamically imported module/i.test(message))
    return "Script loading";
  if (/storage|QuotaExceededError|SecurityError/i.test(message))
    return "Storage";
  if (/ResizeObserver/i.test(message)) return "Layout";
  if (/hydration|Minified React error/i.test(message)) return "Rendering";
  if (/timed? ?out/i.test(message)) return "Timeout";
  if (/network|failed to fetch|load failed/i.test(message)) return "Network";
  return (
    causes.find((c) => c.endsWith("Error") && message.includes(c)) ?? "Other"
  );
}

export function watchBrowserErrors(path: string) {
  const seen = new Set<string>();
  const screen = screenName(path);
  function report(event: ErrorEvent | PromiseRejectionEvent) {
    try {
      const thrown = "reason" in event ? event.reason : event.error;
      if (seen.size >= 4 || thrown?.name === "AbortError") return;
      const reason =
        thrown instanceof Error
          ? thrown.name + " " + thrown.message
          : typeof thrown === "string"
            ? thrown
            : "message" in event
              ? event.message
              : "";
      const file =
        "filename" in event && event.filename
          ? new URL(event.filename, location.origin)
          : null;
      const local = file?.origin === location.origin;
      const chunk =
        local && file?.pathname.startsWith("/_next/static/chunks/")
          ? file.pathname.match(/[-.]([a-f0-9]{16})\.js$/)?.[1]
          : undefined;
      const body = JSON.stringify({
        screen,
        kind: event.type === "error" ? "Script" : "Promise",
        cause: classify(reason),
        browser: browserName(),
        layout: window.innerWidth < 768 ? "Mobile" : "Desktop",
        language: document.documentElement.lang === "ar" ? "ar" : "en",
        source: local ? "Site" : file ? "External" : "Unknown",
        chunk,
        line: local && "lineno" in event ? event.lineno : 0,
        column: local && "colno" in event ? event.colno : 0,
      });
      if (seen.has(body)) return;
      seen.add(body);
      void fetch("/api/count", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        keepalive: true,
        body,
      }).catch(() => {});
    } catch {
      // Reporting must never interfere with checkout or cause a second error.
    }
  }
  window.addEventListener("error", report);
  window.addEventListener("unhandledrejection", report);
  return () => {
    window.removeEventListener("error", report);
    window.removeEventListener("unhandledrejection", report);
  };
}
