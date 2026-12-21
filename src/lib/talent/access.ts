import "server-only";
import { redirect } from "next/navigation";
import { requireSignedIn, isTeam, type Profile } from "@/lib/auth";
import { one } from "@/lib/db/sql";

export type Member = Profile & { org_id: string | null; org_name: string | null };

/** The signed-in person plus the organisation their portal access is tied to. */
export async function portalMember(next = "/portal"): Promise<Member> {
  const me = await requireSignedIn(next);
  const row = await one<{ org_id: string | null; org_name: string | null }>(
    "select u.org_id, o.name as org_name from users u left join organisations o on o.id = u.org_id where u.id = $1", [me.id]);
  return { ...me, org_id: row?.org_id ?? null, org_name: row?.org_name ?? null };
}

/** Recruiters (company accounts linked to an organisation) and the TBR team can open the talent pool. */
export async function requireRecruiter(): Promise<Member> {
  const m = await portalMember("/portal/talent");
  if (isTeam(m)) return m;
  if (m.role === "company" && m.org_id) return m;
  redirect("/portal?access=talent");
}

/** College staff see only their own institution. The team can look at any college with ?org=. */
export async function requireCollege(orgParam?: string): Promise<Member & { viewOrg: string }> {
  const m = await portalMember("/portal/campus");
  if (isTeam(m) && orgParam && /^[0-9a-f-]{36}$/.test(orgParam)) return { ...m, viewOrg: orgParam };
  if (m.role === "college" && m.org_id) return { ...m, viewOrg: m.org_id };
  if (isTeam(m)) redirect("/admin/people?tab=colleges");
  redirect("/portal?access=campus");
}
