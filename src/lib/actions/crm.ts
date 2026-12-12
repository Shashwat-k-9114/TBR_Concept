"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { STAGES, type Stage } from "@/lib/db/constants";
import { applicationDecision } from "@/lib/email/templates";
import { sendMail } from "@/lib/email/send";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const num = (f: FormData, k: string) => Number(str(f, k)?.replace(/[,₹\s]/g, "") ?? 0) || 0;

export async function createLead(f: FormData) {
  const me = await assertStaff();
  const sb = await serverClient();
  const { data, error } = await sb.from("leads").insert({
    kind: str(f, "kind") ?? "sponsor", title: str(f, "title") ?? "Untitled lead", name: str(f, "name"), email: str(f, "email"), phone: str(f, "phone"),
    product: str(f, "product"), value_inr: num(f, "value_inr"), source: str(f, "source") ?? "manual", org_id: str(f, "org_id"),
    next_action: str(f, "next_action"), next_action_on: str(f, "next_action_on"), owner_id: me.id, stage: (str(f, "stage") as Stage) ?? "new",
  }).select("id").single();
  if (error) throw new Error(error.message);
  await sb.from("activities").insert({ lead_id: data.id, kind: "system", body: "Lead created by hand.", actor_id: me.id });
  revalidatePath("/admin/leads");
  redirect(`/admin/leads/${data.id}`);
}

export async function updateLead(id: string, f: FormData) {
  const me = await assertStaff();
  const sb = await serverClient();
  const { data: before } = await sb.from("leads").select("stage").eq("id", id).single();
  const stage = str(f, "stage") as Stage | null;
  const patch = {
    title: str(f, "title"), name: str(f, "name"), email: str(f, "email"), phone: str(f, "phone"), product: str(f, "product"),
    value_inr: num(f, "value_inr"), kind: str(f, "kind"), org_id: str(f, "org_id"), next_action: str(f, "next_action"),
    next_action_on: str(f, "next_action_on"), lost_reason: str(f, "lost_reason"), ...(stage && STAGES.includes(stage) ? { stage } : {}),
  };
  const { error } = await sb.from("leads").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
  if (stage && before?.stage !== stage) await sb.from("activities").insert({ lead_id: id, kind: "stage", body: `Stage: ${before?.stage} → ${stage}`, actor_id: me.id });
  revalidatePath(`/admin/leads/${id}`);
  revalidatePath("/admin/pipeline");
}

