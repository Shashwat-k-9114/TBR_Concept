import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { Head } from "@/components/console/ui";
import { Kanban } from "@/components/console/Kanban";

export const dynamic = "force-dynamic";

export default async function Pipeline({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await requireStaff();
  const { kind } = await searchParams;
  const data = await q<{ id: string; title: string; stage: string; value_inr: string; kind: string; next_action_on: string | null }>(
    "select id, title, stage, value_inr, kind, next_action_on from leads where ($1::text is null and kind not in ('waitlist', 'audience', 'contact', 'candidate')) or kind::text = $1 order by updated_at desc limit 800", [kind || null]);
  return (
    <>
      <Head help="pipeline" title="Pipeline" lede="Drag a card to move it. On a phone, tap a card and change its stage."
        actions={<form method="get" style={{ display: "flex", gap: 8 }}><select name="kind" defaultValue={kind ?? ""} aria-label="Type"><option value="">Sales leads</option><option>sponsor</option><option>company</option><option>college</option><option>partner</option><option>delegate</option><option>media</option></select><button className="adm-btn">Show</button></form>} />
      <Kanban leads={data.map((l) => ({ ...l, value_inr: Number(l.value_inr) }))} />
    </>
  );
}
