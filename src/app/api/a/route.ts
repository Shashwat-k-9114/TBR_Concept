import { dbConfigured, one, q } from "@/lib/db/sql";
import { cleanPath, geo, isBot, parseUa, sourceOf, visitorId } from "@/lib/analytics/collect";

export const runtime = "nodejs";

const NO = () => new Response(null, { status: 204 });
const KINDS = new Set(["pageview", "event", "engage"]);
const EVENT = /^[a-z][a-z0-9_]{1,39}$/;
const recent = new Map<string, number[]>(); // best-effort flood guard per server instance

/** Collects anonymous page views and events from /a.js. Nothing here identifies a person. */
export async function POST(req: Request) {
  if (!dbConfigured()) return NO();
  const ua = req.headers.get("user-agent") ?? "";
  if (isBot(ua) || req.headers.get("sec-gpc") === "1" || req.headers.get("dnt") === "1") return NO();
  // Signed-in people (the team, candidates in the portal) aren't counted.
  if ((req.headers.get("cookie") ?? "").includes("tbr_session=")) return NO();
  const raw = await req.text();
  if (raw.length > 4096) return NO();
  let b: { k?: string; n?: string | null; p?: string; t?: string; r?: string | null; u?: Record<string, string>; l?: string; x?: Record<string, unknown> | null; e?: number | null };
  try { b = JSON.parse(raw); } catch { return NO(); }
  if (!b.k || !KINDS.has(b.k) || typeof b.p !== "string") return NO();
  if (b.k === "event" && !(b.n && EVENT.test(b.n))) return NO();
  const path = cleanPath(b.p);
  if (/^\/(admin|portal|api|unsubscribe)(\/|$)/.test(path)) return NO();

  const visitor = await visitorId(req);
  const now = Date.now(), hits = (recent.get(visitor) ?? []).filter((t) => now - t < 60000);
  if (hits.length > 60) return NO();
  hits.push(now); recent.set(visitor, hits);
  if (recent.size > 5000) recent.clear();

  const host = new URL(req.url).hostname.replace(/^www\./, "");
  let ref: string | null = null;
  try { ref = b.r ? new URL(b.r).hostname.replace(/^www\./, "") : null; } catch { ref = null; }
  if (ref === host || ref?.endsWith(".vercel.app")) ref = null;
  const u = b.u ?? {};
  const s = (v: unknown, n = 100) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
  const { device, browser, os } = parseUa(ua);
  const props = b.x && typeof b.x === "object" ? Object.fromEntries(Object.entries(b.x).slice(0, 8).map(([k, v]) => [k.slice(0, 30), typeof v === "string" ? v.slice(0, 120) : typeof v === "number" || typeof v === "boolean" ? v : null])) : {};
  const entry = b.k === "pageview" ? !(await one("select 1 from web_events where visitor = $1 and ts > now() - interval '30 minutes' limit 1", [visitor])) : false;
  const g = geo(req);
  await q(
    `insert into web_events (visitor, kind, name, path, title, referrer, source, medium, campaign, content, country, region, city, device, browser, os, lang, is_entry, engaged_ms, props, lat, lng)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20::jsonb, $21, $22)`,
    [visitor, b.k, b.k === "event" ? b.n : null, path, s(b.t, 120), b.k === "pageview" ? ref : null, b.k === "pageview" ? sourceOf(ref, s(u.source)) : null,
      s(u.medium, 60), s(u.campaign, 80), s(u.content, 80), g.country, g.region, g.city, device, browser, os, s(b.l, 12),
      entry, b.k === "engage" && typeof b.e === "number" ? Math.max(0, Math.min(Math.round(b.e), 3600000)) : null, JSON.stringify(props), b.k === "pageview" ? g.lat : null, b.k === "pageview" ? g.lng : null]);
  return NO();
}
