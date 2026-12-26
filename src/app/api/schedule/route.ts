import { readSchedule, writeSchedule } from "@/lib/schedule-server";
import { validSchedule } from "@/lib/schedule";
import { isAdminAuthenticated } from "@/lib/admin-auth";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json(await readSchedule(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
export async function POST(req: Request) {
  if (!(await isAdminAuthenticated()))
    return new Response(null, { status: 401 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const { doors, start, end } = (await req.json().catch(() => null)) ?? {};
  const s = { doors, start, end };
  if (!validSchedule(s)) return new Response(null, { status: 400 });
  try {
    await writeSchedule(s);
    return Response.json(s);
  } catch {
    return new Response(null, { status: 503 });
  }
}
