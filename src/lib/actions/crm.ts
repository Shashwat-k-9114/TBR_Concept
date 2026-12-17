"use server";

import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/auth";
import { insert, insertMany, one, q, update } from "@/lib/db/sql";
import { STAGES, type Stage } from "@/lib/db/constants";
import { applicationDecision, broadcast } from "@/lib/email/templates";
import { sendMail, unsubscribeUrl } from "@/lib/email/send";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const num = (f: FormData, k: string) => Number(str(f, k)?.replace(/[,₹\s]/g, "") ?? 0) || 0;
const stageOf = (v: string | null): Stage | null => (v && (STAGES as readonly string[]).includes(v) ? (v as Stage) : null);
const log = (leadId: string, kind: string, body: string, actor: string) => q("insert into activities (lead_id, kind, body, actor_id) values ($1, $2, $3, $4)", [leadId, kind, body, actor]);

export async function createLead(f: FormData) {
  const me = await assertStaff();
  const row = await insert<{ id: string }>("leads", {
    kind: str(f, "kind") ?? "sponsor", title: str(f, "title") ?? "Untitled lead", name: str(f, "name"), email: str(f, "email"), phone: str(f, "phone"),
    product: str(f, "product"), value_inr: num(f, "value_inr"), source: str(f, "source") ?? "manual", org_id: str(f, "org_id"),
    next_action: str(f, "next_action"), next_action_on: str(f, "next_action_on"), owner_id: me.id, stage: stageOf(str(f, "stage")) ?? "new",
  }, "id");
  await log(row.id, "system", "Lead created by hand.", me.id);
  revalidatePath("/admin/leads");
  redirect(`/admin/leads/${row.id}`);
}

export async function updateLead(id: string, f: FormData) {
  const me = await assertStaff();
  const before = await one<{ stage: string }>("select stage from leads where id = $1", [id]);
  const stage = stageOf(str(f, "stage"));
  await update("leads", id, {
    title: str(f, "title") ?? undefined, name: str(f, "name"), email: str(f, "email"), phone: str(f, "phone"), product: str(f, "product"),
    value_inr: num(f, "value_inr"), kind: str(f, "kind") ?? undefined, org_id: str(f, "org_id"), next_action: str(f, "next_action"),
    next_action_on: str(f, "next_action_on"), lost_reason: str(f, "lost_reason"), stage: stage ?? undefined,
  });
  if (stage && before?.stage !== stage) await log(id, "stage", `Stage: ${before?.stage} → ${stage}`, me.id);
  revalidatePath(`/admin/leads/${id}`);
  revalidatePath("/admin/pipeline");
}

export async function moveStage(id: string, stage: Stage) {
  const me = await assertStaff();
  if (!stageOf(stage)) return { ok: false };
  const before = await one<{ stage: string }>("select stage from leads where id = $1", [id]);
  await q("update leads set stage = $1 where id = $2", [stage, id]);
  if (before && before.stage !== stage) await log(id, "stage", `Stage: ${before.stage} → ${stage}`, me.id);
  revalidatePath("/admin/pipeline");
  revalidatePath("/admin");
  return { ok: true };
}

export async function addActivity(leadId: string, f: FormData) {
  const me = await assertStaff();
  const body = str(f, "body");
  if (!body) return;
  const due = str(f, "due_on");
  await q("insert into activities (lead_id, kind, body, due_on, actor_id) values ($1, $2, $3, $4, $5)", [leadId, str(f, "kind") ?? "note", body, due, me.id]);
  if (due) await q("update leads set next_action = $1, next_action_on = $2 where id = $3", [body.slice(0, 140), due, leadId]);
  revalidatePath(`/admin/leads/${leadId}`);
}

export async function emailLead(leadId: string, f: FormData) {
  const me = await assertStaff();
  const lead = await one<{ email: string | null }>("select email from leads where id = $1", [leadId]);
  const subject = str(f, "subject"), body = str(f, "body");
  if (!lead?.email || !subject || !body) throw new Error("This lead needs an email address, a subject and a message.");
  const mail = broadcast(subject, subject, body, str(f, "cta_label") ?? undefined, str(f, "cta_href") ?? undefined, unsubscribeUrl(lead.email));
  mail.template = "one_to_one";
  const r = await sendMail(lead.email, mail, { leadId, sentBy: me.id });
  await log(leadId, "email", `${r.ok ? "Emailed" : "Email failed"}: ${subject}${r.error ? ` (${r.error})` : ""}`, me.id);
  revalidatePath(`/admin/leads/${leadId}`);
}

export async function deleteLead(id: string) {
  const me = await assertStaff();
  const gone = await one<{ title: string }>("delete from leads where id = $1 returning title", [id]);
  if (gone) await audit(me.id, "lead.delete", "lead", null, `Deleted lead “${gone.title}”`);
  revalidatePath("/admin/leads");
  redirect("/admin/leads");
}

export async function completeTask(activityId: string, leadId: string) {
  await assertStaff();
  await q("update activities set done = true where id = $1", [activityId]);
  revalidatePath(`/admin/leads/${leadId}`);
  revalidatePath("/admin");
}

// ---------------------------------------------------------------- organisations and contacts
export async function createOrg(f: FormData) {
  await assertStaff();
  try {
    await insert("organisations", { kind: str(f, "kind") ?? "other", name: str(f, "name"), website: str(f, "website"), city: str(f, "city"), segment: str(f, "segment"), priority: str(f, "priority"), notes: str(f, "notes") }, "id");
  } catch (e) {
    throw new Error(/duplicate|unique/i.test((e as Error).message) ? "That organisation already exists." : (e as Error).message);
  }
  revalidatePath("/admin/organisations");
}

