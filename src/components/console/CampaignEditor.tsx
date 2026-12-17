"use client";

import { useEffect, useMemo, useState } from "react";
import { countAudience, previewEmail, saveCampaign } from "@/lib/actions/campaigns";
import type { Segment } from "@/lib/campaigns";
import type { WaTemplate } from "@/lib/whatsapp";
import { APP_STATUSES, LEAD_KINDS, ORG_KINDS, REG_STATUSES, STAGES } from "@/lib/db/constants";

type Initial = { id: string; name: string; segment: Segment; subject: string | null; title: string | null; body: string | null; cta_label: string | null; cta_href: string | null; wa_template: string | null; wa_lang: string | null; wa_params: string[]; scheduled_at: string | null; status: string };
const VARS = [["first_name", "First name"], ["org", "Organisation"], ["event", "Event"]] as const;
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 5.5 * 3600000).toISOString().slice(0, 16) : "");

export function CampaignEditor({ channel, events, templates, waLive, initial }: { channel: "email" | "whatsapp"; events: { id: string; title: string }[]; templates: WaTemplate[]; waLive: boolean; initial?: Initial }) {
  const [seg, setSeg] = useState<Segment>(initial?.segment ?? { source: "leads" });
  const [n, setN] = useState<number | null>(null);
  const [subject, setSubject] = useState(initial?.subject ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? (channel === "email" ? "Hi {{first_name}},\n\n" : "Hi {{first_name}}, "));
  const [cta, setCta] = useState({ label: initial?.cta_label ?? "", href: initial?.cta_href ?? "" });
  const [tpl, setTpl] = useState(initial?.wa_template ? `${initial.wa_template}|${initial.wa_lang ?? "en"}` : "");
  const [params, setParams] = useState<string[]>(initial?.wa_params ?? []);
  const [html, setHtml] = useState("");
  const t = templates.find((x) => `${x.name}|${x.language}` === tpl);

  useEffect(() => { let live = true; countAudience(seg, channel).then((c) => live && setN(c)); return () => { live = false; }; }, [seg, channel]);
  useEffect(() => {
    if (channel !== "email") return;
    const h = setTimeout(() => previewEmail({ subject, title, body, ctaLabel: cta.label, ctaHref: cta.href }).then(setHtml), 400);
    return () => clearTimeout(h);
  }, [channel, subject, title, body, cta]);
  const waPreview = useMemo(() => (t ? t.body.replace(/\{\{(\d+)\}\}/g, (_, i) => { const p = params[Number(i) - 1] ?? ""; return ({ first_name: "Aanya", org: "Example University", event: "The Alignment Room 2027" } as Record<string, string>)[p] ?? p; }) : ""), [t, params]);
  const sources = channel === "email" ? [["leads", "Leads"], ["registrations", "Event registrations"], ["applications", "Candidates"], ["contacts", "Organisation contacts"]] : [["leads", "Leads who opted in"], ["registrations", "Registrations who opted in"]];

  return (
    <form action={saveCampaign.bind(null, initial?.id ?? null)} className="con-split">
      <input type="hidden" name="channel" value={channel} />
      <input type="hidden" name="segment" value={JSON.stringify(seg)} />
      <input type="hidden" name="wa_params" value={JSON.stringify(params)} />
      <div className="con-grid">
        <section className="con-card con-form">
          <label className="con-field"><span>Campaign name (internal)</span><input name="name" defaultValue={initial?.name ?? ""} required placeholder="Season 02 casting call" /></label>
          <h3 style={{ marginTop: 6 }}>Audience</h3>
          <div className="con-form-row">
            <label className="con-field"><span>From</span><select value={seg.source} onChange={(e) => setSeg({ source: e.target.value as Segment["source"] })}>{sources.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            {seg.source === "leads" && <>
              <label className="con-field"><span>Type</span><select value={seg.kind ?? ""} onChange={(e) => setSeg({ ...seg, kind: e.target.value || undefined })}><option value="">All</option>{LEAD_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
              <label className="con-field"><span>Stage</span><select value={seg.stage ?? ""} onChange={(e) => setSeg({ ...seg, stage: e.target.value || undefined })}><option value="">All</option>{STAGES.map((k) => <option key={k}>{k}</option>)}</select></label>
            </>}
            {seg.source === "registrations" && <>
              <label className="con-field"><span>Event</span><select value={seg.event ?? ""} onChange={(e) => setSeg({ ...seg, event: e.target.value || undefined })}><option value="">All</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
              <label className="con-field"><span>Status</span><select value={seg.status ?? ""} onChange={(e) => setSeg({ ...seg, status: e.target.value || undefined })}><option value="">All</option>{REG_STATUSES.map((k) => <option key={k}>{k}</option>)}</select></label>
            </>}
            {seg.source === "applications" && <label className="con-field"><span>Status</span><select value={seg.status ?? ""} onChange={(e) => setSeg({ ...seg, status: e.target.value || undefined })}><option value="">All</option>{APP_STATUSES.map((k) => <option key={k}>{k}</option>)}</select></label>}
            {seg.source === "contacts" && <label className="con-field"><span>Organisation type</span><select value={seg.kind ?? ""} onChange={(e) => setSeg({ ...seg, kind: e.target.value || undefined })}><option value="">All</option>{ORG_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>}
          </div>
          <p><b>{n ?? "…"}</b> <span className="adm-muted">people{channel === "email" ? " (unsubscribed addresses are skipped when sending)" : " with a WhatsApp opt-in on record"}</span></p>
        </section>

        {channel === "email" ? (
          <section className="con-card con-form">
            <h3>Message</h3>
            <label className="con-field"><span>Subject</span><input name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} required maxLength={140} /></label>
            <label className="con-field"><span>Headline</span><input name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Defaults to the subject" /></label>
            <label className="con-field"><span>Message</span><textarea name="body" rows={10} value={body} onChange={(e) => setBody(e.target.value)} /><small>{"{{first_name}}, {{org}} and {{event}} are filled in for each person. Blank lines make paragraphs."}</small></label>
            <div className="con-form-row">
              <label className="con-field"><span>Button label</span><input name="cta_label" value={cta.label} onChange={(e) => setCta({ ...cta, label: e.target.value })} /></label>
              <label className="con-field"><span>Button link</span><input name="cta_href" type="url" value={cta.href} onChange={(e) => setCta({ ...cta, href: e.target.value })} /></label>
            </div>
          </section>
        ) : (
          <section className="con-card con-form">
            <h3>Message</h3>
            {waLive ? (
              <>
                <label className="con-field"><span>Approved template</span>
                  <select name="wa_template_full" value={tpl} required onChange={(e) => {
                    setTpl(e.target.value);
                    const nt = templates.find((x) => `${x.name}|${x.language}` === e.target.value);
                    setParams(Array.from({ length: nt?.vars ?? 0 }, (_, i) => params[i] ?? "first_name"));
                  }}>
                    <option value="">Choose…</option>{templates.map((x) => <option key={`${x.name}|${x.language}`} value={`${x.name}|${x.language}`}>{x.name} ({x.language}, {x.category.toLowerCase()})</option>)}
                  </select>
                  <small>Marketing messages must use a template approved in WhatsApp Manager.</small></label>
                <input type="hidden" name="wa_template" value={tpl.split("|")[0] ?? ""} />
                <input type="hidden" name="wa_lang" value={tpl.split("|")[1] ?? "en"} />
                {params.map((p, i) => (
                  <label key={i} className="con-field"><span>{`Variable {{${i + 1}}}`}</span>
                    <input list="wa-vars" value={p} onChange={(e) => setParams(params.map((x, j) => (j === i ? e.target.value : x)))} /></label>
                ))}
                <datalist id="wa-vars">{VARS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</datalist>
                {waPreview && <div className="con-note" style={{ whiteSpace: "pre-wrap" }}>{waPreview}</div>}
              </>
            ) : (
              <>
                <p className="con-note">WhatsApp Business API isn&apos;t connected yet, so this campaign builds a click-to-chat list: one tap opens WhatsApp with the message ready to send.</p>
                <label className="con-field"><span>Message</span><textarea name="body" rows={6} value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} /><small>{"{{first_name}}, {{org}} and {{event}} are filled in. Keep it short and personal."}</small></label>
              </>
            )}
          </section>
        )}

        <section className="con-card con-form">
          <div className="con-actions">
            <button className="adm-btn" name="intent" value="save" type="submit">Save draft</button>
            {(channel === "email" || waLive) && <>
              <input type="datetime-local" name="scheduled_at" defaultValue={toLocal(initial?.scheduled_at ?? null)} aria-label="Send at (IST)" style={{ maxWidth: 220 }} />
              <button className="adm-btn adm-btn-primary" name="intent" value="schedule" type="submit">Schedule</button>
              {initial?.status === "scheduled" && <button className="adm-btn" name="intent" value="unschedule" type="submit">Unschedule</button>}
            </>}
          </div>
          <small className="adm-muted">Scheduled campaigns go out within the hour of the time you pick (IST).</small>
        </section>
      </div>
      {channel === "email" ? <section className="con-card"><h2>Preview</h2><iframe className="con-preview" title="Email preview" srcDoc={html} sandbox="" /></section> : <div />}
    </form>
  );
}
