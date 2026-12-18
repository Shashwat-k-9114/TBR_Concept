import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { like, q } from "@/lib/db/sql";
import { PLATFORMS, platformLabel, type Metrics } from "@/lib/social";
import { Empty, Head, Kpi, when } from "@/components/console/ui";
import { LinksForm } from "@/components/console/LinksForm";
import { SocialTabs } from "../tabs";

export const dynamic = "force-dynamic";

const short = (x: number) => x.toFixed(x < 100 ? 1 : 0).replace(/\.0$/, "");
const fmt = (n: number) => (n >= 1e6 ? `${short(n / 1e6)}M` : n >= 1e4 ? `${short(n / 1e3)}k` : n.toLocaleString("en-IN"));
const sum = (m: Metrics, k: "views" | "likes" | "comments" | "shares", only?: string) =>
  Object.entries(m ?? {}).reduce((a, [p, v]) => a + (only && p !== only ? 0 : Number(v?.[k] ?? 0)), 0);

export default async function Library({ searchParams }: { searchParams: Promise<{ p?: string; q?: string; days?: string; logged?: string }> }) {
  await requireStaff("editor");
  const sp = await searchParams;
  const plat = PLATFORMS.some((x) => x.id === sp.p) ? sp.p! : null;
  const days = ["30", "90", "365"].includes(sp.days ?? "") ? Number(sp.days) : null;
  const [rows, events] = await Promise.all([
    q<{ id: string; title: string; format: string; published_at: string | null; published_urls: Record<string, string>; metrics: Metrics; event: string | null }>(
      `select p.id, p.title, p.format, p.published_at, p.published_urls, p.metrics, e.title event
       from social_posts p left join events e on e.id = p.event_id
       where p.status = 'published'
         and ($1::text is null or p.published_urls ? $1)
         and ($2::text is null or p.title ilike $2 or p.caption ilike $2 or p.campaign_tag ilike $2)
         and ($3::int is null or p.published_at > now() - make_interval(days => $3))
       order by p.published_at desc nulls last limit 300`, [plat, sp.q ? like(sp.q) : null, days]),
    q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last"),
  ]);
  const per = PLATFORMS.map((p) => ({ ...p, n: rows.filter((r) => r.published_urls?.[p.id]).length, views: rows.reduce((a, r) => a + sum(r.metrics, "views", p.id), 0) }));
  const base = (o: Record<string, string | null>) => {
    const u = new URLSearchParams();
    const v = { p: plat, q: sp.q ?? null, days: days ? String(days) : null, ...o };
    for (const [k, x] of Object.entries(v)) if (x) u.set(k, x);
    return `/admin/social/library${u.size ? `?${u}` : ""}`;
  };
  return (
    <>
      <Head help="social" title="Published library" lede="Every post that went live, with its link on each platform and the reach numbers the team adds. One place to find a reel to reshare or prove reach to a sponsor."
        actions={<a className="adm-btn" href="/api/console/export?table=social_posts">Export CSV</a>} />
      <SocialTabs current="library" />
      {sp.logged && <p className="con-note" role="status" style={{ marginBottom: 12 }}>Added to the library.</p>}
      <div className="con-kpis">
        <Kpi label="Live posts" value={rows.length} sub={days ? `last ${days} days` : "all time"} />
        <Kpi label="Views logged" value={fmt(rows.reduce((a, r) => a + sum(r.metrics, "views"), 0))} />
        <Kpi label="Likes logged" value={fmt(rows.reduce((a, r) => a + sum(r.metrics, "likes"), 0))} />
        {per.filter((p) => p.n).slice(0, 3).map((p) => <Kpi key={p.id} label={p.label} value={p.n} sub={p.views ? `${fmt(p.views)} views` : undefined} />)}
      </div>
      <div className="con-split">
        <div>
          <form className="con-filters" action="/admin/social/library">
            <input type="search" name="q" defaultValue={sp.q ?? ""} placeholder="Search titles and captions" aria-label="Search" />
            {plat && <input type="hidden" name="p" value={plat} />}{days && <input type="hidden" name="days" value={days} />}
          </form>
          <div className="con-filters con-scroll-x">
            <Link className="con-chip-link" aria-current={!plat ? "page" : undefined} href={base({ p: null })}>All</Link>
            {PLATFORMS.map((p) => <Link key={p.id} className="con-chip-link" aria-current={plat === p.id ? "page" : undefined} href={base({ p: p.id })}><i className="con-plat" data-p={p.id} />{p.label}</Link>)}
            <span className="adm-spacer" />
            {[["30", "30d"], ["90", "90d"], ["365", "1y"]].map(([d, l]) => <Link key={d} className="con-chip-link" aria-current={String(days) === d ? "page" : undefined} href={base({ days: String(days) === d ? null : d })}>{l}</Link>)}
          </div>
          {rows.length === 0 ? <Empty title="Nothing here yet">Paste the links of something already live with the form, or mark a planned post as published.</Empty> : (
            <ul className="con-list">
              {rows.map((r) => (
                <li key={r.id}>
                  <div className="con-list-main">
                    <Link href={`/admin/social/${r.id}`}><b>{r.title}</b></Link>
                    <small className="adm-muted">{r.published_at ? when(r.published_at) : "date unknown"} · {r.format}{r.event ? ` · ${r.event}` : ""}</small>
                    <div className="con-chips">{Object.entries(r.published_urls ?? {}).map(([k, u]) => (
                      <a key={k} className="con-chip-link" href={u} target="_blank" rel="noreferrer" aria-label={`Open on ${platformLabel(k)}`}><i className="con-plat" data-p={k} />{platformLabel(k)}{r.metrics?.[k as keyof Metrics]?.views ? ` · ${fmt(Number(r.metrics[k as keyof Metrics]!.views))}` : ""} ↗</a>
                    ))}</div>
                  </div>
                  <div className="con-list-side">{sum(r.metrics, "views") ? <><b>{fmt(sum(r.metrics, "views"))}</b><small>views</small></> : <small className="adm-muted">no numbers</small>}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <details className="con-card con-collapse" open={rows.length === 0}>
          <summary><h2>Log something already live</h2></summary>
          <p className="adm-muted" style={{ fontSize: "0.85rem", margin: "4px 0 12px" }}>Posted from a phone, a collab, or before the calendar existed? Paste the links and it joins the library.</p>
          <LinksForm events={events} />
        </details>
      </div>
    </>
  );
}
