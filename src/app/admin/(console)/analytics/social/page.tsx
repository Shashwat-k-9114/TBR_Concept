import Link from "next/link";
import { requireStaff, isTeam } from "@/lib/auth";
import { headers } from "next/headers";
import { range, dayLabel, socialSummary, content, bestTimes } from "@/lib/analytics/queries";
import { CONNECTABLE, PROVIDERS, connectionSummary, providerReady } from "@/lib/social/connections";
import { disconnectAccount } from "@/lib/actions/analytics";
import { platformLabel } from "@/lib/social";
import { Head, ago, when } from "@/components/console/ui";
import { LineChart } from "@/components/charts/LineChart";
import { compact } from "@/lib/analytics/format";
import { Bars, Stat } from "@/components/charts/Bars";
import { Heatmap } from "@/components/charts/Heatmap";
import { Confirm } from "@/components/console/Buttons";
import { SyncButton } from "@/components/console/SyncButton";
import { AnalyticsNav, daysParam } from "../nav";

export const dynamic = "force-dynamic";
const COLOR: Record<string, string> = { instagram: "var(--ch-ig)", youtube: "var(--ch-yt)", linkedin: "var(--ch-li)" };
const SORTS = { views: "Views", engagements: "Reactions", rate: "Engagement rate" } as const;

