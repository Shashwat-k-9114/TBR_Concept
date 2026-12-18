"use client";

import { useActionState, useState } from "react";
import { logPublished, saveLinks, type LinkState } from "@/lib/actions/social";
import { istDate } from "@/lib/time";
import { METRIC_KEYS, PLATFORMS, platformOf, type Metrics } from "@/lib/social";

type Props = {
  /** Existing post: saves links on it. Leave out to log a new, already-live post. */
  postId?: string;
  platforms?: string[];
  urls?: Record<string, string>;
  metrics?: Metrics;
  events?: { id: string; title: string }[];
};

function Row({ p, url, m, open }: { p: (typeof PLATFORMS)[number]; url?: string; m?: Record<string, number>; open: boolean }) {
  const [val, setVal] = useState(url ?? "");
  const [more, setMore] = useState(Boolean(m && Object.keys(m).length));
  const wrong = val && platformOf(val) && platformOf(val) !== p.id;
  if (!open && !val) return null;
  return (
    <div className="con-linkrow">
      <label className="con-field"><span><i className="con-plat" data-p={p.id}>{p.short}</i> {p.label}</span>
        <input name={`url_${p.id}`} type="url" inputMode="url" placeholder={p.hint} value={val} onChange={(e) => setVal(e.target.value.trim())} pattern="https://.*" autoComplete="off" />
        {wrong && <small style={{ color: "var(--adm-danger)" }}>This looks like a {platformOf(val)} link.</small>}
      </label>
      {val && (
        <div className="con-linkrow-x">
          {val && /^https:\/\//.test(val) && <a href={val} target="_blank" rel="noreferrer" className="adm-link">Open ↗</a>}
          <label className="con-check"><input type="checkbox" name={`site_${p.id}`} /> Show on website</label>
          <button type="button" className="adm-link" onClick={() => setMore(!more)}>{more ? "Hide numbers" : "Add reach numbers"}</button>
        </div>
      )}
      {val && more && (
        <div className="con-metrics">
          {METRIC_KEYS.map((k) => (
            <label key={k} className="con-field"><span>{k}</span><input name={`${k}_${p.id}`} inputMode="numeric" defaultValue={m?.[k] ?? ""} placeholder="0" /></label>
          ))}
        </div>
      )}
    </div>
  );
}

export function LinksForm({ postId, platforms = [], urls = {}, metrics = {}, events = [] }: Props) {
  const action = postId ? saveLinks.bind(null, postId) : logPublished;
  const [state, run, busy] = useActionState<LinkState, FormData>(action, null);
  const primary = PLATFORMS.filter((p) => platforms.includes(p.id) || urls[p.id]);
  const rest = PLATFORMS.filter((p) => !primary.includes(p));
  const [showAll, setShowAll] = useState(!postId);
  return (
    <form action={run} className="con-form">
      {!postId && (
        <>
          <label className="con-field"><span>What is it?</span><input name="title" required placeholder="Season 01 highlight reel" /></label>
          <div className="con-form-row">
            <label className="con-field"><span>Went live on</span><input name="published_on" type="date" defaultValue={istDate()} /></label>
            <label className="con-field"><span>Format</span><select name="format" defaultValue="reel">{["reel", "post", "carousel", "short", "video", "story", "article"].map((f) => <option key={f}>{f}</option>)}</select></label>
          </div>
        </>
      )}
      {(postId ? primary : []).map((p) => <Row key={p.id} p={p} url={urls[p.id]} m={metrics[p.id as keyof Metrics]} open />)}
      {(postId ? rest : PLATFORMS).map((p) => <Row key={p.id} p={p} url={urls[p.id]} m={metrics[p.id as keyof Metrics]} open={showAll} />)}
      {postId && !showAll && rest.length > 0 && <button type="button" className="adm-link" style={{ justifySelf: "start" }} onClick={() => setShowAll(true)}>+ Also posted on another platform</button>}
      {!postId && (
        <>
          {events.length > 0 && <label className="con-field"><span>Event</span><select name="event_id" defaultValue=""><option value="">None</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label>}
          <label className="con-check"><input type="checkbox" name="show_on_site" /> Show these on the website too</label>
        </>
      )}
      {state?.error && <p className="con-note" role="alert" style={{ borderColor: "var(--adm-danger)" }}>{state.error}</p>}
      {state?.ok && <p className="con-note" role="status">Links saved.</p>}
      <div className="con-sticky"><button className="adm-btn adm-btn-primary" disabled={busy}>{busy ? "Saving…" : postId ? "Save live links" : "Add to library"}</button></div>
    </form>
  );
}
