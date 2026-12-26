export const summit = {
  name: "COVRA Summit",
  price: 650,
  maxQuantity: 10,
  date: "30 January 2027",
  venue: "Creative Innovation Hub, Giza",
  map: "https://maps.app.goo.gl/5X8kghvh6QyU7oDJ8",
  phone: "+201029465591",
  email: "covra.team@gmail.com",
  base: (
    process.env.NEXT_PUBLIC_BASE_URL || "https://summit.covra.site"
  ).replace(/\/$/, ""),
};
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