export default async function Social({ searchParams }: { searchParams: Promise<{ days?: string; sort?: string; connected?: string; error?: string; setup?: string; p?: string }> }) {
  const me = await requireStaff("editor");
  const team = isTeam(me);
  const sp = await searchParams;
  const r = range(daysParam(sp.days));
  const sort = (sp.sort && sp.sort in SORTS ? sp.sort : "views") as keyof typeof SORTS;
  const [accounts, summary, items, history] = await Promise.all([connectionSummary(), socialSummary(r), content(r.from, r.to), content(range(365).from, r.to)]);
  const shown = items.filter((i) => !sp.p || i.platform === sp.p);
  const rate = (i: (typeof items)[number]) => (i.reach || i.views ? i.engagements / (i.reach || i.views) : 0);
  const ranked = [...shown].sort((a, b) => (sort === "rate" ? rate(b) - rate(a) : b[sort] - a[sort])).slice(0, 15);
  const formats = new Map<string, number[]>();
  for (const i of history) if (i.views && i.media_type) formats.set(i.media_type, [...(formats.get(i.media_type) ?? []), i.views]);
  const best = bestTimes(history);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? "www.thebelievingroom.com"}`;
  return (
    <>
      <Head help="analytics" title="Social analytics" lede="Followers, reach and every post's numbers across Instagram, YouTube and LinkedIn." actions={accounts.length ? <SyncButton /> : undefined} />
      <AnalyticsNav current="/social" days={r.days} team={team} />
      {sp.connected && <div className="con-banner" data-tone="ok"><div><b>{platformLabel(sp.connected)} is connected.</b><small>History is loading in the background; refresh in a minute.</small></div></div>}
      {sp.error && <div className="con-banner" data-tone="bad"><div><b>Couldn&apos;t connect.</b><small>{sp.error === "expired" ? "The sign-in took too long or was opened twice. Try again." : sp.error}</small></div></div>}

      <section className="con-card" style={{ marginBottom: 16 }} id="accounts">
        <div className="con-card-head"><h2>Accounts</h2><small className="adm-muted">Numbers refresh every 6 hours</small></div>
        <ul className="con-list con-list-flush">
          {CONNECTABLE.map((p) => {
            const a = accounts.find((x) => x.platform === p);
            const ready = providerReady(p);
            return (
              <li key={p} className="acct-row">
                <div>
                  <b><i className="con-plat" data-p={p} /> {PROVIDERS[p].label}</b>
                  {a ? <small className="adm-muted" style={{ display: "block" }}>{a.account_name}{a.account_handle ? ` · ${a.account_handle}` : ""} · {a.status === "active" ? (a.last_sync_at ? `updated ${ago(a.last_sync_at)}` : "loading…") : <span style={{ color: "var(--adm-danger)" }}>{a.error ?? a.status}</span>}</small>
                    : <small className="adm-muted" style={{ display: "block" }}>Not connected{ready ? "" : " · needs a one-time setup by the CTO"}</small>}
                  {a?.token_expires_at && p === "linkedin" && <small className="adm-muted" style={{ display: "block" }}>LinkedIn access lasts until {when(a.token_expires_at)}; reconnect before then.</small>}
                </div>
                {team && (
                  <div className="acct-actions">
                    {ready ? <a className={`adm-btn${a ? "" : " adm-btn-primary"}`} href={`/api/social/connect/${p}`}>{a ? (a.status === "active" ? "Reconnect" : "Connect again") : "Connect"}</a>
                      : <a className="adm-btn" href={`#setup-${p}`}>How to set up</a>}
                    {a && <form action={disconnectAccount.bind(null, a.id)}><Confirm kind="default" message={`Disconnect ${PROVIDERS[p].label}? Numbers already collected are kept.`}>Disconnect</Confirm></form>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="adm-muted" style={{ fontSize: "0.8rem", marginTop: 8 }}>Connected accounts also publish scheduled posts automatically. Only totals are collected; never follower lists or anyone&apos;s profile.</p>
      </section>

      {summary.length > 0 && (
        <div className="plat-grid" style={{ marginBottom: 16 }}>
          {summary.map((s) => (
            <section key={s.platform} className="con-card">
              <div className="con-card-head"><h2><i className="con-plat" data-p={s.platform} /> {platformLabel(s.platform)}</h2><Link href={`?days=${r.days}&p=${s.platform}#content`} className="adm-link">Posts →</Link></div>
              <div className="stats" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                <Stat label={s.platform === "youtube" ? "Subscribers" : "Followers"} value={s.followers} prev={s.followersPrev} />
                <Stat label={s.platform === "linkedin" ? "Impressions" : "Views"} value={s.views} format={compact} />
                <Stat label="Engagement" value={s.engagements} format={compact} hint={s.reach || s.views ? `${((s.engagements / (s.reach || s.views)) * 100).toFixed(1)}% of ${s.reach ? "reach" : "views"}` : undefined} />
                <Stat label={s.platform === "instagram" ? "Website taps" : s.platform === "linkedin" ? "Clicks" : "New posts"} value={s.platform === "youtube" ? s.posts : s.clicks} />
              </div>
              <h3 style={{ fontSize: "0.8rem", color: "var(--fg-faint)", margin: "6px 0" }}>Followers</h3>
              <LineChart title={`${platformLabel(s.platform)} followers`} labels={r.labels.map(dayLabel)} series={[{ name: "Followers", color: COLOR[s.platform], values: s.series }]} height={140} fromZero={false} />
              <h3 style={{ fontSize: "0.8rem", color: "var(--fg-faint)", margin: "10px 0 6px" }}>{s.platform === "linkedin" ? "Impressions" : "Views"} per day</h3>
              <LineChart title={`${platformLabel(s.platform)} views per day`} labels={r.labels.map(dayLabel)} series={[{ name: "Views", color: COLOR[s.platform], values: s.viewsSeries }]} height={140} />
            </section>
          ))}
        </div>
      )}

      <section className="con-card" id="content" style={{ marginBottom: 16 }}>
        <div className="con-card-head"><h2>Posts in the last {r.days} days</h2>
          <nav className="range" aria-label="Sort">{Object.entries(SORTS).map(([k, l]) => <Link key={k} href={`?days=${r.days}${sp.p ? `&p=${sp.p}` : ""}&sort=${k}#content`} aria-current={sort === k ? "page" : undefined}>{l}</Link>)}</nav></div>
        <div className="con-filters con-scroll-x">
          <Link className="con-chip-link" aria-current={!sp.p ? "page" : undefined} href={`?days=${r.days}&sort=${sort}#content`}>All</Link>
          {["instagram", "youtube", "linkedin", "x", "facebook"].filter((p) => items.some((i) => i.platform === p)).map((p) => <Link key={p} className="con-chip-link" aria-current={sp.p === p ? "page" : undefined} href={`?days=${r.days}&sort=${sort}&p=${p}#content`}><i className="con-plat" data-p={p} />{platformLabel(p)}</Link>)}
        </div>
        {ranked.length === 0 ? <p className="adm-muted">No posts with numbers in this period. {accounts.length ? "" : "Connect an account above, or type views and likes on a published post."}</p> : (
          <ul className="con-list con-list-flush">
            {ranked.map((i) => (
              <li key={i.id}>
                <div className="media-row" style={{ width: "100%", padding: "0.6rem 0" }}>
                  {i.thumb ? <img src={i.thumb} alt="" loading="lazy" width={52} height={52} referrerPolicy="no-referrer" /> : <span className="ph" aria-hidden />}
                  <div className="con-list-main">
                    {i.post_id ? <Link href={`/admin/social/${i.post_id}`}><b>{i.title}</b></Link> : <b>{i.title}</b>}
                    <small className="adm-muted"><i className="con-plat" data-p={i.platform} /> {i.media_type ?? "post"} · {i.posted_at ? when(i.posted_at) : ""}{i.source === "typed" ? " · typed in" : ""}{i.permalink && <> · <a href={i.permalink} target="_blank" rel="noreferrer">open ↗</a></>}</small>
                    <small className="adm-muted">{i.likes ? `${compact(i.likes)} likes · ` : ""}{i.comments ? `${compact(i.comments)} comments · ` : ""}{i.shares ? `${compact(i.shares)} shares · ` : ""}{i.saves ? `${compact(i.saves)} saves · ` : ""}{rate(i) ? `${(rate(i) * 100).toFixed(1)}% engagement` : ""}</small>
                  </div>
                  <div className="con-list-side"><b>{compact(sort === "rate" ? rate(i) * 100 : i[sort])}{sort === "rate" ? "%" : ""}</b><small>{sort === "rate" ? "engaged" : sort === "views" ? (i.platform === "linkedin" ? "impressions" : "views") : "interactions"}</small></div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="con-ops">
        <section className="con-card"><h2>Which formats get watched</h2><small className="adm-muted">Average views per post, last 12 months</small>
          <Bars rows={[...formats].map(([k, v]) => ({ label: k[0].toUpperCase() + k.slice(1), value: Math.round(v.reduce((a, b) => a + b, 0) / v.length), sub: `${v.length} posts` })).sort((a, b) => b.value - a.value)} format={compact} empty="Needs a few posts with view counts." /></section>
        <section className="con-card"><h2>Best time to post (IST)</h2>
          <Heatmap title="Average engagement rate by posting time" rows={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]} cols={["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"]} values={best.grid} unit="% engagement" note="Average engagement of posts published at each time, last 12 months." /></section>
      </div>

      {team && CONNECTABLE.some((p) => !providerReady(p)) && (
        <section className="con-card" style={{ marginTop: 16 }}>
          <h2>One-time setup (for the CTO)</h2>
          <p className="adm-muted" style={{ fontSize: "0.85rem" }}>Each platform needs an app registered once. Add the keys in Vercel → Settings → Environment Variables, redeploy, then press Connect above.</p>
          {CONNECTABLE.filter((p) => !providerReady(p)).map((p) => (
            <details key={p} id={`setup-${p}`} className="con-collapse" style={{ borderTop: "1px solid var(--line)", padding: "0.75rem 0" }}>
              <summary><b><i className="con-plat" data-p={p} /> {PROVIDERS[p].label}</b></summary>
              <ol style={{ margin: "0.6rem 0 0", paddingLeft: "1.2rem", display: "grid", gap: 6, fontSize: "0.86rem" }}>
                <li>{PROVIDERS[p].needs}</li>
                {p === "instagram" && <li>At developers.facebook.com create an app, add the <b>Instagram</b> product with <b>Instagram login</b>, and request {PROVIDERS[p].scopes.join(", ")}. Publishing and insights need Meta&apos;s app review before anyone outside the app&apos;s testers can connect.</li>}
                {p === "youtube" && <li>At console.cloud.google.com create a project, switch on <b>YouTube Data API v3</b> and <b>YouTube Analytics API</b>, set up the OAuth consent screen and create a <b>Web application</b> OAuth client. Uploads stay private until Google&apos;s YouTube API audit is passed.</li>}
                {p === "linkedin" && <li>At linkedin.com/developers create an app linked to the company page and apply for the <b>Community Management API</b>. Approval can take a few weeks.</li>}
                <li>Allowed redirect URL: <code>{origin}/api/social/callback/{p}</code> (add one for each address the console is opened on, such as the main domain).</li>
                <li>Vercel variables: <code>{PROVIDERS[p].env[0]}</code> and <code>{PROVIDERS[p].env[1]}</code>.</li>
              </ol>
            </details>
          ))}
        </section>
      )}
    </>
  );
}
