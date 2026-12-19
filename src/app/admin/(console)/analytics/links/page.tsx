import QRCode from "qrcode";
import { requireStaff, isTeam } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { brand } from "@/config/site";
import { createLink, deleteLink } from "@/lib/actions/analytics";
import { Field, Head, ago } from "@/components/console/ui";
import { Confirm, Submit } from "@/components/console/Buttons";
import { CopyButton } from "@/components/console/CopyButton";
import { AnalyticsNav } from "../nav";

export const dynamic = "force-dynamic";

const PRESETS = [
  ["Instagram bio", "instagram", "bio"], ["Instagram post or reel", "instagram", "social"], ["LinkedIn post", "linkedin", "social"], ["YouTube description", "youtube", "video"],
  ["WhatsApp message", "whatsapp", "message"], ["Email", "email", "email"], ["Poster or flyer (QR)", "qr", "print"],
] as const;

export default async function Links({ searchParams }: { searchParams: Promise<{ made?: string }> }) {
  const me = await requireStaff("editor");
  const { made } = await searchParams;
  const links = await q<{ id: string; slug: string; title: string; destination: string; utm_source: string | null; utm_medium: string | null; utm_campaign: string | null; clicks: number; last_click_at: string | null; visits: number; forms: number }>(
    `select l.*, (select count(*)::int from web_events e where e.is_entry and e.campaign = l.utm_campaign and e.medium is not distinct from l.utm_medium) visits,
            (select count(*)::int from web_events e where e.kind = 'event' and e.name = 'form_submit' and e.visitor in (select visitor from web_events x where x.is_entry and x.campaign = l.utm_campaign and x.medium is not distinct from l.utm_medium)) forms
     from tracked_links l order by l.created_at desc`);
  const base = brand.url;
  const qr = made ? await QRCode.toDataURL(`${base}/go/${made}`, { margin: 1, width: 360, color: { dark: "#120c17", light: "#ffffff" } }) : null;
  return (
    <>
      <Head help="analytics" title="Tracked links" lede="Short links for bios, posts, posters and messages. Each one counts its clicks and tags the visit, so you can see exactly what brings people to the site." />
      <AnalyticsNav current="/links" team={isTeam(me)} />
      {made && qr && (
        <div className="con-banner" data-tone="ok" style={{ alignItems: "center" }}>
          <div><b>Your link is ready: {base.replace(/^https:\/\//, "")}/go/{made}</b><small>Copy it into the bio or post, or download the QR code for a poster.</small>
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}><CopyButton text={`${base}/go/${made}`} label="Copy link" /><a className="adm-btn adm-btn-small" href={qr} download={`tbr-${made}-qr.png`}>Download QR code</a></div></div>
          <img src={qr} alt={`QR code for /go/${made}`} width={120} height={120} style={{ borderRadius: 8, background: "#fff" }} />
        </div>
      )}
      <div className="con-split">
        <section className="con-card">
          <h2>Your links</h2>
          {links.length === 0 ? <p className="adm-muted">No tracked links yet. Make one for your Instagram bio first: it&apos;s the link most people tap.</p> : (
            <ul className="con-list con-list-flush">
              {links.map((l) => (
                <li key={l.id} style={{ padding: "0.7rem 0", display: "grid", gridTemplateColumns: "1fr auto", gap: "0.4rem 0.8rem", alignItems: "center" }}>
                  <div className="con-list-main">
                    <b>{l.title}</b>
                    <small className="adm-muted">/go/{l.slug} → {l.destination.replace(/^https:\/\/(www\.)?/, "")}</small>
                    <small className="adm-muted">{[l.utm_source, l.utm_medium, l.utm_campaign].filter(Boolean).join(" · ")}{l.last_click_at ? ` · last click ${ago(l.last_click_at)}` : ""}</small>
                  </div>
                  <div className="con-list-side"><b>{l.clicks.toLocaleString("en-IN")}</b><small>clicks{l.forms ? ` · ${l.forms} forms` : ""}</small></div>
                  <div style={{ gridColumn: "1 / -1", display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <CopyButton text={`${base}/go/${l.slug}`} label="Copy link" />
                    <a className="adm-btn adm-btn-small" href={`/admin/analytics/links?made=${l.slug}`}>QR code</a>
                    <form action={deleteLink.bind(null, l.id)}><Confirm small kind="default" message="Delete this link? Anyone who taps it afterwards lands on the home page.">Delete</Confirm></form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <form action={createLink} className="con-card con-form">
          <h2>Make a link</h2>
          <Field label="What is it for?"><input name="title" required placeholder="Instagram bio, Season 02" /></Field>
          <Field label="Where should it go?" hint="A page on the site like /register/candidate, or any https:// address"><input name="destination" required defaultValue="/" /></Field>
          <Field label="Where will you share it?">
            <select name="preset" defaultValue="" required>
              <option value="" disabled>Choose…</option>
              {PRESETS.map(([l, s, m]) => <option key={l} value={`${s}|${m}`}>{l}</option>)}
            </select>
          </Field>
          <details className="con-collapse"><summary><small className="adm-muted">Advanced: custom tags and short name</small></summary>
            <div className="con-form" style={{ marginTop: 10 }}>
              <Field label="Short name" hint="Letters, numbers and dashes. Made from the title if empty."><input name="slug" pattern="[a-z0-9-]{2,40}" placeholder="bio" /></Field>
              <div className="con-form-row"><Field label="Source"><input name="utm_source" placeholder="instagram" /></Field><Field label="Medium"><input name="utm_medium" placeholder="bio" /></Field></div>
              <div className="con-form-row"><Field label="Campaign"><input name="utm_campaign" placeholder="season-02" /></Field><Field label="Content"><input name="utm_content" placeholder="reel-1" /></Field></div>
            </div>
          </details>
          <div><Submit pendingText="Making…" doneText={null}>Make link</Submit></div>
          <small className="adm-muted">Anyone can open a tracked link; it only counts the tap, never who tapped.</small>
        </form>
      </div>
    </>
  );
}
