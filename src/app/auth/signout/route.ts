import { NextResponse } from "next/server";
import { USER_COOKIE } from "@/lib/session";
import { sameOrigin } from "@/lib/security";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new NextResponse("Forbidden", { status: 403 });
  const to = new URL(req.headers.get("referer")?.includes("/admin") ? "/admin/login" : "/portal/login", req.url);
  const res = NextResponse.redirect(to, { status: 303 });
  res.cookies.set(USER_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
