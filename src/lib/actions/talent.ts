"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { assertStaff, requireSignedIn } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { insert, one, q } from "@/lib/db/sql";
import { upsertOrg } from "@/lib/db/intake";
import { sendMail, teamInbox } from "@/lib/email/send";
import { teamAlert } from "@/lib/email/templates";
import { siteUrl } from "@/lib/email/layout";
import { makeRef } from "@/lib/security";
import { requireCollege, requireRecruiter } from "@/lib/talent/access";
import { REQUEST_KINDS, type RequestKind } from "@/lib/talent/queries";

const str = (f: FormData, k: string, max = 2000) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
};
const safeUrl = (v: string | null) => (v && /^https:\/\/[^\s]+$/i.test(v) ? v : null);
const alertTeam = (kind: string, ref: string, rows: [string, string][], link: string) => {
  const to = teamInbox();
  if (to.length) after(() => sendMail(to, teamAlert(kind, ref, rows, link)).then(() => undefined));
};

// ------------------------------------------------------------ recruiters

/** A recruiter asks TBR to broker contact. The candidate's details are never revealed by this action. */
export async function requestTalent(ref: string, f: FormData) {
  const me = await requireRecruiter();
  const kind = str(f, "kind") as RequestKind | null;
  if (!kind || !(kind in REQUEST_KINDS)) redirect(`/portal/talent/${ref}?error=${encodeURIComponent("Choose what you would like us to do.")}`);
  const app = await one<{ id: string; full_name: string }>("select id, full_name from applications where ref = $1 and pool_visible", [ref]);
  if (!app) redirect("/portal/talent");
  const open = await one<{ id: string }>("select id from talent_requests where application_id = $1 and requested_by = $2 and kind = $3 and status in ('new', 'asked_candidate', 'candidate_yes')", [app.id, me.id, kind]);
  if (open) redirect(`/portal/talent/${ref}?sent=already`);
  const rq = makeRef("TBR-T");
  await insert("talent_requests", { ref: rq, application_id: app.id, org_id: me.org_id, requested_by: me.id, kind, role_title: str(f, "role_title", 200), message: str(f, "message") });
  alertTeam(`talent request (${REQUEST_KINDS[kind].short})`, rq, [["Company", me.org_name ?? me.email], ["Candidate", app.full_name], ["Role", str(f, "role_title", 200) ?? "–"]], `${siteUrl}/admin/introductions`);
  revalidatePath("/portal/talent/requests");
  redirect(`/portal/talent/${ref}?sent=${kind}`);
}

export async function toggleShortlist(ref: string) {
  const me = await requireRecruiter();
  const app = await one<{ id: string }>("select id from applications where ref = $1 and pool_visible", [ref]);
  if (!app) return;
  const had = await one("select 1 from talent_shortlist where user_id = $1 and application_id = $2", [me.id, app.id]);
  if (had) await q("delete from talent_shortlist where user_id = $1 and application_id = $2", [me.id, app.id]);
  else await q("insert into talent_shortlist (user_id, application_id) values ($1, $2) on conflict do nothing", [me.id, app.id]);
  revalidatePath("/portal/talent");
  revalidatePath(`/portal/talent/${ref}`);
}

// ------------------------------------------------------------ colleges

const COLLEGE_KINDS = ["campus_show", "readiness_workshop", "screening_round", "placement_report", "other"] as const;

export async function collegeRequest(f: FormData) {
  const me = await requireCollege();
  const kind = str(f, "kind");
  if (!kind || !(COLLEGE_KINDS as readonly string[]).includes(kind)) redirect("/portal/campus?error=Choose%20a%20request");
  await insert("college_requests", { org_id: me.viewOrg, requested_by: me.id, kind, message: str(f, "message") });
  const lead = await insert<{ id: string }>("leads", { kind: "college", title: `Campus request (${kind.replace(/_/g, " ")}) · ${me.org_name ?? ""}`, name: me.full_name, email: me.email, org_id: me.viewOrg, source: "portal:campus", product: kind, payload: { message: str(f, "message") } }, "id");
  alertTeam("college request", kind.replace(/_/g, " "), [["College", me.org_name ?? "–"], ["From", me.email]], `${siteUrl}/admin/leads/${lead.id}`);
  revalidatePath("/portal/campus");
  redirect("/portal/campus?sent=1");
}

// ------------------------------------------------------------ candidates

