"use client";

import { useEffect, useState, useTransition } from "react";
import { countSegment, previewDraft, sendBroadcast, sendTest, type Draft, type Segment } from "@/lib/actions/email";
import { APP_STATUSES, LEAD_KINDS, REG_STATUSES, STAGES } from "@/lib/db/constants";

export function Composer({ events }: { events: { id: string; title: string }[] }) {
  const [seg, setSeg] = useState<Segment>({ source: "leads" });
  const [d, setD] = useState<Draft>({ subject: "", title: "", body: "Hi {{first_name}},\n\n", ctaLabel: "", ctaHref: "" });
  const [html, setHtml] = useState("");
  const [n, setN] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();

  useEffect(() => { let live = true; countSegment(seg).then((c) => live && setN(c)); return () => { live = false; }; }, [seg]);
  useEffect(() => {
    const t = setTimeout(() => previewDraft({ ...d, title: d.title || d.subject }).then(setHtml), 350);
    return () => clearTimeout(t);
  }, [d]);

  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setD({ ...d, [k]: e.target.value });
  const draft = { ...d, title: d.title || d.subject };

  return (
    <div className="con-split">
      <div className="con-grid">
        <section className="con-card con-form">
          <h2>Audience</h2>
          <div className="con-form-row">
            <label className="con-field"><span>From</span>
              <select value={seg.source} onChange={(e) => setSeg({ source: e.target.value as Segment["source"] })}>
                <option value="leads">Leads</option><option value="applications">Candidates</option><option value="registrations">Event registrations</option>
              </select></label>
            {seg.source === "leads" && <>
              <label className="con-field"><span>Type</span><select value={seg.kind ?? ""} onChange={(e) => setSeg({ ...seg, kind: e.target.value || undefined })}><option value="">All</option>{LEAD_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
              <label className="con-field"><span>Stage</span><select value={seg.stage ?? ""} onChange={(e) => setSeg({ ...seg, stage: e.target.value || undefined })}><option value="">All</option>{STAGES.map((k) => <option key={k}>{k}</option>)}</select></label>
            </>}
            {seg.source === "applications" && <label className="con-field"><span>Status</span><select value={seg.status ?? ""} onChange={(e) => setSeg({ ...seg, status: e.target.value || undefined })}><option value="">All</option>{APP_STATUSES.map((k) => <option key={k}>{k}</option>)}</select></label>}
            {seg.source === "registrations" && <>
              <label className="con-field"><span>Event</span><select value={seg.event ?? ""} onChange={(e) => setSeg({ ...seg, event: e.target.value || undefined })}><option value="">All events</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
              <label className="con-field"><span>Status</span><select value={seg.status ?? ""} onChange={(e) => setSeg({ ...seg, status: e.target.value || undefined })}><option value="">All</option>{REG_STATUSES.map((k) => <option key={k}>{k}</option>)}</select></label>
            </>}
          </div>
          <p><b>{n ?? "…"}</b> <span className="adm-muted">unique recipients (unsubscribed addresses are skipped at send time)</span></p>
        </section>
        <section className="con-card con-form">
          <h2>Message</h2>
          <label className="con-field"><span>Subject</span><input value={d.subject} onChange={set("subject")} maxLength={140} /></label>
          <label className="con-field"><span>Headline</span><input value={d.title} onChange={set("title")} placeholder="Defaults to the subject" /></label>
          <label className="con-field"><span>Message</span><textarea rows={10} value={d.body} onChange={set("body")} /><small>Blank lines make paragraphs. {"{{first_name}}"} is replaced for each person.</small></label>
          <div className="con-form-row">
            <label className="con-field"><span>Button label</span><input value={d.ctaLabel} onChange={set("ctaLabel")} /></label>
            <label className="con-field"><span>Button link</span><input type="url" value={d.ctaHref} onChange={set("ctaHref")} /></label>
          </div>
          <div className="con-actions">
            <button className="adm-btn" type="button" disabled={busy || !d.subject} onClick={() => start(async () => setMsg(await sendTest(draft)))}>Send me a test</button>
            <button className="adm-btn adm-btn-primary" type="button" disabled={busy || !d.subject || !n}
              onClick={() => { if (confirm(`Send “${d.subject}” to ${n} people?`)) start(async () => setMsg(await sendBroadcast(seg, draft))); }}>
              {busy ? "Sending…" : `Send to ${n ?? 0}`}
            </button>
          </div>
          {msg && <p role="status" className="con-note">{msg}</p>}
        </section>
      </div>
      <section className="con-card"><h2>Preview</h2><iframe className="con-preview" title="Email preview" srcDoc={html} sandbox="" /></section>
    </div>
  );
}
