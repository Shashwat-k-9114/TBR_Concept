import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { listTemplates, whatsappConfigured } from "@/lib/whatsapp";
import { Head } from "@/components/console/ui";
import { CampaignEditor } from "@/components/console/CampaignEditor";

export const dynamic = "force-dynamic";

export default async function NewCampaign({ searchParams }: { searchParams: Promise<{ channel?: string }> }) {
  await requireStaff();
  const channel = (await searchParams).channel === "whatsapp" ? "whatsapp" : "email";
  const [events, templates] = await Promise.all([
    q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last"),
    channel === "whatsapp" ? listTemplates().catch(() => []) : Promise.resolve([]),
  ]);
  return (
    <>
      <Head help="campaign" title={channel === "email" ? "New email campaign" : "New WhatsApp campaign"} />
      <CampaignEditor channel={channel} events={events} templates={templates.filter((t) => t.status === "APPROVED")} waLive={whatsappConfigured()} />
    </>
  );
}
