import { summit, times, calendarDates } from "@/lib/event";
export function GET() {
  return new Response(
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//COVRA//Summit//EN",
      "BEGIN:VEVENT",
      "UID:summit-2027@covra.site",
      "DTSTAMP:20261224T000000Z",
      "DTSTART:" + calendarDates[0],
      "DTEND:" + calendarDates[1],
      "SUMMARY:" + summit.name,
      "LOCATION:" + summit.venue.replaceAll(",", "\\,"),
      "DESCRIPTION:" + times,
      "URL:" + summit.map,
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n"),
    {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": "attachment; filename=covra.ics",
      },
    },
  );
}
