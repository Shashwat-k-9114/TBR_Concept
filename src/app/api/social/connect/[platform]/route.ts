import { NextResponse } from "next/server";
import { currentProfile } from "@/lib/auth";
import { providerReady } from "@/lib/social/connections";
import { STATE_COOKIE, authorizeUrl, isPlatform } from "@/lib/social/oauth";

export const runtime = "nodejs";

/** Starts connecting a social account. Founders and the team only. */
export async function GET(req: Request, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params;
  const origin = new URL(req.url).origin;
  const me = await currentProfile();
  if (!me || !(me.role === "founder" || me.role === "team")) return NextResponse.redirect(`${origin}/admin/login`);
  if (!isPlatform(platform)) return NextResponse.redirect(`${origin}/admin/analytics/social?error=unknown`);
  if (!providerReady(platform)) return NextResponse.redirect(`${origin}/admin/analytics/social?setup=${platform}`);
  const { url, state } = authorizeUrl(platform, origin);
  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", path: "/api/social", maxAge: 600 });
  return res;
}