export async function createContact(orgId: string, f: FormData) {
  await assertStaff();
  await insert("contacts", { org_id: orgId, full_name: str(f, "full_name") ?? "Unknown", designation: str(f, "designation"), email: str(f, "email"), phone: str(f, "phone"), linkedin: str(f, "linkedin"), source_url: str(f, "source_url"), verified_on: str(f, "verified_on") }, "id");
  revalidatePath(`/admin/organisations/${orgId}`);
}

/** CSV import. Columns are matched by header name; unknown columns are ignored. Up to 2,000 rows per import. */
export async function importRows(kind: "organisations" | "leads", rows: Record<string, string>[]) {
  const me = await assertStaff();
  const pick = (r: Record<string, string>, ...keys: string[]) => {
    for (const k of keys) for (const [h, v] of Object.entries(r)) if (h.toLowerCase().replace(/[^a-z]/g, "") === k && v?.trim()) return v.trim();
    return null;
  };
  const clean = rows.slice(0, 2000);
  let created = 0, skipped = 0;
  if (kind === "organisations") {
    for (const r of clean) {
      const name = pick(r, "name", "organisation", "organization", "institution", "company");
      if (!name) { skipped++; continue; }
      const k = (pick(r, "kind", "type", "category") ?? "other").toLowerCase();
      const org = await one<{ id: string }>(
        `insert into organisations (name, kind, website, city, segment, priority, notes) values ($1, $2, $3, $4, $5, $6, $7)
         on conflict (lower(name), kind) do nothing returning id`,
        [name, ["college", "company", "sponsor", "media", "government", "association", "expert"].includes(k) ? k : "other",
          pick(r, "website", "url", "site"), pick(r, "city", "location"), pick(r, "segment", "sector", "industry"), pick(r, "priority", "tier"), pick(r, "notes", "rationale")]);
      if (!org) { skipped++; continue; }
      created++;
      const person = pick(r, "contact", "contactname", "fullname", "person");
      if (person) await insert("contacts", { org_id: org.id, full_name: person, designation: pick(r, "designation", "title", "role"), email: pick(r, "email", "publicemail"), phone: pick(r, "phone"), source_url: pick(r, "source", "sourceurl"), linkedin: pick(r, "linkedin") }, "id");
    }
  } else {
    const batch = clean.map((r) => ({
      title: pick(r, "title", "lead", "organisation", "organization", "name") ?? "Imported lead",
      kind: ["sponsor", "company", "college", "partner", "delegate", "media", "expert", "audience", "contact", "waitlist"].includes((pick(r, "kind", "type") ?? "").toLowerCase()) ? pick(r, "kind", "type")!.toLowerCase() : "sponsor",
      name: pick(r, "contact", "contactname", "name"), email: pick(r, "email"), phone: pick(r, "phone"), product: pick(r, "product", "package", "tier"),
      value_inr: Number((pick(r, "value", "valueinr", "amount") ?? "0").replace(/[^0-9.]/g, "")) || 0, source: "import", owner_id: me.id,
      stage: stageOf((pick(r, "stage") ?? "").toLowerCase()) ?? "new",
    }));
    for (let i = 0; i < batch.length; i += 200) {
      try { created += await insertMany("leads", batch.slice(i, i + 200)); } catch { skipped += batch.slice(i, i + 200).length; }
    }
  }
  await audit(me.id, `${kind}.import`, kind === "leads" ? "lead" : "org", null, `Imported ${created} ${kind} from CSV (${skipped} skipped)`);
  revalidatePath(`/admin/${kind}`);
  return { created, skipped };
}

// ---------------------------------------------------------------- candidate applications
export async function setApplication(id: string, f: FormData) {
  const me = await assertStaff();
  const status = str(f, "status");
  const app = await one<{ status: string; full_name: string; email: string }>("select status, full_name, email from applications where id = $1", [id]);
  await q("update applications set status = coalesce($1, status), score = $2, panel_notes = $3 where id = $4", [status, str(f, "score") ? Number(str(f, "score")) : null, str(f, "panel_notes"), id]);
  if (f.get("notify") === "on" && app && status !== app.status && (status === "shortlisted" || status === "selected" || status === "not_selected")) {
    await sendMail(app.email, applicationDecision(app.full_name, status, str(f, "message") ?? undefined), { sentBy: me.id });
  }
  if (app && status && status !== app.status) await audit(me.id, "application.status", "application", id, `${app.full_name}: ${app.status} → ${status}`);
  revalidatePath(`/admin/applications/${id}`);
  revalidatePath("/admin/applications");
}

// ---------------------------------------------------------------- team
export async function addTeamMember(f: FormData) {
  const me = await assertStaff();
  if (me.role !== "founder") throw new Error("Only founders can change team access.");
  const email = str(f, "email")?.toLowerCase();
  const role = str(f, "role") ?? "team";
  if (!email || !["founder", "team", "editor"].includes(role)) return;
  await q(`insert into users (email, full_name, role) values ($1, $2, $3)
           on conflict (email) do update set role = excluded.role, full_name = coalesce(users.full_name, excluded.full_name)`, [email, str(f, "full_name"), role]);
  await audit(me.id, "team.add", "team", null, `Gave ${email} ${role} access`);
  revalidatePath("/admin/team");
}

export async function removeTeamMember(email: string) {
  const me = await assertStaff();
  if (me.role !== "founder") throw new Error("Only founders can change team access.");
  if (email.toLowerCase() === me.email.toLowerCase()) throw new Error("You can't remove yourself.");
  // Demote and end every open session for that person.
  await q("update users set role = 'member', session_version = session_version + 1 where email = $1", [email]);
  await audit(me.id, "team.remove", "team", null, `Removed console access for ${email}`);
  revalidatePath("/admin/team");
}
