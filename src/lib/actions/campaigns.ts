"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { insert, jsonb, one, q, update } from "@/lib/db/sql";
import { audience, fill, runCampaign, type Segment } from "@/lib/campaigns";
import { broadcast } from "@/lib/email/templates";
import { sendMail, unsubscribeUrl } from "@/lib/email/send";
import { waPhone } from "@/lib/phone";
import { sendTemplate, sendText, whatsappConfigured } from "@/lib/whatsapp";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};

export async function countAudience(seg: Segment, channel: "email" | "whatsapp") {
  await assertStaff();
  return (await audience(seg, channel)).length;
}

export async function previewEmail(d: { subject: string; title: string; body: string; ctaLabel?: string; ctaHref?: string }) {
  await assertStaff();
  const r = { name: "Aanya", org: "Example University", event: "The Alignment Room 2027" };
  return broadcast(fill(d.subject, r), fill(d.title || d.subject, r), fill(d.body, r), d.ctaLabel || undefined, d.ctaHref || undefined, unsubscribeUrl("preview@example.com")).html;
}

export async function saveCampaign(id: string | null, f: FormData) {
  const me = await assertStaff();
  let segment: Segment;
  try { segment = JSON.parse(str(f, "segment") ?? "{}"); } catch { segment = { source: "leads" }; }
  let params: string[] = [];
  try { params = JSON.parse(str(f, "wa_params") ?? "[]"); } catch { /* none */ }
  const row = {
    name: str(f, "name") ?? "Untitled campaign", segment, subject: str(f, "subject"), title: str(f, "title"), body: str(f, "body"),
    cta_label: str(f, "cta_label"), cta_href: str(f, "cta_href"), wa_template: str(f, "wa_template"), wa_lang: str(f, "wa_lang") ?? "en", wa_params: jsonb(params),
  };
  let cid = id;
  if (id) await update("campaigns", id, row);
  else {
    cid = (await insert<{ id: string }>("campaigns", { ...row, channel: str(f, "channel") === "whatsapp" ? "whatsapp" : "email", created_by: me.id }, "id")).id;
    await audit(me.id, "campaign.create", "campaign", cid, `New ${str(f, "channel") ?? "email"} campaign “${row.name}”`);
  }
  const intent = str(f, "intent");
  if (intent === "schedule") {
    const at = str(f, "scheduled_at");
    if (!at) throw new Error("Pick a date and time.");
    await q("update campaigns set status = 'scheduled', scheduled_at = $1 where id = $2 and status in ('draft', 'scheduled', 'failed')", [new Date(`${at}:00+05:30`).toISOString(), cid]);
    await audit(me.id, "campaign.scheduled", "campaign", cid, `Scheduled “${row.name}” for ${at.replace("T", " ")} IST`);
  } else if (intent === "unschedule") {
    await q("update campaigns set status = 'draft', scheduled_at = null where id = $1 and status = 'scheduled'", [cid]);
  }
  revalidatePath("/admin/campaigns");
  redirect(`/admin/campaigns/${cid}?saved=1`);
}

export async function sendCampaignNow(id: string) {
  const me = await assertStaff();
  const r = await runCampaign(id, me.id);
  revalidatePath(`/admin/campaigns/${id}`);
  revalidatePath("/admin/campaigns");
  return r.message;
}

export async function sendCampaignTest(id: string) {
  const me = await assertStaff();
  const c = await one<{ channel: string; subject: string | null; title: string | null; body: string | null; cta_label: string | null; cta_href: string | null }>("select channel, subject, title, body, cta_label, cta_href from campaigns where id = $1", [id]);
  if (!c || c.channel !== "email") return "Tests are for email campaigns.";
  const r = { name: (me.full_name ?? "").split(" ")[0], org: "Your organisation", event: "Our next event" };
  const res = await sendMail(me.email, broadcast(fill(c.subject ?? "", r), fill(c.title || c.subject || "", r), fill(c.body ?? "", r), c.cta_label ?? undefined, c.cta_href ?? undefined, unsubscribeUrl(me.email)), { sentBy: me.id });
  return res.ok ? `Test sent to ${me.email}.` : `Couldn't send: ${res.error}`;
}

