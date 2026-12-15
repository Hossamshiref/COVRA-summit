/**
 * Returns the ISO timestamp for the start of the current day in Africa/Cairo,
 * accounting for Egypt DST (+02:00 or +03:00).
 */
export function cairoDayStartIso(now: Date = new Date()): string {
  const dayFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const day = dayFmt.format(now);

  const tzParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    timeZoneName: "shortOffset",
  }).formatToParts(now);

  const rawOffset = tzParts.find((p) => p.type === "timeZoneName")?.value || "GMT+2";
  const match = rawOffset.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  let offset = "+02:00";
  if (match) {
    const sign = match[1];
    const hh = match[2].padStart(2, "0");
    const mm = (match[3] || "00").padStart(2, "0");
    offset = `${sign}${hh}:${mm}`;
  }

  return `${day}T00:00:00${offset}`;
}