/** Candidates manage what recruiters see. Only their own applications, matched by the signed-in email. */
export async function updateMyProfile(f: FormData) {
  const me = await requireSignedIn();
  const ref = str(f, "ref", 40);
  const app = await one<{ id: string; links: Record<string, string | null> }>("select id, links from applications where ref = $1 and email = $2", [ref, me.email]);
  if (!app) redirect("/portal?error=Application%20not%20found");
  const links = { ...(app.links ?? {}), portfolio: safeUrl(str(f, "portfolio", 400)), github: safeUrl(str(f, "github", 400)), resume: safeUrl(str(f, "resume", 400)) ?? app.links?.resume ?? null };
  await q("update applications set headline = $1, skills = coalesce($2, skills), pitch_video_url = $3, links = $4, pool_visible = $5, updated_at = now() where id = $6",
    [str(f, "headline", 140), str(f, "skills", 500), safeUrl(str(f, "pitch_video_url", 400)), JSON.stringify(links), f.get("pool_visible") === "on", app.id]);
  revalidatePath("/portal");
  redirect("/portal?saved=1");
}

/** Candidates answer a brokered request; the team sees the answer and makes the introduction. */
export async function answerRequest(id: string, f: FormData) {
  const me = await requireSignedIn();
  const answer = str(f, "answer");
  if (answer !== "yes" && answer !== "no") return;
  const rq = await one<{ ref: string }>(
    "update talent_requests t set status = $1, updated_at = now() from applications a where t.id = $2 and a.id = t.application_id and a.email = $3 and t.status in ('new', 'asked_candidate') returning t.ref",
    [answer === "yes" ? "candidate_yes" : "candidate_no", id, me.email]);
  if (rq) alertTeam("candidate answer", rq.ref, [["Answer", answer === "yes" ? "Interested" : "Declined"], ["Candidate", me.email]], `${siteUrl}/admin/introductions`);
  revalidatePath("/portal");
}

// ------------------------------------------------------------ team

export async function setTalentProfile(id: string, f: FormData) {
  const me = await assertStaff();
  const college = str(f, "college", 200);
  const orgId = college ? await upsertOrg("college", college) : null;
  const attendance = str(f, "attendance");
  await q(`update applications set headline = $1, pitch_video_url = $2, feedback = $3, pool_visible = $4, attendance = $5,
           college = coalesce($6, college), org_id = coalesce($7, org_id), event_id = coalesce($8::uuid, event_id), updated_at = now() where id = $9`,
    [str(f, "headline", 140), safeUrl(str(f, "pitch_video_url", 400)), str(f, "feedback", 4000), f.get("pool_visible") === "on",
      attendance && ["attended", "walk_in", "no_show"].includes(attendance) ? attendance : null, college, orgId, str(f, "event_id"), id]);
  await audit(me.id, "application.profile", "application", id, "Updated talent profile");
  revalidatePath(`/admin/applications/${id}`);
  redirect(`/admin/applications/${id}?saved=1`);
}

const REQ_STATUSES = ["new", "asked_candidate", "candidate_yes", "candidate_no", "connected", "closed"];

export async function updateTalentRequest(id: string, f: FormData) {
  const me = await assertStaff();
  const status = str(f, "status");
  if (!status || !REQ_STATUSES.includes(status)) return;
  await q("update talent_requests set status = $1, team_notes = $2, updated_at = now() where id = $3", [status, str(f, "team_notes"), id]);
  await audit(me.id, "talent.request", "talent_request", id, `Status → ${status}`);
  revalidatePath("/admin/introductions");
}

/** Gives a recruiter or college staff member portal access tied to their organisation. Never grants staff roles. */
export async function grantPortalAccess(f: FormData) {
  const me = await assertStaff();
  const email = str(f, "email", 200)?.toLowerCase();
  const role = str(f, "role");
  const orgName = str(f, "org", 200);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (role !== "company" && role !== "college") || !orgName) {
    redirect("/admin/people?tab=access&error=" + encodeURIComponent("Enter an email, choose recruiter or college, and name the organisation."));
  }
  const existing = await one<{ role: string }>("select role from users where email = $1", [email]);
  if (existing && ["founder", "team", "editor"].includes(existing.role)) redirect("/admin/people?tab=access&error=" + encodeURIComponent("That person is on the team already."));
  const orgId = await upsertOrg(role, orgName);
  await q(`insert into users (email, full_name, role, org_id) values ($1, $2, $3, $4)
           on conflict (email) do update set role = excluded.role, org_id = excluded.org_id, full_name = coalesce(users.full_name, excluded.full_name)`,
    [email, str(f, "full_name", 120), role, orgId]);
  await audit(me.id, "portal.access", "user", null, `Gave ${email} ${role} portal access for ${orgName}`);
  revalidatePath("/admin/people");
  redirect("/admin/people?tab=access&saved=1");
}

export async function revokePortalAccess(email: string) {
  const me = await assertStaff();
  await q("update users set role = 'member', org_id = null, session_version = session_version + 1 where email = $1 and role in ('company', 'college')", [email]);
  await audit(me.id, "portal.revoke", "user", null, `Removed portal access for ${email}`);
  revalidatePath("/admin/people");
}
