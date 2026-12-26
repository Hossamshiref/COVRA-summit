import { supabaseAdmin } from "./supabase";
import { defaults, validSchedule, type Schedule } from "./schedule";
const storage = () => supabaseAdmin!.storage.from("summit-config");
export async function readSchedule(): Promise<Schedule> {
  const { data, error } = await storage().download("schedule.json");
  if (error || !data) throw Error("Schedule unavailable");
  const s = JSON.parse(await data.text());
  if (!validSchedule(s)) throw Error("Invalid event times");
  return { doors: s.doors, start: s.start, end: s.end };
}
export async function currentSchedule() {
  try {
    return await readSchedule();
  } catch {
    console.error("Schedule unavailable, using default event times");
    return defaults;
  }
}
export async function writeSchedule(s: Schedule) {
  if (!validSchedule(s)) throw Error("Invalid times");
  const { error } = await storage().upload("schedule.json", JSON.stringify(s), {
    contentType: "application/json",
    cacheControl: "0",
    upsert: true,
  });
  if (error) throw error;
}
