import { summit, venue } from "./event";
export const defaults = { doors: "09:00", start: "10:00", end: "18:00" };
export type Schedule = typeof defaults;
export function validSchedule(s: Schedule) {
  return (
    !!s &&
    [s.doors, s.start, s.end].every(
      (v) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v),
    ) &&
    s.doors <= s.start &&
    s.start < s.end
  );
}
function label(value: string, ar = false) {
  const [h, m] = value.split(":").map(Number);
  const number = (h % 12 || 12) + (m ? ":" + String(m).padStart(2, "0") : "");
  return ar
    ? number.replace(/\d/g, (n) => "٠١٢٣٤٥٦٧٨٩"[Number(n)]) +
        (h < 12 ? " صباحًا" : " مساءً")
    : number + (h < 12 ? " AM" : " PM");
}
export function describe(s: Schedule) {
  const doors = label(s.doors),
    start = label(s.start),
    end = label(s.end);
  const iso = (t: string) => "2027-01-30T" + t + ":00+02:00";
  const startISO = iso(s.start),
    endISO = iso(s.end);
  const times = `Doors open ${doors} · Program ${start} – ${end} (Cairo)`;
  const calendarDates = [startISO, endISO].map((d) =>
    new Date(d).toISOString().replace(/[-:]/g, "").replace(".000", ""),
  );
  const calendarURL =
    "https://calendar.google.com/calendar/render?" +
    new URLSearchParams({
      action: "TEMPLATE",
      text: summit.name,
      dates: calendarDates.join("/"),
      location: venue.address,
      details: times + " " + venue.map,
    });
  return {
    doors,
    start,
    end,
    startISO,
    endISO,
    times,
    calendarDates,
    calendarURL,
    doorsAr: label(s.doors, true),
    startAr: label(s.start, true),
    endAr: label(s.end, true),
  };
}
