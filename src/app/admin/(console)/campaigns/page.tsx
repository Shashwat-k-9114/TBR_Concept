import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { whatsappConfigured } from "@/lib/whatsapp";
import { Empty, Head, Kpi, Pill, when } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function Campaigns() {
  await requireStaff();
  const [rows, month] = await Promise.all([
    q<{ id: string; name: string; channel: string; status: string; scheduled_at: string | null; sent_at: string | null; stats: { audience?: number; sent?: number }; delivered: number; opened: number; clicked: number; read: number }>(
      `select c.id, c.name, c.channel, c.status, c.scheduled_at, c.sent_at, c.stats,
              (select count(*)::int from email_log e where e.campaign_id = c.id and e.status in ('delivered', 'opened', 'clicked'))
                + (select count(*)::int from wa_messages w where w.campaign_id = c.id and w.status in ('delivered', 'read')) delivered,
              (select count(*)::int from email_log e where e.campaign_id = c.id and e.status in ('opened', 'clicked')) opened,
              (select count(*)::int from email_log e where e.campaign_id = c.id and e.status = 'clicked') clicked,
              (select count(*)::int from wa_messages w where w.campaign_id = c.id and w.status = 'read') read
       from campaigns c order by coalesce(c.sent_at, c.scheduled_at, c.created_at) desc`),
    q<{ channel: string; n: number }>(
      `select 'email' channel, count(*)::int n from email_log where created_at > date_trunc('month', now()) and status <> 'skipped'
       union all select 'whatsapp', count(*)::int from wa_messages where direction = 'out' and created_at > date_trunc('month', now())`),
  ]);
  const n = (c: string) => month.find((m) => m.channel === c)?.n ?? 0;
  const pct = (a: number, b?: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
  return (
    <>
      <Head help="campaign" title="Campaigns" lede="Email and WhatsApp campaigns to any audience in the CRM: leads by type and stage, event registrations, candidates, organisation contacts. Schedule them, then watch delivery, opens and clicks."
        actions={<><Link className="adm-btn" href="/admin/campaigns/new?channel=whatsapp">New WhatsApp campaign</Link><Link className="adm-btn adm-btn-primary" href="/admin/campaigns/new?channel=email">New email campaign</Link></>} />
      <div className="con-kpis">
        <Kpi label="Emails this month" value={n("email")} />
        <Kpi label="WhatsApp this month" value={n("whatsapp")} sub={whatsappConfigured() ? "sent automatically" : "sent from your phone"} />
        <Kpi label="Campaigns sent" value={rows.filter((r) => r.status === "sent").length} />
        <Kpi label="Scheduled" value={rows.filter((r) => r.status === "scheduled").length} />
      </div>
      {rows.length === 0 ? <Empty title="No campaigns yet" action={{ href: "/admin/campaigns/new?channel=email", label: "Write your first email" }}>Start with a Season 02 announcement to your waitlist.</Empty> : (
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th>Campaign</th><th>Status</th><th className="con-num">Sent</th><th className="con-num">Delivered</th><th className="con-num adm-hide-sm">Opened / read</th><th className="con-num adm-hide-sm">Clicked</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td><Link href={`/admin/campaigns/${r.id}`}>{r.name}</Link><br /><small className="adm-muted">{r.channel === "email" ? "✉ Email" : "✆ WhatsApp"} · {r.sent_at ? `sent ${when(r.sent_at, true)}` : r.scheduled_at ? `for ${when(r.scheduled_at, true)}` : "draft"}</small></td>
              <td><Pill v={r.status} /></td><td className="con-num">{r.stats?.sent ?? "–"}</td><td className="con-num">{pct(r.delivered, r.stats?.sent)}</td>
              <td className="con-num adm-hide-sm">{r.channel === "email" ? pct(r.opened, r.stats?.sent) : pct(r.read, r.stats?.sent)}</td><td className="con-num adm-hide-sm">{r.channel === "email" ? pct(r.clicked, r.stats?.sent) : "–"}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      <p className="adm-muted" style={{ fontSize: "0.8rem", marginTop: 12 }}>Delivered, opened and clicked numbers appear once email tracking is switched on (Help → Connect email, last step).</p>
    </>
  );
}
