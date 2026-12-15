import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const accept = req.headers.get("accept") || "";
  const isBrowserForm = accept.includes("text/html");

  const response = isBrowserForm
    ? NextResponse.redirect(new URL("/admin/login", req.url), { status: 303 })
    : NextResponse.json({ success: true });

  response.cookies.set("covra_admin_session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: new Date(0),
    path: "/",
  });
  return response;
}
