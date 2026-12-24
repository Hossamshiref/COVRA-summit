import { NextRequest } from "next/server";
import { exchange } from "@/lib/access";
export function GET(
  req: NextRequest,
  { params }: { params: { kind: "order" | "ticket"; id: string } },
) {
  return exchange(
    params.kind,
    params.id,
    req.nextUrl.searchParams.get("token") || "",
  );
}
