import { currentSchedule } from "@/lib/schedule-server";
import { describe } from "@/lib/schedule";
import { summit, venue } from "@/lib/event";
// Fold long addresses and map URLs at the iCalendar limit, preserving UTF-8.
function foldLine(value: string) {
  let result = "",
    length = 0;
  for (const char of value) {
    const bytes = Buffer.byteLength(char);
    if (length + bytes > 75) {
      result += "\r\n ";
      length = 1;
    }
    result += char;
    length += bytes;
  }
  return result;
}
export async function GET() {
  const { times, calendarDates } = describe(await currentSchedule());
  return new Response(
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//COVRA//Summit//EN",
      "BEGIN:VEVENT",
      "UID:summit-2027@covra.site",
      "DTSTAMP:20261226T000000Z",
      "SEQUENCE:1",
      "DTSTART:" + calendarDates[0],
      "DTEND:" + calendarDates[1],
      "SUMMARY:" + summit.name,
      "LOCATION:" + venue.address.replaceAll(",", "\\,"),
      "DESCRIPTION:" + times,
      `GEO:${venue.latitude};${venue.longitude}`,
      "URL:" + venue.map,
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ]
      .map(foldLine)
      .join("\r\n"),
    {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": "attachment; filename=covra.ics",
      },
    },
  );
}
