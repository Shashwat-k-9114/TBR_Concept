"use client";

import { useState } from "react";
import { upload } from "@vercel/blob/client";
import type { Media } from "@/lib/media";
import { nearest } from "@/lib/media";
import { savePost } from "@/lib/actions/social";
import type { Profile } from "@/lib/auth";
import { Uploader } from "./Uploader";
import { say } from "@/components/console/ui";

export type PostInitial = {
  id: string; title: string; platforms: string[]; format: string; status: string; scheduled_at: string | null; caption: string; hashtags: string | null;
  media_ids: string[]; video_url: string | null; assignee_id: string | null; event_id: string | null; campaign_tag: string | null; notes: string | null; auto_publish: boolean;
};
const PLATFORMS = [["instagram", "Instagram", 2200], ["linkedin", "LinkedIn", 3000], ["youtube", "YouTube", 5000], ["x", "X", 280], ["facebook", "Facebook", 5000]] as const;
const FORMATS = ["post", "carousel", "reel", "story", "short", "video", "article"];
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 5.5 * 3600000).toISOString().slice(0, 16) : "");

export function PostEditor({ staff, events, me, initial, defaultDate }: { staff: { id: string; label: string }[]; events: { id: string; title: string }[]; me: Pick<Profile, "id" | "role">; initial?: PostInitial & { media?: Media[] }; defaultDate?: string }) {
  const team = me.role === "founder" || me.role === "team";
  const [platforms, setPlatforms] = useState<string[]>(initial?.platforms ?? ["instagram"]);
  const [caption, setCaption] = useState(initial?.caption ?? "");
  const [tags, setTags] = useState(initial?.hashtags ?? "#TheBelievingRoom");
  const [media, setMedia] = useState<Media[]>(initial?.media ?? []);
  const [video, setVideo] = useState(initial?.video_url ?? "");
  const [vBusy, setVBusy] = useState<string | null>(null);
  const len = caption.length + (tags ? tags.length + 2 : 0);
  const limit = Math.min(...platforms.map((p) => PLATFORMS.find((x) => x[0] === p)?.[2] ?? 2200));
  const statuses = team ? ["idea", "draft", "review", "approved", "scheduled"] : ["idea", "draft", "review"];
  const move = (i: number, d: number) => { const n = [...media]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); setMedia(n); };

  async function onVideo(f: File | undefined) {
    if (!f) return;
    setVBusy("Uploading…");
    try {
      const b = await upload(`social/${Date.now()}-${f.name.replace(/[^\w.-]+/g, "-")}`, f, { access: "public", handleUploadUrl: "/api/console/blob", onUploadProgress: (p) => setVBusy(`Uploading ${Math.round(p.percentage)}%`) });
      setVideo(b.url);
      setVBusy(null);
    } catch (e) {
      setVBusy(`Upload failed: ${(e as Error).message}. You can paste a link instead.`);
    }
  }

  return (
    <form action={savePost.bind(null, initial?.id ?? null)} className="con-split">
      {media.map((m) => <input key={m.id} type="hidden" name="media_ids" value={m.id} />)}
      <input type="hidden" name="video_url" value={video} />
      <div className="con-grid">
        <section className="con-card con-form">
          <label className="con-field"><span>Working title</span><input name="title" defaultValue={initial?.title ?? ""} required placeholder="Season 02 casting call, reel 1" /></label>
          <div className="con-field"><span>Platforms</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>{PLATFORMS.map(([v, l]) => (
              <label key={v} className="con-check"><input type="checkbox" name="platforms" value={v} checked={platforms.includes(v)} onChange={(e) => setPlatforms(e.target.checked ? [...platforms, v] : platforms.filter((x) => x !== v))} /> {l}</label>
            ))}</div>
          </div>
          <div className="con-form-row">
            <label className="con-field"><span>Format</span><select name="format" defaultValue={initial?.format ?? "post"}>{FORMATS.map((f) => <option key={f} value={f}>{say(f)}</option>)}</select></label>
            <label className="con-field"><span>Goes live (IST)</span><input type="datetime-local" name="scheduled_at" defaultValue={toLocal(initial?.scheduled_at ?? null) || defaultDate} /></label>
          </div>
          <label className="con-field"><span>Caption</span><textarea name="caption" rows={9} value={caption} onChange={(e) => setCaption(e.target.value)} />
            <small style={{ color: len > limit ? "var(--adm-danger)" : undefined }}>{len} / {limit} characters{platforms.includes("x") ? " (X is the tightest limit)" : ""}</small></label>
          <label className="con-field"><span>Hashtags</span><input name="hashtags" value={tags} onChange={(e) => setTags(e.target.value)} /><small>{(tags.match(/#\w+/g) ?? []).length} hashtags. Instagram allows up to 30.</small></label>
        </section>

        <section className="con-card con-form">
          <h3>Images and video</h3>
          {media.length > 0 && (
            <div className="con-media-grid">{media.map((m, i) => (
              <div key={m.id} className="con-media" style={{ position: "relative" }}>
                <img src={nearest(m, 480)} alt={m.alt} />
                <div style={{ position: "absolute", insetInline: 6, bottom: 6, display: "flex", gap: 4 }}>
                  {i > 0 && <button type="button" className="adm-btn adm-btn-small" onClick={() => move(i, -1)} aria-label="Move earlier">←</button>}
                  {i < media.length - 1 && <button type="button" className="adm-btn adm-btn-small" onClick={() => move(i, 1)} aria-label="Move later">→</button>}
                  <button type="button" className="adm-btn adm-btn-small" onClick={() => setMedia(media.filter((x) => x.id !== m.id))}>Remove</button>
                </div>
              </div>
            ))}</div>
          )}
          {media.length < 10 && <Uploader multiple label={media.length ? "Add more images" : "Upload images (up to 10 for a carousel)"} onDone={(list) => setMedia([...media, ...list].slice(0, 10))} />}
          <small className="adm-muted">Images are compressed for the web and a full-quality JPEG is kept for Instagram.</small>
          <div className="con-field"><span>Reel or video</span>
            {video ? (
              <div style={{ display: "grid", gap: 8 }}><video src={video} controls preload="metadata" style={{ maxWidth: 260, borderRadius: 10 }} /><button type="button" className="adm-btn adm-btn-small" style={{ justifySelf: "start" }} onClick={() => setVideo("")}>Remove video</button></div>
            ) : (
              <>
                <input type="file" accept="video/mp4,video/quicktime" onChange={(e) => onVideo(e.target.files?.[0])} />
                <input type="url" placeholder="or paste a public link to an .mp4" onBlur={(e) => e.target.value && setVideo(e.target.value)} />
                <small>MP4 (H.264), 9:16 for reels, up to 300 MB.</small>
              </>
            )}
            {vBusy && <small>{vBusy}</small>}
          </div>
        </section>

        <section className="con-card con-form">
          <div className="con-form-row">
            <label className="con-field"><span>Status</span><select name="status" defaultValue={initial && statuses.includes(initial.status) ? initial.status : "draft"}>{statuses.map((s) => <option key={s} value={s}>{say(s)}</option>)}</select>
              <small>{team ? "Idea → Draft → Waiting for approval → Approved → Scheduled. Paste the live links after posting." : "When it's ready, choose “Waiting for approval”. The team approves it."}</small></label>
            <label className="con-field"><span>Owner</span><select name="assignee_id" defaultValue={initial?.assignee_id ?? me.id}><option value="">Nobody</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
          </div>
          <div className="con-form-row">
            <label className="con-field"><span>Event</span><select name="event_id" defaultValue={initial?.event_id ?? ""}><option value="">None</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
            <label className="con-field"><span>Campaign tag</span><input name="campaign_tag" defaultValue={initial?.campaign_tag ?? ""} placeholder="season-02-launch" /></label>
          </div>
          <label className="con-field"><span>Notes for the team</span><textarea name="notes" rows={3} defaultValue={initial?.notes ?? ""} /></label>
          {team && <label className="con-check"><input type="checkbox" name="auto_publish" defaultChecked={initial?.auto_publish ?? false} /> Publish automatically at the scheduled time on connected accounts (once approved)</label>}
          <div className="con-actions con-sticky"><button className="adm-btn adm-btn-primary" type="submit">Save</button></div>
        </section>
      </div>
      <section className="con-card" aria-label="Preview">
        <h2>Preview</h2>
        <div style={{ border: "1px solid var(--line)", borderRadius: 14, overflow: "hidden", maxWidth: 380 }}>
          <div style={{ padding: "10px 12px", display: "flex", gap: 8, alignItems: "center" }}><img src="/brand/show-emblem-96.webp" width={28} height={28} alt="" style={{ borderRadius: "50%" }} /><b style={{ fontSize: "0.85rem" }}>thebelievingroom</b></div>
          {video ? <video src={video} muted playsInline style={{ width: "100%", aspectRatio: "9/16", objectFit: "cover", background: "#000" }} />
            : media[0] ? <img src={nearest(media[0], 960)} alt="" style={{ width: "100%", aspectRatio: "4/5", objectFit: "cover" }} />
            : <div style={{ aspectRatio: "4/5", display: "grid", placeItems: "center", background: "var(--adm-surface-2)" }} className="adm-muted">No image yet</div>}
          {media.length > 1 && <p className="adm-muted" style={{ fontSize: "0.75rem", textAlign: "center", margin: "6px 0 0" }}>1 of {media.length}</p>}
          <p style={{ padding: "10px 12px", whiteSpace: "pre-wrap", fontSize: "0.85rem", margin: 0 }}><b>thebelievingroom</b> {caption}{tags ? `\n\n${tags}` : ""}</p>
        </div>
      </section>
    </form>
  );
}
