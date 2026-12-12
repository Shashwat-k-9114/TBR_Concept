"use server";

import { assertStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { broadcast } from "@/lib/email/templates";
import { sendBatch, sendMail, unsubscribeUrl } from "@/lib/email/send";

export type Segment = { source: "leads" | "applications" | "registrations"; kind?: string; stage?: string; status?: string; event?: string; season?: string };
export type Draft = { subject: string; title: string; body: string; ctaLabel?: string; ctaHref?: string };

async function recipients(seg: Segment) {
  let rows: { email: string | null; name: string | null; id: string | null }[];
  if (seg.source === "leads") {
    rows = await q("select id, email, name from leads where email is not null and ($1::text is null or kind::text = $1) and ($2::text is null or stage::text = $2) limit 10000", [seg.kind ?? null, seg.stage ?? null]);
  } else if (seg.source === "applications") {
    rows = await q("select null as id, email, full_name as name from applications where ($1::text is null or status = $1) and ($2::text is null or season = $2) limit 10000", [seg.status ?? null, seg.season ?? null]);
  } else {
    rows = await q("select null as id, email, full_name as name from registrations where ($1::uuid is null or event_id = $1) and ($2::text is null or status = $2) limit 10000", [seg.event ?? null, seg.status ?? null]);
  }
  const seen = new Map<string, { email: string; name: string; leadId: string | null }>();
  for (const r of rows) {
    const e = r.email?.trim().toLowerCase();
    if (e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && !seen.has(e)) seen.set(e, { email: e, name: (r.name ?? "").split(" ")[0], leadId: r.id });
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
