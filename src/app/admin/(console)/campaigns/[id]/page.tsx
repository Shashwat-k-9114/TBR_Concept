import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { one, q } from "@/lib/db/sql";
import { audience, fill, type Segment } from "@/lib/campaigns";
import { deleteCampaign } from "@/lib/actions/campaigns";
import { listTemplates, whatsappConfigured } from "@/lib/whatsapp";
import { waLink } from "@/lib/phone";
import { Head, Kpi, Pill, when } from "@/components/console/ui";
import { CampaignEditor } from "@/components/console/CampaignEditor";
import { CampaignSend } from "@/components/console/CampaignSend";
import { ManualWa } from "@/components/console/ManualWa";
import { Confirm } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireStaff();
  const { id } = await params;
  const { saved } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const c = await one<{ id: string; name: string; channel: "email" | "whatsapp"; status: string; segment: Segment; subject: string | null; title: string | null; body: string | null; cta_label: string | null; cta_href: string | null; wa_template: string | null; wa_lang: string | null; wa_params: string[]; scheduled_at: string | null; sent_at: string | null; stats: Record<string, number>; error: string | null }>("select * from campaigns where id = $1", [id]);
  if (!c) notFound();
  const [events, templates, statuses] = await Promise.all([
    q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last"),
    c.channel === "whatsapp" ? listTemplates().catch(() => []) : Promise.resolve([]),
    c.channel === "email"
      ? q<{ status: string; n: number }>("select status, count(*)::int n from email_log where campaign_id = $1 group by status", [id])
      : q<{ status: string; n: number }>("select status, count(*)::int n from wa_messages where campaign_id = $1 group by status", [id]),
  ]);
  const done = c.status === "sent" || c.status === "sending";
  const manual = c.channel === "whatsapp" && !whatsappConfigured() && !done ? await audience(c.segment, "whatsapp") : [];
  const manualSent = manual.length ? new Set((await q<{ phone: string }>("select phone from wa_messages where campaign_id = $1", [id])).map((r) => r.phone)) : new Set<string>();
  return (
    <>
      <Head help="campaign" eyebrow={`${c.channel === "email" ? "Email" : "WhatsApp"} campaign`} title={c.name} actions={<Pill v={c.status} />}
        lede={c.sent_at ? `Sent ${when(c.sent_at, true)}` : c.scheduled_at ? `Scheduled for ${when(c.scheduled_at, true)} IST` : undefined} />
      {saved && <p className="con-note" role="status" style={{ marginBottom: 12 }}>Saved.</p>}
      {c.error && <p className="con-note" style={{ marginBottom: 12, borderColor: "var(--adm-danger)" }}>Last attempt failed: {c.error}</p>}
      {done ? (
        <>
          <div className="con-kpis">
            <Kpi label="Audience" value={c.stats?.audience ?? "–"} />
            {statuses.map((s) => <Kpi key={s.status} label={s.status} value={s.n} />)}
          </div>
          <section className="con-card"><h2>What was sent</h2>
            {c.channel === "email" ? <><p><b>{c.subject}</b></p><p className="adm-pre">{c.body}</p></> : <p>Template <b>{c.wa_template}</b> with {c.wa_params?.join(", ") || "no variables"}</p>}
          </section>
        </>
      ) : (
        <>
          <CampaignEditor channel={c.channel} events={events} templates={templates.filter((t) => t.status === "APPROVED")} waLive={whatsappConfigured()} initial={c} />
          <CampaignSend id={id} channel={c.channel} canSend={c.channel === "email" || whatsappConfigured()} />
          {manual.length > 0 && (
            <section className="con-card" style={{ marginTop: 16 }}>
              <h2>Send from your phone ({manualSent.size}/{manual.length} done)</h2>
              <p className="adm-muted" style={{ fontSize: "0.82rem", marginBottom: 10 }}>WhatsApp Business API isn&apos;t connected, so send each message from the TBR WhatsApp number on a phone. Tap a name, send, then come back and mark it.</p>
              <ManualWa campaignId={id} rows={manual.map((r) => ({ phone: r.phone!, name: r.name, leadId: r.leadId, done: manualSent.has(r.phone!), href: waLink(r.phone!, fill(c.body ?? "", r)), text: fill(c.body ?? "", r) }))} />
            </section>
          )}
          {(c.status === "draft" || c.status === "failed") && <form action={deleteCampaign.bind(null, id)} style={{ marginTop: 16 }}><Confirm message="Delete this draft campaign?">Delete draft</Confirm></form>}
        </>
      )}
    </>
  );
}
