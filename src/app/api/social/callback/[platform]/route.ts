import { after, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { currentProfile } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { connections, saveConnection } from "@/lib/social/connections";
import { STATE_COOKIE, isPlatform, redirectUri, stateOk } from "@/lib/social/oauth";
import { igExchange, igIdentity } from "@/lib/social/instagram";
import { ytExchange, ytIdentity } from "@/lib/social/youtube";
import { liExchange, liIdentity } from "@/lib/social/linkedin";
import { syncConnection } from "@/lib/social/sync";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(req: Request, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params;
  const u = new URL(req.url);
  const back = (q: string) => NextResponse.redirect(`${u.origin}/admin/analytics/social?${q}`);
  const me = await currentProfile();
  if (!me || !(me.role === "founder" || me.role === "team")) return NextResponse.redirect(`${u.origin}/admin/login`);
  if (!isPlatform(platform)) return back("error=unknown");
  const jar = await cookies();
  const ok = stateOk(jar.get(STATE_COOKIE)?.value, platform, u.searchParams.get("state"));
  jar.delete({ name: STATE_COOKIE, path: "/api/social" });
  if (u.searchParams.get("error")) return back(`error=${encodeURIComponent(u.searchParams.get("error_description") ?? u.searchParams.get("error") ?? "cancelled")}`);
  const code = u.searchParams.get("code");
  if (!ok || !code) return back("error=expired");
  try {
    const uri = redirectUri(u.origin, platform);
    const t = platform === "instagram" ? await igExchange(code, uri) : platform === "youtube" ? await ytExchange(code, uri) : await liExchange(code, uri);
    const id = platform === "instagram" ? await igIdentity(t.token) : platform === "youtube" ? await ytIdentity(t.token) : await liIdentity(t.token);
    await saveConnection({ platform, ...id, token: t.token, refresh: t.refresh, expires_in: t.expires_in, scopes: t.scopes, by: me.id });
    await audit(me.id, "social.connect", "social", null, `Connected ${platform}: ${id.account_name ?? id.account_id}`);
    // First sync backfills history; do it after the redirect so the page loads straight away.
    after(async () => { const c = (await connections()).find((x) => x.platform === platform); if (c) await syncConnection(c, me.id); });
    return back(`connected=${platform}`);
  } catch (e) {
    return back(`error=${encodeURIComponent((e as Error).message.slice(0, 200))}`);
  }
}
