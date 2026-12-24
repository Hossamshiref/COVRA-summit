export const summit = {
  name: "COVRA Summit",
  price: 650,
  maxQuantity: 10,
  date: "30 January 2027",
  doors: "9:00 AM",
  start: "10:00 AM",
  end: "6:00 PM",
  startISO: "2027-01-30T10:00:00+02:00",
  endISO: "2027-01-30T18:00:00+02:00",
  venue: "Creativa Innovation Hub, Dokki, Giza",
  map: "https://maps.app.goo.gl/5X8kghvh6QyU7oDJ8",
  phone: "+201029465591",
  email: "covra.team@gmail.com",
  base: (
    process.env.NEXT_PUBLIC_BASE_URL || "https://summit.covra.site"
  ).replace(/\/$/, ""),
};
export const times = `Doors open ${summit.doors} · Program ${summit.start} – ${summit.end} (Cairo)`;
export const calendarDates = [summit.startISO, summit.endISO].map((d) =>
  new Date(d).toISOString().replace(/[-:]/g, "").replace(".000", ""),
);
export const calendarURL =
  "https://calendar.google.com/calendar/render?" +
  new URLSearchParams({
    action: "TEMPLATE",
    text: summit.name,
    dates: calendarDates.join("/"),
    location: summit.venue,
    details: times + " " + summit.map,
  });
export const reference = (id: string) => "CV-" + id.slice(0, 8).toUpperCase();
export type Guest = { name: string; email?: string };
export type Session = {
  time: string;
  title: string;
  titleAr?: string;
  speaker?: string;
  details?: string;
  detailsAr?: string;
};
