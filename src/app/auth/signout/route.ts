import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supa/server";
import { sameOrigin } from "@/lib/security";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new NextResponse("Forbidden", { status: 403 });
  const sb = await serverClient();
  await sb.auth.signOut();
  const to = new URL(req.headers.get("referer")?.includes("/admin") ? "/admin/login" : "/portal/login", req.url);
  return NextResponse.redirect(to, { status: 303 });
}
