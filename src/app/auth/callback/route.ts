import { NextResponse } from "next/server";
import { verifyLink } from "@/lib/login";
import { platformConfigured } from "@/lib/auth";

/** The magic link in the sign-in email lands here. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = (url.searchParams.get("t") ?? "").replace(/[^a-f0-9]/g, "");
  const next = platformConfigured() && token.length === 48 ? await verifyLink(token) : null;
  return NextResponse.redirect(new URL(next ?? "/portal/login?expired=1", url.origin), { status: 303 });
}
