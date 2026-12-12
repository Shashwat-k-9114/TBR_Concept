"use server";

import { assertStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { broadcast } from "@/lib/email/templates";
import { sendBatch, sendMail, unsubscribeUrl } from "@/lib/email/send";

export type Segment = { source: "leads" | "applications" | "registrations"; kind?: string; stage?: string; status?: string; event?: string; season?: string };
export type Draft = { subject: string; title: string; body: string; ctaLabel?: string; ctaHref?: string };

async function recipients(seg: Segment) {
  const sb = await serverClient();
  let rows: { email: string | null; name?: string | null; full_name?: string | null; id?: string }[] = [];
  if (seg.source === "leads") {
    let q = sb.from("leads").select("id,email,name").not("email", "is", null).limit(10000);
    if (seg.kind) q = q.eq("kind", seg.kind);
    if (seg.stage) q = q.eq("stage", seg.stage);
    rows = (await q).data ?? [];
  } else if (seg.source === "applications") {
    let q = sb.from("applications").select("email,full_name").limit(10000);
    if (seg.status) q = q.eq("status", seg.status);
    if (seg.season) q = q.eq("season", seg.season);
    rows = (await q).data ?? [];
  } else {
    let q = sb.from("registrations").select("email,full_name").limit(10000);
    if (seg.event) q = q.eq("event_id", seg.event);
    if (seg.status) q = q.eq("status", seg.status);
    rows = (await q).data ?? [];
  }
  const seen = new Map<string, { email: string; name: string; leadId: string | null }>();
  for (const r of rows) {
    const e = r.email?.trim().toLowerCase();
    if (e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && !seen.has(e)) seen.set(e, { email: e, name: (r.name ?? r.full_name ?? "").split(" ")[0], leadId: seg.source === "leads" ? r.id ?? null : null });
  }
  return [...seen.values()];
}

/** {{first_name}} in the subject, title or body is replaced per recipient. */
const personalise = (s: string, name: string) => s.replace(/\{\{\s*first_name\s*\}\}/gi, name || "there");
const render = (d: Draft, to: string, name: string) =>
  broadcast(personalise(d.subject, name), personalise(d.title, name), personalise(d.body, name), d.ctaLabel || undefined, d.ctaHref || undefined, unsubscribeUrl(to));

export async function countSegment(seg: Segment) {
  await assertStaff();
  return (await recipients(seg)).length;
}

export async function previewDraft(d: Draft) {
  await assertStaff();
  return render(d, "preview@example.com", "Aanya").html;
}

export async function sendTest(d: Draft) {
  const me = await assertStaff();
  const r = await sendMail(me.email, render(d, me.email, (me.full_name ?? "").split(" ")[0]), { sentBy: me.id });
  return r.ok ? `Test sent to ${me.email}.` : `Couldn't send: ${r.error}`;
}

export async function sendBroadcast(seg: Segment, d: Draft) {
  const me = await assertStaff();
  if (!d.subject || !d.body) return "A subject and a message are required.";
  const list = await recipients(seg);
  if (!list.length) return "No one matches that audience.";
  const r = await sendBatch(list.map((x) => ({ to: x.email, mail: render(d, x.email, x.name), leadId: x.leadId })), me.id);
  return `Sent ${r.sent}${r.failed ? `, failed ${r.failed}` : ""}${r.skipped ? `, skipped ${r.skipped} unsubscribed` : ""}.`;
}