export async function moveStage(id: string, stage: Stage) {
  const me = await assertStaff();
  if (!STAGES.includes(stage)) return { ok: false };
  const sb = await serverClient();
  const { data: before } = await sb.from("leads").select("stage").eq("id", id).single();
  const { error } = await sb.from("leads").update({ stage }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  await sb.from("activities").insert({ lead_id: id, kind: "stage", body: `Stage: ${before?.stage} → ${stage}`, actor_id: me.id });
  revalidatePath("/admin/pipeline");
  revalidatePath("/admin");
  return { ok: true };
}

export async function addActivity(leadId: string, f: FormData) {
  const me = await assertStaff();
  const body = str(f, "body");
  if (!body) return;
  const sb = await serverClient();
  await sb.from("activities").insert({ lead_id: leadId, kind: str(f, "kind") ?? "note", body, due_on: str(f, "due_on"), actor_id: me.id });
  if (str(f, "due_on")) await sb.from("leads").update({ next_action: body.slice(0, 140), next_action_on: str(f, "due_on") }).eq("id", leadId);
  revalidatePath(`/admin/leads/${leadId}`);
}

export async function emailLead(leadId: string, f: FormData) {
  const me = await assertStaff();
  const sb = await serverClient();
  const { data: lead } = await sb.from("leads").select("email,name").eq("id", leadId).single();
  const subject = str(f, "subject");
  const body = str(f, "body");
  if (!lead?.email || !subject || !body) throw new Error("This lead needs an email address, a subject and a message.");
  const { broadcast } = await import("@/lib/email/templates");
  const { unsubscribeUrl } = await import("@/lib/email/send");
  const mail = broadcast(subject, subject, body, str(f, "cta_label") ?? undefined, str(f, "cta_href") ?? undefined, unsubscribeUrl(lead.email));
  mail.template = "one_to_one";
  const r = await sendMail(lead.email, mail, { leadId, sentBy: me.id });
  await sb.from("activities").insert({ lead_id: leadId, kind: "email", body: `${r.ok ? "Emailed" : "Email failed"}: ${subject}${r.error ? ` (${r.error})` : ""}`, actor_id: me.id });
  revalidatePath(`/admin/leads/${leadId}`);
}

export async function deleteLead(id: string) {
  await assertStaff();
  const sb = await serverClient();
  await sb.from("leads").delete().eq("id", id);
  revalidatePath("/admin/leads");
  redirect("/admin/leads");
}

export async function completeTask(activityId: string, leadId: string) {
  await assertStaff();
  const sb = await serverClient();
  await sb.from("activities").update({ done: true }).eq("id", activityId);
  revalidatePath(`/admin/leads/${leadId}`);
  revalidatePath("/admin");
}

// ---------------------------------------------------------------- organisations and contacts
export async function createOrg(f: FormData) {
  await assertStaff();
  const sb = await serverClient();
  const { error } = await sb.from("organisations").insert({ kind: str(f, "kind") ?? "other", name: str(f, "name"), website: str(f, "website"), city: str(f, "city"), segment: str(f, "segment"), priority: str(f, "priority"), notes: str(f, "notes") });
  if (error) throw new Error(error.message.includes("duplicate") ? "That organisation already exists." : error.message);
  revalidatePath("/admin/organisations");
}

export async function createContact(orgId: string, f: FormData) {
  await assertStaff();
  const sb = await serverClient();
  await sb.from("contacts").insert({ org_id: orgId, full_name: str(f, "full_name") ?? "Unknown", designation: str(f, "designation"), email: str(f, "email"), phone: str(f, "phone"), linkedin: str(f, "linkedin"), source_url: str(f, "source_url"), verified_on: str(f, "verified_on") });
  revalidatePath(`/admin/organisations/${orgId}`);
}

/** CSV import. Columns are matched by header name; unknown columns are ignored. Rows are capped at 2,000 per import. */
export async function importRows(kind: "organisations" | "leads", rows: Record<string, string>[]) {
  const me = await assertStaff();
  const sb = await serverClient();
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
      const { data, error } = await sb.from("organisations").insert({
        name, kind: ["college", "company", "sponsor", "media", "government", "association", "expert"].includes(k) ? k : "other",
        website: pick(r, "website", "url", "site"), city: pick(r, "city", "location"), segment: pick(r, "segment", "sector", "industry"), priority: pick(r, "priority", "tier"), notes: pick(r, "notes", "rationale"),
      }).select("id").single();
      if (error) { skipped++; continue; }
      created++;
      const person = pick(r, "contact", "contactname", "fullname", "person");
      if (person && data) await sb.from("contacts").insert({ org_id: data.id, full_name: person, designation: pick(r, "designation", "title", "role"), email: pick(r, "email", "publicemail"), phone: pick(r, "phone"), source_url: pick(r, "source", "sourceurl"), linkedin: pick(r, "linkedin") });
    }
  } else {
    const batch = clean.map((r) => ({
      title: pick(r, "title", "lead", "organisation", "organization", "name") ?? "Imported lead", kind: (pick(r, "kind", "type") ?? "sponsor").toLowerCase(),
      name: pick(r, "contact", "contactname", "name"), email: pick(r, "email"), phone: pick(r, "phone"), product: pick(r, "product", "package", "tier"),
      value_inr: Number((pick(r, "value", "valueinr", "amount") ?? "0").replace(/[^0-9.]/g, "")) || 0, source: "import", owner_id: me.id,
      stage: (pick(r, "stage") ?? "new").toLowerCase(),
    })).map((l) => ({ ...l, stage: STAGES.includes(l.stage as Stage) ? l.stage : "new" }));
    for (let i = 0; i < batch.length; i += 200) {
      const { error, count } = await sb.from("leads").insert(batch.slice(i, i + 200), { count: "exact" });
      if (error) skipped += batch.slice(i, i + 200).length; else created += count ?? 0;
    }
  }
  revalidatePath(`/admin/${kind}`);
  return { created, skipped };
}

// ---------------------------------------------------------------- candidate applications
export async function setApplication(id: string, f: FormData) {
  const me = await assertStaff();
  const sb = await serverClient();
  const status = str(f, "status");
  const notify = f.get("notify") === "on";
  const { data: app } = await sb.from("applications").select("status,full_name,email").eq("id", id).single();
  await sb.from("applications").update({ status, score: str(f, "score") ? Number(str(f, "score")) : null, panel_notes: str(f, "panel_notes") }).eq("id", id);
  if (notify && app && status !== app.status && (status === "shortlisted" || status === "selected" || status === "not_selected")) {
    await sendMail(app.email, applicationDecision(app.full_name, status, str(f, "message") ?? undefined), { sentBy: me.id });
  }
  revalidatePath(`/admin/applications/${id}`);
  revalidatePath("/admin/applications");
}

// ---------------------------------------------------------------- team
export async function addTeamMember(f: FormData) {
  const me = await assertStaff();
  if (me.role !== "founder") throw new Error("Only founders can change team access.");
  const sb = await serverClient();
  const email = str(f, "email")?.toLowerCase();
  if (!email) return;
  await sb.from("team_allowlist").upsert({ email, role: str(f, "role") ?? "team", full_name: str(f, "full_name") });
  revalidatePath("/admin/team");
}

export async function removeTeamMember(email: string) {
  const me = await assertStaff();
  if (me.role !== "founder") throw new Error("Only founders can change team access.");
  if (email.toLowerCase() === me.email.toLowerCase()) throw new Error("You can't remove yourself.");
  const sb = await serverClient();
  await sb.from("team_allowlist").delete().eq("email", email);
  await sb.from("profiles").update({ role: "member" }).eq("email", email);
  revalidatePath("/admin/team");
}
