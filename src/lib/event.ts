const palace = {
  name: "Sultan Hussein Kamel Palace",
  nameAr: "قصر السلطان حسين كامل",
  district: "Heliopolis, Cairo",
  districtAr: "مصر الجديدة، القاهرة",
  street: "30 El-Orouba Street",
  streetAr: "٣٠ شارع العروبة",
  photo: "/media/sultan-hussein-kamel-palace.png",
};
const address = `${palace.name}, ${palace.street}, ${palace.district}, Egypt`;
export const venue = {
  ...palace,
  label: `${palace.name}, ${palace.district}`,
  labelAr: `${palace.nameAr}، ${palace.districtAr}`,
  address,
  addressAr: `${palace.nameAr}، ${palace.streetAr}، ${palace.districtAr}`,
  map: "https://maps.app.goo.gl/GifhGVLbdc3GxsDb6",
  latitude: 30.0887613,
  longitude: 31.3292584,
};

export const summit = {
  name: "COVRA Summit",
  price: 650,
  maxQuantity: 10,
  date: "30 January 2027",
  phone: "+201029465591",
  email: "covra.team@gmail.com",
  base: (
    process.env.NEXT_PUBLIC_BASE_URL || "https://summit.covra.site"
  ).replace(/\/$/, ""),
};
export const reference = (id: string) => "CV-" + id.slice(0, 8).toUpperCase();
export type Guest = { name: string; email?: string; locale?: "en" | "ar" };
export type ReviewLink = {
  url: string;
  reference: string;
  replace: boolean;
  created: string;
};
export type Session = {
  time: string;
  title: string;
  titleAr?: string;
  speaker?: string;
  details?: string;
  detailsAr?: string;
};
