import "server-only";
import { one, q } from "@/lib/db/sql";

/** A reporting window in IST days, with the same-length window before it for comparison. */
export type Range = { days: number; from: string; to: string; prevFrom: string; prevTo: string; labels: string[] };
export function range(days: number): Range {
  const today = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  const d = (n: number) => new Date(Date.parse(`${today}T00:00:00Z`) - n * 86400000).toISOString().slice(0, 10);
  const labels = Array.from({ length: days }, (_, i) => d(days - 1 - i));
  return { days, from: d(days - 1), to: today, prevFrom: d(2 * days - 1), prevTo: d(days), labels };
}
export const dayLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const IST = "(ts at time zone 'Asia/Kolkata')";
const inR = (a = "$1", b = "$2") => `${IST}::date between ${a}::date and ${b}::date`;

/* ------------------------------------------------------------------ website */

export async function webTotals(from: string, to: string) {
  return one<{ visitors: number; visits: number; pageviews: number; engaged_ms: number; bounces: number; conversions: number }>(
    `with e as (select * from web_events where ${inR()})
     select (select coalesce(sum(n), 0)::int from (select count(distinct visitor) n from e where kind = 'pageview' group by ${IST}::date) d) visitors,
            (select count(*)::int from e where is_entry) visits,
            (select count(*)::int from e where kind = 'pageview') pageviews,
            (select coalesce(sum(engaged_ms), 0)::bigint from e where kind = 'engage') engaged_ms,
            (select count(*)::int from e x where x.is_entry and not exists (select 1 from web_events y where y.visitor = x.visitor and y.kind = 'pageview' and y.ts > x.ts and y.ts < x.ts + interval '30 minutes')) bounces,
            (select count(*)::int from e where kind = 'event' and name = 'form_submit') conversions`, [from, to]);
}

export async function webDaily(r: Range) {
  const rows = await q<{ day: string; visitors: number; pageviews: number; conversions: number }>(
    `select ${IST}::date::text as day, count(distinct visitor) filter (where kind = 'pageview')::int visitors, count(*) filter (where kind = 'pageview')::int pageviews,
            count(*) filter (where kind = 'event' and name = 'form_submit')::int conversions
     from web_events where ${inR()} group by 1`, [r.from, r.to]);
  const by = new Map(rows.map((x) => [x.day, x]));
  return r.labels.map((d) => by.get(d) ?? { day: d, visitors: 0, pageviews: 0, conversions: 0 });
}

export const webPages = (from: string, to: string, limit = 12) => q<{ path: string; views: number; visitors: number; avg_ms: number; entries: number }>(
  `select p.path, p.views, p.visitors, coalesce(g.avg_ms, 0)::int avg_ms, p.entries from
     (select path, count(*)::int views, count(distinct visitor)::int visitors, count(*) filter (where is_entry)::int entries from web_events where kind = 'pageview' and ${inR()} group by path) p
     left join (select path, avg(engaged_ms) avg_ms from web_events where kind = 'engage' and ${inR()} group by path) g using (path)
   order by p.views desc limit ${limit}`, [from, to]);

/** Visits and the forms sent in those visits, by where the visit came from. */
export const webSources = (from: string, to: string, by: "source" | "campaign" = "source") => q<{ key: string; visits: number; conversions: number }>(
  `with entries as (select visitor, ts, coalesce(${by === "campaign" ? "campaign" : "source"}, ${by === "campaign" ? "'(none)'" : "'Direct'"}) k from web_events where is_entry and ${inR()}),
        conv as (select c.visitor, c.ts, (select e.k from entries e where e.visitor = c.visitor and e.ts <= c.ts order by e.ts desc limit 1) k
                 from web_events c where c.kind = 'event' and c.name = 'form_submit' and ${inR("$1", "$2").replace(/ts/g, "c.ts")})
   select e.k as key, count(*)::int visits, (select count(*)::int from conv where conv.k = e.k) conversions from entries e group by e.k order by visits desc limit 15`, [from, to]);

export const webBreakdown = (col: "country" | "city" | "device" | "browser" | "os" | "region", from: string, to: string, limit = 10) => q<{ key: string; visits: number }>(
  `select coalesce(${col === "city" ? "city || coalesce(', ' || country, '')" : col}, 'Unknown') as key, count(*)::int visits from web_events where is_entry and ${inR()} group by 1 order by 2 desc limit ${limit}`, [from, to]);