export async function deleteCampaign(id: string) {
  await assertStaff();
  await q("delete from campaigns where id = $1 and status in ('draft', 'failed')", [id]);
  revalidatePath("/admin/campaigns");
  redirect("/admin/campaigns");
}

/** Click-to-chat: a team member sent it from their own phone; record it so the CRM knows. */
export async function markWaManual(campaignId: string | null, phone: string, leadId: string | null, body: string) {
  const me = await assertStaff();
  await q("insert into wa_messages (direction, phone, lead_id, campaign_id, body, status, sent_by) values ('out', $1, $2, $3, $4, 'manual', $5)", [phone, leadId, campaignId, body.slice(0, 2000), me.id]);
  if (leadId) await q("insert into activities (lead_id, kind, body, actor_id) values ($1, 'note', $2, $3)", [leadId, `WhatsApp sent from phone: ${body.slice(0, 140)}`, me.id]);
  if (campaignId) revalidatePath(`/admin/campaigns/${campaignId}`);
  return { ok: true };
}

// ---------------------------------------------------------------- WhatsApp one-to-one
export async function waReply(phone: string, f: FormData) {
  const me = await assertStaff();
  const p = waPhone(phone);
  const body = str(f, "body");
  if (!p || !body) return;
  if (!whatsappConfigured()) throw new Error("WhatsApp isn't connected. Use the “Open in WhatsApp” button instead.");
  const last = await one<{ ok: boolean }>("select max(created_at) > now() - interval '24 hours' as ok from wa_messages where phone = $1 and direction = 'in'", [p]);
  if (!last?.ok) throw new Error("More than 24 hours since they last wrote. WhatsApp only allows an approved template now.");
  const lead = await one<{ id: string }>("select id from leads where right(regexp_replace(coalesce(phone, ''), '\\D', '', 'g'), 10) = right($1, 10) order by updated_at desc limit 1", [p]);
  try {
    const waId = await sendText(p, body);
    await q("insert into wa_messages (direction, phone, lead_id, body, wa_id, status, sent_by) values ('out', $1, $2, $3, $4, 'sent', $5)", [p, lead?.id ?? null, body, waId || null, me.id]);
  } catch (e) {
    await q("insert into wa_messages (direction, phone, lead_id, body, status, error, sent_by) values ('out', $1, $2, $3, 'failed', $4, $5)", [p, lead?.id ?? null, body, (e as Error).message, me.id]);
  }
  revalidatePath("/admin/whatsapp");
}

export async function waSendTemplate(phone: string, f: FormData) {
  const me = await assertStaff();
  const p = waPhone(phone);
  const tpl = str(f, "template");
  if (!p || !tpl) return;
  const [name, lang] = tpl.split("|");
  const lead = await one<{ id: string; whatsapp_optin: boolean }>("select id, whatsapp_optin from leads where right(regexp_replace(coalesce(phone, ''), '\\D', '', 'g'), 10) = right($1, 10) order by updated_at desc limit 1", [p]);
  const params = String(f.get("params") ?? "").split("|").map((s) => s.trim()).filter(Boolean);
  try {
    const waId = await sendTemplate(p, name, lang || "en", params);
    await q("insert into wa_messages (direction, phone, lead_id, template, body, wa_id, status, sent_by) values ('out', $1, $2, $3, $4, $5, 'sent', $6)", [p, lead?.id ?? null, name, params.join(" · "), waId || null, me.id]);
    if (lead) await audit(me.id, "whatsapp.template", "lead", lead.id, `WhatsApp template “${name}” sent`);
  } catch (e) {
    throw new Error((e as Error).message);
  }
  revalidatePath("/admin/whatsapp");
}

export async function setWhatsappOptin(leadId: string, on: boolean) {
  const me = await assertStaff();
  await q("update leads set whatsapp_optin = $1, whatsapp_optin_at = case when $1 then now() else whatsapp_optin_at end where id = $2", [on, leadId]);
  await q("insert into activities (lead_id, kind, body, actor_id) values ($1, 'system', $2, $3)", [leadId, on ? "WhatsApp opt-in recorded (consent confirmed by the team)." : "WhatsApp opt-in removed.", me.id]);
  revalidatePath(`/admin/leads/${leadId}`);
}
