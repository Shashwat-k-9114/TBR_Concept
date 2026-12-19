import "server-only";
import { randomBytes } from "node:crypto";
import { one, q } from "@/lib/db/sql";
import { sha256 } from "@/lib/crypto";

const istDay = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
let saltCache: { day: string; salt: string } | null = null;

/** A random secret for today only. Yesterday's is deleted, so yesterday's visitor hashes can never be recomputed or linked to today's. */
async function todaysSalt() {
  const day = istDay();
  if (saltCache?.day === day) return saltCache.salt;
  await q("insert into web_salts (day, salt) values ($1, $2) on conflict (day) do nothing", [day, randomBytes(32).toString("hex")]);
  const r = await one<{ salt: string }>("select salt from web_salts where day = $1", [day]);
  saltCache = { day, salt: r!.salt };
  return r!.salt;
}

/** Anonymous visitor id: hash of (today's secret, IP, browser). The IP itself is never stored. */
export async function visitorId(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "0.0.0.0";
  const ua = req.headers.get("user-agent") ?? "";
  return sha256(`${await todaysSalt()}|${ip}|${ua}|${new URL(req.url).host}`).slice(0, 24);
}

export const isBot = (ua: string) => !ua || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|meta-externalagent|whatsapp|telegram|discord|curl|python|wget|axios|node-fetch|go-http|java\/|scrapy|phantom|puppeteer|playwright|vercel-screenshot/i.test(ua);

export function parseUa(ua: string) {
  const device = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua) ? "Tablet" : /Mobi|iPhone|iPod|Android.*Mobile|Opera Mini|IEMobile/i.test(ua) ? "Mobile" : "Desktop";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /FBAN|FBAV|Instagram/.test(ua) ? "In-app (Meta)" : /LinkedInApp/.test(ua) ? "In-app (LinkedIn)"
    : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Other";
  const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "Other";
  return { device, browser, os };
}

/** Where a visit came from, in words people use. UTM tags win over the referrer. */
export function sourceOf(refHost: string | null, utmSource: string | null) {
  const s = (utmSource ?? refHost ?? "").toLowerCase();
  if (!s) return "Direct";
  const map: [RegExp, string][] = [
    [/^(ig|instagram)|instagram\.com$/, "Instagram"], [/^(yt|youtube)|youtube\.com$|youtu\.be$/, "YouTube"], [/^(li|linkedin)|linkedin\.com$|lnkd\.in$/, "LinkedIn"],
    [/^(x|twitter)$|^t\.co$|twitter\.com$|x\.com$/, "X"], [/^(fb|facebook)|facebook\.com$|fb\.me$/, "Facebook"], [/^(wa|whatsapp)|whatsapp\.com$|wa\.me$/, "WhatsApp"],
    [/google\./, "Google"], [/bing\.com$/, "Bing"], [/duckduckgo\.com$/, "DuckDuckGo"], [/yahoo\./, "Yahoo"], [/chatgpt\.com$|openai\.com$/, "ChatGPT"],
    [/perplexity\.ai$/, "Perplexity"], [/claude\.ai$/, "Claude"], [/gemini\.google\.com$/, "Gemini"], [/^(email|newsletter|resend)$/, "Email"], [/^(qr|poster|print)$/, "QR / print"],
  ];
  for (const [re, name] of map) if (re.test(s)) return name;
  return utmSource ? utmSource.slice(0, 40) : refHost!;
}

/** Paths that carry a private code are grouped so no ticket or token is ever stored. */
export function cleanPath(p: string) {
  let path = (p || "/").split("?")[0].split("#")[0].slice(0, 200) || "/";
  path = path.replace(/^\/ticket\/[^/]+/, "/ticket/[code]").replace(/^\/invoice\/[^/]+/, "/invoice/[code]").replace(/\/{2,}/g, "/");
  return path.length > 1 ? path.replace(/\/$/, "") : path;
}

export const geo = (req: Request) => {
  const d = (h: string) => { const v = req.headers.get(h); try { return v ? decodeURIComponent(v).slice(0, 80) : null; } catch { return null; } };
  // City-level coordinates, rounded to 0.1° (about 10 km) so they place a dot on the globe and can't pinpoint anyone.
  const c = (h: string, lim: number) => { const n = Number(req.headers.get(h)); return Number.isFinite(n) && Math.abs(n) <= lim && req.headers.get(h) ? Math.round(n * 10) / 10 : null; };
  return { country: d("x-vercel-ip-country"), region: d("x-vercel-ip-country-region"), city: d("x-vercel-ip-city"), lat: c("x-vercel-ip-latitude", 90), lng: c("x-vercel-ip-longitude", 180) };
};

export async function purgeOld(days = 400) {
  await q("delete from web_events where ts < now() - make_interval(days => $1)", [days]);
  await q("delete from web_salts where day < $1::date", [istDay()]);
}
