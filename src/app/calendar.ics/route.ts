import { currentSchedule } from "@/lib/schedule-server";
import { describe } from "@/lib/schedule";
import { summit } from "@/lib/event";
export async function GET() {
  const { times, calendarDates } = describe(await currentSchedule());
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
        "Cache-Control": "no-store",
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": "attachment; filename=covra.ics",
      },
    },
  );
}
