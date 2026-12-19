import { dbConfigured, one, q } from "@/lib/db/sql";
import { geo, isBot, parseUa, visitorId } from "@/lib/analytics/collect";

export const runtime = "nodejs";

/** Tracked short link: counts the click (not link-preview bots) and forwards with the link's UTM tags. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const home = new URL("/", req.url);
  if (!dbConfigured() || !/^[a-z0-9-]{2,40}$/.test(slug)) return Response.redirect(home, 302);
  const l = await one<{ destination: string; utm_source: string | null; utm_medium: string | null; utm_campaign: string | null; utm_content: string | null }>(
    "select destination, utm_source, utm_medium, utm_campaign, utm_content from tracked_links where slug = $1", [slug]);
  if (!l) return Response.redirect(home, 302);
  const to = new URL(l.destination);
  for (const [k, v] of [["utm_source", l.utm_source], ["utm_medium", l.utm_medium], ["utm_campaign", l.utm_campaign], ["utm_content", l.utm_content]] as const)
    if (v && !to.searchParams.has(k)) to.searchParams.set(k, v);
  const ua = req.headers.get("user-agent") ?? "";
  if (!isBot(ua)) {
    const g = geo(req), d = parseUa(ua);
    await q("update tracked_links set clicks = clicks + 1, last_click_at = now() where slug = $1", [slug]);
    await q(`insert into web_events (visitor, kind, name, path, source, medium, campaign, country, region, city, device, browser, os, props)
             values ($1, 'event', 'go', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)`,
      [await visitorId(req), `/go/${slug}`, l.utm_source, l.utm_medium, l.utm_campaign, g.country, g.region, g.city, d.device, d.browser, d.os, JSON.stringify({ slug })]);
  }
  return new Response(null, { status: 302, headers: { Location: to.toString(), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer-when-downgrade" } });
}
