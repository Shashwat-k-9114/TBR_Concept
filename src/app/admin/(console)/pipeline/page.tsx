import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { Head } from "@/components/console/ui";
import { Kanban } from "@/components/console/Kanban";

export const dynamic = "force-dynamic";

export default async function Pipeline({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await requireStaff();
  const { kind } = await searchParams;
  const sb = await serverClient();
  let q = sb.from("leads").select("id,title,stage,value_inr,kind,next_action_on").not("kind", "in", "(waitlist,audience,contact)").order("updated_at", { ascending: false }).limit(800);
  if (kind) q = q.eq("kind", kind);
  const { data } = await q;
  return (
    <>
      <Head title="Pipeline" lede="Drag a card to move it. On a phone, tap a card and change its stage."
        actions={<form method="get" style={{ display: "flex", gap: 8 }}><select name="kind" defaultValue={kind ?? ""} aria-label="Type"><option value="">Sales leads</option><option>sponsor</option><option>company</option><option>college</option><option>partner</option><option>delegate</option><option>media</option></select><button className="adm-btn">Show</button></form>} />
      <Kanban leads={(data ?? []).map((l) => ({ ...l, value_inr: Number(l.value_inr) }))} />
    </>
  );
}
