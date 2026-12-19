import { requireStaff } from "@/lib/auth";
import { storedEpisodes, storedPanelists } from "@/lib/site/lists";
import { deleteEpisode, deletePanelist, saveEpisode, savePanelist } from "@/lib/actions/site";
import { industryOptions } from "@/content/industries";
import { Empty, Field, Head, when } from "@/components/console/ui";
import { Confirm, Submit } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";
type Ep = Awaited<ReturnType<typeof storedEpisodes>>[number];

function EpisodeForm({ ep }: { ep?: Ep }) {
  return (
    <form action={saveEpisode.bind(null, ep?.id ?? null)} className="con-form">
      <div className="con-form-row">
        <Field label="Title"><input name="title" defaultValue={ep?.title} required maxLength={160} placeholder="Season 01, Episode 1: IT & Technology" /></Field>
        <Field label="Type"><select name="kind" defaultValue={ep?.kind ?? "episode"}><option value="episode">Show episode</option><option value="podcast">Podcast</option><option value="clip">Clip</option></select></Field>
      </div>
      <Field label="YouTube link" hint="Paste the link from YouTube's Share button. The video plays on the episode page."><input name="youtube" defaultValue={ep?.youtubeId ? `https://youtu.be/${ep.youtubeId}` : ""} placeholder="https://youtu.be/…" /></Field>
      <Field label="Summary" hint="Two or three sentences. Shown on the card and the episode page."><textarea name="summary" rows={3} defaultValue={ep?.summary} maxLength={1200} /></Field>
      <div className="con-form-row">
        <Field label="Season"><input name="season" type="number" min={1} defaultValue={ep?.season ?? ""} /></Field>
        <Field label="Episode number"><input name="number" type="number" min={1} defaultValue={ep?.number ?? ""} /></Field>
        <Field label="Length (minutes)"><input name="minutes" type="number" min={1} step="0.5" defaultValue={ep?.durationSec ? ep.durationSec / 60 : ""} /></Field>
        <Field label="Released"><input name="released" type="date" defaultValue={ep?.releaseDate ?? ""} /></Field>
      </div>
      <div className="con-form-row">
        <Field label="Industry"><select name="industry" defaultValue={ep?.industry ?? ""}><option value="">None</option>{industryOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
        <Field label="Spotify link (podcasts)"><input name="spotify" defaultValue={ep?.spotifyUrl ?? ""} placeholder="https://open.spotify.com/…" /></Field>
      </div>
      <Field label="Guests" hint="One per line: Name, role. Only people who agreed to be named."><textarea name="guests" rows={2} defaultValue={ep?.guests.map((g) => [g.name, g.role].filter(Boolean).join(", ")).join("\n")} /></Field>
      <Field label="Tags" hint="Comma separated"><input name="tags" defaultValue={ep?.tags.join(", ")} /></Field>
      <Field label="Transcript (optional)" hint="Helps search engines and people who can't play audio."><textarea name="transcript" rows={3} defaultValue={ep?.transcript ?? ""} /></Field>
      <label className="con-check"><input type="checkbox" name="published" defaultChecked={ep ? ep.published !== false : true} /> Show it on the website</label>
      <div><Submit>{ep ? "Save episode" : "Add episode"}</Submit></div>
    </form>
  );
}

export default async function Episodes({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const me = await requireStaff("editor");
  const team = me.role === "founder" || me.role === "team";
  const [eps, people, sp] = await Promise.all([storedEpisodes(true), storedPanelists(), searchParams]);
  return (
    <>
      <Head help="website" eyebrow="Website" title="Episodes and panelists" lede="Add show episodes, podcasts and clips as they go up on YouTube. They appear on /episodes, /the-show and /podcast within a minute." />
      {sp.error && <p className="con-flash" data-tone="bad" role="alert">{sp.error}</p>}
      {sp.saved && !sp.error && <p className="con-flash" role="status">Saved. The website updates within a minute.</p>}
      <div className="con-split">
        <section className="con-card">
          <div className="con-card-head"><h2>Published and drafts</h2><small className="adm-muted">{eps.length}</small></div>
          {eps.length === 0 ? <Empty title="No episodes yet">Add the first one with the form. Until then the website shows a “coming soon” note.</Empty> : (
            <ul className="con-list ep-list">{eps.map((e) => (
              <li key={e.id}>
                <details>
                  <summary>
                    {e.youtubeId ? <img src={`https://i.ytimg.com/vi/${e.youtubeId}/mqdefault.jpg`} alt="" width={120} height={68} /> : <span className="ep-noimg" aria-hidden>▶</span>}
                    <span><b>{e.title}</b><small className="adm-muted">{e.kind}{e.season ? ` · S${e.season}` : ""}{e.number ? `E${e.number}` : ""}{e.releaseDate ? ` · ${when(e.releaseDate)}` : ""}{e.published === false ? " · hidden" : ""}</small></span>
                  </summary>
                  <div className="ep-edit">
                    <EpisodeForm ep={e} />
                    <div className="acct-actions" style={{ marginTop: 10 }}>
                      <a className="adm-btn adm-btn-small" href={`/episodes/${e.slug}`} target="_blank" rel="noreferrer">View ↗</a>
                      {team && <form action={deleteEpisode.bind(null, e.id)}><Confirm kind="danger" message={`Remove “${e.title}” from the website?`}>Remove</Confirm></form>}
                    </div>
                  </div>
                </details>
              </li>
            ))}</ul>
          )}
        </section>
        <section className="con-card">
          <h2>Add an episode</h2>
          <EpisodeForm />
        </section>
      </div>
      {team && (
        <section className="con-card" style={{ marginTop: 16 }}>
          <div className="con-card-head"><h2>Panelists</h2><small className="adm-muted">Shown on the partners page. Only people who have confirmed.</small></div>
          {people.length > 0 && <ul className="con-list">{people.map((p) => (
            <li key={p.id} className="acct-row"><div><b>{p.name}</b><small className="adm-muted" style={{ display: "block" }}>{p.title}, {p.organization}</small></div>
              <form action={deletePanelist.bind(null, p.id)}><Confirm kind="danger" message={`Remove ${p.name}?`}>Remove</Confirm></form></li>
          ))}</ul>}
          <form action={savePanelist} className="con-form-row" style={{ marginTop: 12, alignItems: "end" }}>
            <Field label="Name"><input name="name" required /></Field>
            <Field label="Role"><input name="title" required placeholder="Head of Talent" /></Field>
            <Field label="Organisation"><input name="organization" required /></Field>
            <div><Submit kind="default">Add panelist</Submit></div>
          </form>
        </section>
      )}
    </>
  );
}
