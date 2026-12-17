import "server-only";
import { one, q } from "@/lib/db/sql";
import { waPhone } from "@/lib/phone";
import { broadcast } from "@/lib/email/templates";
import { sendBatch, unsubscribeUrl } from "@/lib/email/send";
import { sendTemplate, whatsappConfigured } from "@/lib/whatsapp";
import { audit } from "@/lib/audit";

export type Segment = { source: "leads" | "applications" | "registrations" | "contacts"; kind?: string; stage?: string; status?: string; event?: string; season?: string };
export type Recipient = { email: string | null; phone: string | null; name: string; org: string | null; event: string | null; leadId: string | null };

/** The audience for a campaign, from the CRM. WhatsApp only ever reaches people who opted in to WhatsApp. */
export async function audience(seg: Segment, channel: "email" | "whatsapp"): Promise<Recipient[]> {
  let rows: { email: string | null; phone: string | null; name: string | null; org: string | null; event: string | null; lead_id: string | null }[] = [];
  const wa = channel === "whatsapp";
  if (seg.source === "leads") {
    rows = await q(`select l.email, l.phone, l.name, o.name org, null as event, l.id lead_id from leads l left join organisations o on o.id = l.org_id
                    where ($1::text is null or l.kind::text = $1) and ($2::text is null or l.stage::text = $2) and (not $3 or l.whatsapp_optin) limit 20000`, [seg.kind ?? null, seg.stage ?? null, wa]);
  } else if (seg.source === "registrations") {
    rows = await q(`select r.email, r.phone, r.full_name name, r.org_name org, e.title event, r.lead_id from registrations r join events e on e.id = r.event_id
                    where ($1::uuid is null or r.event_id = $1) and ($2::text is null or r.status = $2) and (not $3 or (r.consents->>'whatsapp')::boolean is true) limit 20000`, [seg.event ?? null, seg.status ?? null, wa]);
  } else if (seg.source === "applications") {
    if (wa) return []; // candidates haven't opted in to WhatsApp marketing
    rows = await q(`select email, phone, full_name name, college org, null as event, null as lead_id from applications where ($1::text is null or status = $1) and ($2::text is null or season = $2) limit 20000`, [seg.status ?? null, seg.season ?? null]);
  } else {
    if (wa) return [];
    rows = await q(`select c.email, c.phone, c.full_name name, o.name org, null as event, null as lead_id from contacts c left join organisations o on o.id = c.org_id
                    where c.email is not null and ($1::text is null or o.kind::text = $1) limit 20000`, [seg.kind ?? null]);
  }
  const seen = new Set<string>();
  const out: Recipient[] = [];
  for (const r of rows) {
    const email = r.email?.trim().toLowerCase() || null;
    const phone = waPhone(r.phone);
    const key = wa ? phone : email;
    if (!key || seen.has(key) || (!wa && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(key))) continue;
    seen.add(key);
    out.push({ email, phone, name: (r.name ?? "").split(" ")[0], org: r.org, event: r.event, leadId: r.lead_id });
  }
  return out;
}

export const fill = (s: string, r: Pick<Recipient, "name" | "org" | "event">) =>
  s.replace(/\{\{\s*first_name\s*\}\}/gi, r.name || "there").replace(/\{\{\s*org\s*\}\}/gi, r.org ?? "your organisation").replace(/\{\{\s*event\s*\}\}/gi, r.event ?? "our next event");

const param = (p: string, r: Recipient) => (p === "first_name" ? r.name || "there" : p === "org" ? r.org ?? "your organisation" : p === "event" ? r.event ?? "our next event" : p);

type Campaign = { id: string; name: string; channel: "email" | "whatsapp"; status: string; segment: Segment; subject: string | null; title: string | null; body: string | null; cta_label: string | null; cta_href: string | null; wa_template: string | null; wa_lang: string | null; wa_params: string[]; created_by: string | null };

/** Sends a campaign now. Used by "Send now" and by the hourly scheduler. Safe against double sends. */
export async function runCampaign(id: string, actorId: string | null) {
  const c = await one<Campaign>("update campaigns set status = 'sending', error = null where id = $1 and status in ('draft', 'scheduled', 'failed') returning *", [id]);
  if (!c) return { ok: false, message: "This campaign is already sending or sent." };
  try {
    const list = await audience(c.segment, c.channel);
    let sent = 0, failed = 0, skipped = 0;
    if (c.channel === "email") {
      const r = await sendBatch(list.map((x) => ({ to: x.email!, leadId: x.leadId, mail: { ...broadcast(fill(c.subject ?? "", x), fill(c.title || c.subject || "", x), fill(c.body ?? "", x), c.cta_label ?? undefined, c.cta_href ?? undefined, unsubscribeUrl(x.email!)), template: `campaign:${c.name}`.slice(0, 60) } })), actorId, id);
      ({ sent, failed, skipped } = r);
    } else {
      if (!whatsappConfigured() || !c.wa_template) throw new Error("WhatsApp isn't connected, or no template is chosen. Use the click-to-chat list instead.");
      for (const x of list) {
        try {
          const waId = await sendTemplate(x.phone!, c.wa_template, c.wa_lang ?? "en", (c.wa_params ?? []).map((p) => param(p, x)));
          await q("insert into wa_messages (direction, phone, lead_id, campaign_id, template, wa_id, status, sent_by) values ('out', $1, $2, $3, $4, $5, 'sent', $6)", [x.phone, x.leadId, id, c.wa_template, waId || null, actorId]);
          sent++;
        } catch (e) {
          failed++;
          await q("insert into wa_messages (direction, phone, lead_id, campaign_id, template, status, error, sent_by) values ('out', $1, $2, $3, $4, 'failed', $5, $6)", [x.phone, x.leadId, id, c.wa_template, (e as Error).message.slice(0, 300), actorId]);
        }
        await new Promise((r) => setTimeout(r, 120)); // stay well inside Meta's per-second limits
      }
    }
    await q("update campaigns set status = 'sent', sent_at = now(), stats = $1 where id = $2", [JSON.stringify({ audience: list.length, sent, failed, skipped }), id]);
    await audit(actorId ?? c.created_by, "campaign.sent", "campaign", id, `${c.channel === "email" ? "Email" : "WhatsApp"} campaign “${c.name}” sent to ${sent}${failed ? `, ${failed} failed` : ""}`);
    return { ok: true, message: `Sent ${sent}${failed ? `, ${failed} failed` : ""}${skipped ? `, ${skipped} unsubscribed skipped` : ""}.` };
  } catch (e) {
    await q("update campaigns set status = 'failed', error = $1 where id = $2", [(e as Error).message.slice(0, 500), id]);
    return { ok: false, message: (e as Error).message };
  }
}