export const webEvents = (from: string, to: string) => q<{ name: string; detail: string | null; n: number }>(
  `select name, coalesce(props->>'form', props->>'to', props->>'label', props->>'slug', props->>'path', props->>'file') detail, count(*)::int n
   from web_events where kind = 'event' and ${inR()} group by 1, 2 order by 3 desc limit 25`, [from, to]);

export async function webHours(from: string, to: string) {
  const rows = await q<{ dow: number; h: number; n: number }>(
    `select extract(isodow from ${IST})::int dow, (extract(hour from ${IST})::int / 3) h, count(*)::int n from web_events where kind = 'pageview' and ${inR()} group by 1, 2`, [from, to]);
  const grid = Array.from({ length: 7 }, () => Array(8).fill(0));
  for (const r of rows) grid[r.dow - 1][r.h] = r.n;
  return grid;
}

export const webLive = () => one<{ visitors: number; pages: string[] }>(
  `select count(distinct visitor)::int visitors, coalesce((select array_agg(path) from (select path from web_events where kind = 'pageview' and ts > now() - interval '30 minutes' group by path order by count(*) desc limit 5) t), '{}') pages
   from web_events where ts > now() - interval '30 minutes'`);

/** How many people open each form page and how many send it. */
export const webFunnels = (from: string, to: string) => q<{ form: string; path: string; views: number; sent: number }>(
  `with f(form, path) as (values ('candidate', '/register/candidate'), ('audience', '/register/audience'), ('contact', '/contact'), ('recruiter', '/for-recruiters'), ('college', '/for-colleges'), ('sponsor', '/sponsors'))
   select f.form, f.path, (select count(*)::int from web_events where kind = 'pageview' and path = f.path and ${inR()}) views,
          (select count(*)::int from web_events where kind = 'event' and name = 'form_submit' and props->>'form' = f.form and ${inR()}) sent
   from f`, [from, to]);

/* ------------------------------------------------------------------ social */

export type PlatformSummary = { platform: string; name: string | null; handle: string | null; status: string; error: string | null; last_sync_at: string | null;
  followers: number | null; followersPrev: number | null; views: number; reach: number; engagements: number; clicks: number; posts: number; series: (number | null)[]; viewsSeries: (number | null)[] };

export async function socialSummary(r: Range): Promise<PlatformSummary[]> {
  const accts = await q<{ platform: string; account_id: string; account_name: string | null; account_handle: string | null; status: string; error: string | null; last_sync_at: string | null }>(
    "select platform, account_id, account_name, account_handle, status, error, last_sync_at from social_connections where status <> 'disconnected' order by platform");
  const out: PlatformSummary[] = [];
  for (const a of accts) {
    const days = await q<{ day: string; followers: number | null; views: number | null; reach: number | null; engagements: number | null; website_clicks: number | null }>(
      "select day::text, followers, views, reach, engagements, website_clicks from social_account_daily where platform = $1 and account_id = $2 and day between $3::date and $4::date order by day", [a.platform, a.account_id, r.prevFrom, r.to]);
    const cur = days.filter((d) => d.day >= r.from), prev = days.filter((d) => d.day < r.from);
    const lastF = (list: typeof days) => [...list].reverse().find((d) => d.followers !== null)?.followers ?? null;
    let carry: number | null = lastF(prev);
    const series = r.labels.map((day) => { const d = cur.find((x) => x.day === day); if (d?.followers !== null && d?.followers !== undefined) carry = d.followers; return carry; });
    const posts = await one<{ n: number }>(`select count(*)::int n from social_media where platform = $1 and account_id = $2 and (posted_at at time zone 'Asia/Kolkata')::date between $3::date and $4::date`, [a.platform, a.account_id, r.from, r.to]);
    const sum = (k: "views" | "reach" | "engagements" | "website_clicks") => cur.reduce((s, d) => s + Number(d[k] ?? 0), 0);
    out.push({ platform: a.platform, name: a.account_name, handle: a.account_handle, status: a.status, error: a.error, last_sync_at: a.last_sync_at,
      followers: lastF(cur) ?? lastF(prev), followersPrev: lastF(prev) ?? cur.find((d) => d.followers !== null)?.followers ?? null,
      views: sum("views"), reach: sum("reach"), engagements: sum("engagements"), clicks: sum("website_clicks"), posts: posts?.n ?? 0,
      series, viewsSeries: r.labels.map((day) => { const v = cur.find((x) => x.day === day)?.views; return v === undefined || v === null ? null : Number(v); }) });
  }
  return out;
}

