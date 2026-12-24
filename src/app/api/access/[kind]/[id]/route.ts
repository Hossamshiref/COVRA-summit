import { NextRequest } from "next/server";
import { exchange } from "@/lib/access";
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ kind: string; id: string }> },
) {
  const params = await context.params;
  if (params.kind !== "order" && params.kind !== "ticket")
    return new Response(null, { status: 404 });
  return exchange(
    params.kind,
    params.id,
    req.nextUrl.searchParams.get("token") || "",
  );
}
