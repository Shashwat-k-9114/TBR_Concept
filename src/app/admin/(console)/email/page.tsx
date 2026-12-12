import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { emailConfigured } from "@/lib/email/send";
import { Head, Pill, Tabs, when } from "@/components/console/ui";
import { Composer } from "@/components/console/Composer";

export const dynamic = "force-dynamic";

export default async function Email({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireStaff();
  const { tab = "compose" } = await searchParams;
  const sb = await serverClient();
  const [{ data: events }, { data: log }] = await Promise.all([
    sb.from("events").select("id,title").order("starts_at", { ascending: false }),
    tab === "log" ? sb.from("email_log").select("to_email,template,subject,status,error,created_at").order("created_at", { ascending: false }).limit(300) : Promise.resolve({ data: [] as never[] }),
  ]);
  return (
    <>
      <Head title="Email" lede="Branded email through Resend: one-off broadcasts to any segment, with a live preview, a test send and one-click unsubscribe. Every transactional email is logged here too." />
      {!emailConfigured() && <p className="con-note" style={{ marginBottom: 14 }}>RESEND_API_KEY is not set, so emails are logged as “skipped” instead of sent.</p>}
      <Tabs current={`/admin/email?tab=${tab}`} items={[{ href: "/admin/email?tab=compose", label: "Compose" }, { href: "/admin/email?tab=log", label: "Sent log" }]} />
      {tab === "compose" ? <Composer events={events ?? []} /> : (
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th>To</th><th>Subject</th><th className="adm-hide-sm">Template</th><th>Status</th><th className="adm-hide-sm">When</th></tr></thead>
          <tbody>{(log ?? []).map((m, i) => (
            <tr key={i}><td>{m.to_email}</td><td>{m.subject}{m.error && <><br /><small className="adm-muted">{m.error}</small></>}</td><td className="adm-hide-sm">{m.template}</td><td><Pill v={m.status} /></td><td className="adm-hide-sm adm-nowrap">{when(m.created_at, true)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
