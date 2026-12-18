import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { one, q } from "@/lib/db/sql";
import { waReply, waSendTemplate } from "@/lib/actions/campaigns";
import { listTemplates, whatsappConfigured } from "@/lib/whatsapp";
import { waLink, waPhone } from "@/lib/phone";
import { withinDays } from "@/lib/time";
import { Empty, Field, Head, Pill, ago, when } from "@/components/console/ui";
import { Submit } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function WhatsApp({ searchParams }: { searchParams: Promise<{ phone?: string }> }) {
  await requireStaff();
  const live = whatsappConfigured();
  const phone = waPhone((await searchParams).phone);
  const [threads, thread, lead, templates, optins] = await Promise.all([
    q<{ phone: string; last: string; body: string | null; direction: string; unread: number; name: string | null; lead_id: string | null }>(
      `select distinct on (w.phone) w.phone, w.created_at last, coalesce(w.body, '[' || w.template || ']') body, w.direction,
              (select count(*)::int from wa_messages x where x.phone = w.phone and x.direction = 'in' and x.created_at > now() - interval '24 hours') unread,
              l.name, l.id lead_id
       from wa_messages w left join leads l on l.id = w.lead_id order by w.phone, w.created_at desc`),
    phone ? q<{ id: string; direction: string; body: string | null; template: string | null; status: string; error: string | null; created_at: string; by: string | null }>(
      "select w.id, w.direction, w.body, w.template, w.status, w.error, w.created_at, coalesce(u.full_name, u.email) by from wa_messages w left join users u on u.id = w.sent_by where w.phone = $1 order by w.created_at", [phone]) : Promise.resolve([]),
    phone ? one<{ id: string; title: string; name: string | null; whatsapp_optin: boolean }>("select id, title, name, whatsapp_optin from leads where right(regexp_replace(coalesce(phone, ''), '\\D', '', 'g'), 10) = right($1, 10) order by updated_at desc limit 1", [phone]) : Promise.resolve(null),
    live && phone ? listTemplates().catch(() => []) : Promise.resolve([]),
    one<{ n: number }>("select count(*)::int n from leads where whatsapp_optin"),
  ]);
  threads.sort((a, b) => Date.parse(b.last) - Date.parse(a.last));
  const lastIn = [...thread].reverse().find((m) => m.direction === "in");
  const windowOpen = Boolean(lastIn && withinDays(lastIn.created_at, 1));
  return (
    <>
      <Head help="whatsapp" title="WhatsApp" lede={`One inbox for the TBR WhatsApp number, linked to leads. ${optins?.n ?? 0} leads have opted in to WhatsApp updates.`}
        actions={<Link className="adm-btn adm-btn-primary" href="/admin/campaigns/new?channel=whatsapp">New WhatsApp campaign</Link>} />
      {!live && (
        <div className="con-note" style={{ marginBottom: 16 }}>
          <b>You send WhatsApp messages from your phone for now.</b> Tap “Open in WhatsApp” on any lead and the message is ready to send; campaigns give you a tap-to-send list and the CRM records every message.
          When WhatsApp Business is connected, messages go out by themselves and replies show up here. <Link href="/admin/help#whatsapp">How to connect it</Link>
        </div>
      )}
      <div className="con-split" style={{ gridTemplateColumns: "minmax(0, 0.9fr) minmax(0, 1.6fr)" }}>
        <section className="con-card" style={{ padding: 0, overflow: "hidden" }}>
          {threads.length === 0 ? <div style={{ padding: 16 }}><Empty title="No conversations yet">They appear here when you send or receive a message.</Empty></div> : threads.map((t) => (
            <Link key={t.phone} href={`/admin/whatsapp?phone=${t.phone}`} style={{ display: "block", padding: "12px 14px", borderBottom: "1px solid var(--line)", textDecoration: "none", color: "var(--fg)", background: t.phone === phone ? "var(--adm-hover)" : undefined }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{t.name ?? `+${t.phone}`}</b><small className="adm-muted">{ago(t.last)}</small></div>
              <small className="adm-muted" style={{ display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.direction === "out" ? "You: " : ""}{t.body}</small>
              {t.unread > 0 && t.direction === "in" && <span className="con-pill" data-tone="gold">reply window open</span>}
            </Link>
          ))}
        </section>
        <section className="con-card con-form">
          {!phone ? <p className="adm-muted">Pick a conversation, or open one from a lead&apos;s page.</p> : (
            <>
              <div className="con-card-head">
                <div><h2>{lead?.name ?? `+${phone}`}</h2><small className="adm-muted">+{phone}{lead ? <> · <Link href={`/admin/leads/${lead.id}`}>{lead.title}</Link> · {lead.whatsapp_optin ? "opted in" : "no opt-in on record"}</> : " · not linked to a lead"}</small></div>
                <a className="adm-btn adm-btn-small" href={waLink(phone, "")} target="_blank" rel="noreferrer">Open in WhatsApp</a>
              </div>
              <div style={{ display: "grid", gap: 8, maxHeight: 460, overflowY: "auto", padding: "4px 2px" }}>
                {thread.map((m) => (
                  <div key={m.id} style={{ justifySelf: m.direction === "out" ? "end" : "start", maxWidth: "82%", background: m.direction === "out" ? "color-mix(in srgb, var(--accent) 18%, var(--bg))" : "var(--adm-surface-2)", borderRadius: 12, padding: "8px 11px" }}>
                    <div style={{ whiteSpace: "pre-wrap" }}>{m.body ?? `Template: ${m.template}`}</div>
                    <small className="adm-muted">{when(m.created_at, true)}{m.by ? ` · ${m.by}` : ""} · <Pill v={m.status} /></small>
                    {m.error && <small style={{ display: "block", color: "var(--adm-danger)" }}>{m.error}</small>}
                  </div>
                ))}
              </div>
              {live && windowOpen && (
                <form action={waReply.bind(null, phone)} className="con-form"><Field label="Reply (inside the 24-hour window)"><textarea name="body" rows={3} required /></Field><div><Submit pendingText="Sending…" doneText="Sent ✓">Send</Submit></div></form>
              )}
              {live && !windowOpen && (
                <form action={waSendTemplate.bind(null, phone)} className="con-form">
                  <p className="adm-muted" style={{ fontSize: "0.82rem" }}>It&apos;s been more than 24 hours since they wrote, so WhatsApp only allows an approved template.{lead && !lead.whatsapp_optin ? " This person hasn't opted in: only send transactional templates." : ""}</p>
                  <Field label="Template"><select name="template" required>{templates.filter((t) => t.status === "APPROVED").map((t) => <option key={`${t.name}|${t.language}`} value={`${t.name}|${t.language}`}>{t.name} ({t.category.toLowerCase()}, {t.vars} variables)</option>)}</select></Field>
                  <Field label="Variables" hint="Separate with |, in order"><input name="params" placeholder="Aanya | Season 02" /></Field>
                  <div><button className="adm-btn adm-btn-primary">Send template</button></div>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
