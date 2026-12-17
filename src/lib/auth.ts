import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { dbConfigured, one } from "@/lib/db/sql";
import { USER_COOKIE, authConfigured, readSession } from "@/lib/session";

export type Role = "founder" | "team" | "editor" | "candidate" | "college" | "company" | "sponsor" | "delegate" | "member";
export type Profile = { id: string; email: string; full_name: string | null; role: Role };

const TEAM: Role[] = ["founder", "team"];
const EDITORS: Role[] = ["founder", "team", "editor"];

export const platformConfigured = () => dbConfigured() && authConfigured();

/** The signed-in user for this request, read once and cached for the render. */
export const currentProfile = cache(async (): Promise<Profile | null> => {
  if (!platformConfigured()) return null;
  const claims = await readSession((await cookies()).get(USER_COOKIE)?.value);
  if (!claims) return null;
  const u = await one<Profile & { session_version: number }>("select id, email, full_name, role, session_version from users where id = $1", [claims.uid]);
  if (!u || u.session_version !== claims.ver) return null;
  return { id: u.id, email: u.email, full_name: u.full_name, role: u.role };
});

export const isTeam = (p: Profile | null) => !!p && TEAM.includes(p.role);
export const isEditor = (p: Profile | null) => !!p && EDITORS.includes(p.role);

/** Page guard for the team console. Editors (content-only) may enter content pages. */
export async function requireStaff(level: "team" | "editor" = "team"): Promise<Profile> {
  const p = await currentProfile();
  if (!p) redirect("/admin/login");
  if (!(level === "team" ? isTeam(p) : isEditor(p))) redirect(isEditor(p) ? "/admin/content/gallery" : "/admin/login?denied=1");
  return p;
}

/** Server-action and route guard. Throws instead of redirecting. */
export async function assertStaff(level: "team" | "editor" = "team"): Promise<Profile> {
  const p = await currentProfile();
  if (!(level === "team" ? isTeam(p) : isEditor(p))) throw new Error("Not allowed. Please sign in with a team account.");
  return p!;
}

export async function requireSignedIn(next = "/portal"): Promise<Profile> {
  const p = await currentProfile();
  if (!p) redirect(`/portal/login?next=${encodeURIComponent(next)}`);
  return p;
}

/** Company financials are founders-only. */
export async function requireFounder(): Promise<Profile> {
  const p = await requireStaff();
  if (p.role !== "founder") redirect("/admin?founders=1");
  return p;
}
export async function assertFounder(): Promise<Profile> {
  const p = await assertStaff();
  if (p.role !== "founder") throw new Error("Only founders can see or change the company's finances.");
  return p;
}