export type ContentRow = { id: string; platform: string; title: string; permalink: string | null; thumb: string | null; posted_at: string | null; media_type: string | null; post_id: string | null;
  views: number; reach: number; likes: number; comments: number; shares: number; saves: number; engagements: number; source: "synced" | "typed" };

/** Every live piece of content in the window: synced from the platforms, plus numbers typed in by the team for platforms that aren't connected. */
export async function content(from: string, to: string): Promise<ContentRow[]> {
  const num = (k: string) => `coalesce((m.metrics->>'${k}')::numeric, 0)`;
  const synced = await q<ContentRow>(
    `select m.id, m.platform, coalesce(p.title, left(regexp_replace(coalesce(m.caption, ''), '\\s+', ' ', 'g'), 80), m.media_type) title, m.permalink, m.thumbnail_url thumb, m.posted_at, m.media_type, m.post_id,
            ${num("views")}::float views, ${num("reach")}::float reach, ${num("likes")}::float likes, ${num("comments")}::float comments, ${num("shares")}::float shares, ${num("saves")}::float saves,
            coalesce((m.metrics->>'engagements')::numeric, ${num("likes")} + ${num("comments")} + ${num("shares")} + ${num("saves")})::float engagements, 'synced' source
     from social_media m left join social_posts p on p.id = m.post_id
     where (m.posted_at at time zone 'Asia/Kolkata')::date between $1::date and $2::date`, [from, to]);
  const typed = await q<ContentRow>(
    `select p.id || ':' || k.key id, k.key platform, p.title, p.published_urls->>k.key permalink, null thumb, p.published_at posted_at, p.format media_type, p.id post_id,
            coalesce((k.value->>'views')::numeric, 0)::float views, 0::float reach, coalesce((k.value->>'likes')::numeric, 0)::float likes, coalesce((k.value->>'comments')::numeric, 0)::float comments,
            coalesce((k.value->>'shares')::numeric, 0)::float shares, 0::float saves,
            (coalesce((k.value->>'likes')::numeric, 0) + coalesce((k.value->>'comments')::numeric, 0) + coalesce((k.value->>'shares')::numeric, 0))::float engagements, 'typed' source
     from social_posts p, jsonb_each(p.metrics) k
     where p.status = 'published' and (p.published_at at time zone 'Asia/Kolkata')::date between $1::date and $2::date
       and not exists (select 1 from social_media m where m.post_id = p.id and m.platform = k.key)`, [from, to]);
  return [...synced, ...typed];
}

/** When content posted gets the most engagement, by weekday and 3-hour block (IST). */
export function bestTimes(rows: ContentRow[]) {
  const sum = Array.from({ length: 7 }, () => Array(8).fill(0)), cnt = Array.from({ length: 7 }, () => Array(8).fill(0));
  for (const r of rows) {
    if (!r.posted_at) continue;
    const t = new Date(Date.parse(r.posted_at) + 5.5 * 3600000);
    const dow = (t.getUTCDay() + 6) % 7, h = Math.floor(t.getUTCHours() / 3);
    const rate = r.reach || r.views ? r.engagements / (r.reach || r.views) : 0;
    sum[dow][h] += rate * 100; cnt[dow][h] += 1;
  }
  return { grid: sum.map((row, i) => row.map((v, j) => (cnt[i][j] ? Math.round((v / cnt[i][j]) * 10) / 10 : 0))), counts: cnt };
}

/** Visitors per approximate place (rounded coordinates), for the globe. */
export async function webGeo(from: string, to: string, limit = 120) {
  const rows = await q<{ lat: string; lng: string; city: string | null; country: string | null; n: number }>(
    `select lat, lng, mode() within group (order by city) city, mode() within group (order by country) country, count(distinct visitor)::int n
     from web_events where kind = 'pageview' and lat is not null and lng is not null
       and (ts at time zone 'Asia/Kolkata')::date between $1::date and $2::date
     group by lat, lng order by n desc limit $3`, [from, to, limit]);
  return rows.map((r) => ({ lat: Number(r.lat), lng: Number(r.lng), n: r.n, label: [r.city, r.country].filter(Boolean).join(", ") || "Unknown" }));
}
