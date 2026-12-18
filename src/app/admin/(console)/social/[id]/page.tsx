import { notFound } from "next/navigation";
import { requireStaff, isTeam } from "@/lib/auth";
import { one, q } from "@/lib/db/sql";
import { deletePost } from "@/lib/actions/social";
import { platformLabel, type Metrics } from "@/lib/social";
import { LinksForm } from "@/components/console/LinksForm";
import { instagramConfigured } from "@/lib/instagram";
import type { Media } from "@/lib/media";
import { Head, Pill, when } from "@/components/console/ui";
import { PostEditor, type PostInitial } from "@/components/console/PostEditor";
import { PublishButton } from "@/components/console/PublishButton";
import { Confirm } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function PostPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const me = await requireStaff("editor");
  const { id } = await params;
  const { saved } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const p = await one<PostInitial & { published_urls: Record<string, string>; metrics: Metrics; metrics_at: string | null; published_url: string | null; published_at: string | null; error: string | null; approver: string | null; author: string | null; created_at: string }>(
    `select p.*, coalesce(a.full_name, a.email) approver, coalesce(c.full_name, c.email) author from social_posts p
     left join users a on a.id = p.approved_by left join users c on c.id = p.created_by where p.id = $1`, [id]);
  if (!p) notFound();
  const [staff, events, media, log] = await Promise.all([
    q<{ id: string; label: string }>("select id, coalesce(full_name, email) label from users where role in ('founder', 'team', 'editor') order by 2"),
    q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last"),
    p.media_ids.length ? q<Media & { jpeg_url: string | null }>("select id, alt, width, height, variants, placeholder, jpeg_url from media where id = any($1::uuid[])", [p.media_ids]) : Promise.resolve([]),
    q<{ summary: string; created_at: string; actor: string | null }>("select a.summary, a.created_at, coalesce(u.full_name, u.email) actor from audit_log a left join users u on u.id = a.actor_id where a.entity = 'post' and a.entity_id = $1 order by a.created_at desc limit 20", [id]),
  ]);
  const ordered = p.media_ids.map((m) => media.find((x) => x.id === m)).filter(Boolean) as (Media & { jpeg_url: string | null })[];
  const canPublish = isTeam(me) && ["approved", "scheduled", "failed"].includes(p.status) && p.platforms.includes("instagram") && instagramConfigured();
  return (
    <>
      <Head help="social" eyebrow={`${p.platforms.join(" · ")} ${p.format}${p.scheduled_at ? ` · ${when(p.scheduled_at, true)}` : ""}`} title={p.title} actions={<Pill v={p.status} />}
        lede={[p.author && `By ${p.author}`, p.approver && `approved by ${p.approver}`].filter(Boolean).join(", ") || undefined} />
      {saved && <p className="con-note" role="status" style={{ marginBottom: 12 }}>Saved.</p>}
      {p.error && <p className="con-note" style={{ marginBottom: 12, borderColor: "var(--adm-danger)" }}>Publishing failed: {p.error}</p>}
      {p.status === "published" ? (
        <section className="con-card"><h2>Published {when(p.published_at, true)}</h2>
          <div className="con-chips">{Object.entries(p.published_urls).map(([k, u]) => <a key={k} className="con-chip-link" href={u} target="_blank" rel="noreferrer"><i className="con-plat" data-p={k} />{platformLabel(k)} ↗</a>)}</div>
          {p.caption && <p className="adm-pre" style={{ marginTop: 10 }}>{p.caption}</p>}
        </section>
      ) : (
        <PostEditor staff={staff} events={events} me={me} initial={{ ...p, media: ordered }} />
      )}
      <div className="con-grid con-grid-2" style={{ marginTop: 16 }}>
        <section className="con-card con-form">
          <h2>{p.status === "published" ? "Live links and reach" : "Publish"}</h2>
          {canPublish && <PublishButton id={id} />}
          {p.status !== "published" && <p className="adm-muted" style={{ fontSize: "0.85rem" }}>{instagramConfigured() || !p.platforms.includes("instagram") ? "Posted it yourself? " : "Instagram isn't connected for automatic posting. "}Paste the live link for each platform below and the post moves to Published.</p>}
          <LinksForm postId={id} platforms={p.platforms} urls={p.published_urls} metrics={p.metrics} />
          {p.metrics_at && <small className="adm-muted">Numbers last updated {when(p.metrics_at, true)}</small>}
          {p.status !== "published" && ordered.some((m) => m.jpeg_url) && <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{ordered.map((m, i) => m.jpeg_url && <a key={m.id} className="adm-btn adm-btn-small" href={m.jpeg_url} download target="_blank" rel="noreferrer">Download image {i + 1}</a>)}</div>}
        </section>
        <section className="con-card"><h2>History</h2>
          <ul className="con-timeline">{log.map((l, i) => <li key={i}><time>{when(l.created_at, true)} · {l.actor ?? "System"}</time>{l.summary}</li>)}</ul>
          {isTeam(me) && <form action={deletePost.bind(null, id)} style={{ marginTop: 12 }}><Confirm small message="Delete this post from the calendar? Posts already live on Instagram or elsewhere stay there.">Delete post</Confirm></form>}
        </section>
      </div>
    </>
  );
}
