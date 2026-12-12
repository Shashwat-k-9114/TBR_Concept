import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { serverClient } from "@/lib/supa/server";

const safe = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/portal");

/** Lands the magic link: exchanges the PKCE code (or token hash) for a session cookie, then continues. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = safe(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const sb = await serverClient();
  const { error } = code
    ? await sb.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await sb.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("missing code") };
  const dest = new URL(error ? (next.startsWith("/admin") ? "/admin/login" : "/portal/login") : next, url.origin);
  if (error) dest.searchParams.set("expired", "1");
  return NextResponse.redirect(dest);
}
