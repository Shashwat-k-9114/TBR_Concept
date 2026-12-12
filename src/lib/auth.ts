import "server-only";
import { redirect } from "next/navigation";
import { supabaseConfigured } from "./supa/config";
import { serverClient } from "./supa/server";

export type Role = "founder" | "team" | "editor" | "candidate" | "college" | "company" | "sponsor" | "delegate" | "member";
export type Profile = { id: string; email: string; full_name: string | null; role: Role };

const TEAM: Role[] = ["founder", "team"];
const EDITORS: Role[] = ["founder", "team", "editor"];

export async function currentProfile(): Promise<Profile | null> {
  if (!supabaseConfigured()) return null;
  const sb = await serverClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await sb.from("profiles").select("id,email,full_name,role").eq("id", data.user.id).maybeSingle();
  return (p as Profile | null) ?? { id: data.user.id, email: data.user.email ?? "", full_name: null, role: "member" };
}

export const isTeam = (p: Profile | null) => !!p && TEAM.includes(p.role);
export const isEditor = (p: Profile | null) => !!p && EDITORS.includes(p.role);

/** Page guard for the team console. Editors (content-only) may enter content pages. */
export async function requireStaff(level: "team" | "editor" = "team"): Promise<Profile> {
  const p = await currentProfile();
  if (!p) redirect("/admin/login");
  if (!(level === "team" ? isTeam(p) : isEditor(p))) redirect("/admin/login?denied=1");
  return p;
}

/** API/server-action guard: returns the profile or throws a 403-style error. */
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
