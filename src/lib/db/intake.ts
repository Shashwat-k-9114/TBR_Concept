import "server-only";
import { adminClient } from "@/lib/supa/admin";
import type { FormKey } from "@/lib/forms";
import { acknowledgement, teamAlert } from "@/lib/email/templates";
import { sendMail, teamInbox } from "@/lib/email/send";
import { siteUrl } from "@/lib/email/layout";

type D = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

async function upsertOrg(kind: string, name: string | null, extra: D = {}) {
  if (!name) return null;
  const sb = adminClient();
  const { data: found } = await sb.from("organisations").select("id").ilike("name", name).eq("kind", kind).maybeSingle();
  if (found) return found.id as string;
  const { data } = await sb.from("organisations").insert({ kind, name, ...extra }).select("id").single();
  return (data?.id as string) ?? null;
}

/** Turns a validated public form into CRM records. Returns ids for the follow-up emails. */
export async function intake(form: FormKey, d: D, ref: string | undefined) {
  const sb = adminClient();
  const email = s(d.email);
  let lead: D = { ref: ref ?? null, kind: form, source: `web:${form}`, payload: d, email };
  let summary: [string, string][] = [];
  let name = "";

  switch (form) {
    case "candidate": {
      name = s(d.fullName) ?? "";
      const { data: app } = await sb.from("applications").insert({
        ref, full_name: name, email, phone: s(d.phone), college: s(d.college), course: s(d.course), grad_year: d.gradYear ?? null,
        industry: s(d.industry), skills: s(d.skills), pitch_summary: s(d.pitchSummary), experience: s(d.experience),
        links: { portfolio: d.portfolioUrl ?? null, github: d.githubUrl ?? null, linkedin: d.linkedinUrl ?? null, resume: d.resumeUrl ?? null },
        consents: { terms: d.consentTerms, privacy: d.consentPrivacy, filming: d.consentFilming, publishPitch: d.consentPublishPitch, showNameCollege: d.consentShowNameCollege, promoClips: d.consentPromoClips },
      }).select("id").single();
      summary = [["Name", name], ["College", s(d.college) ?? "–"], ["Industry", s(d.industry) ?? "–"]];
      await sb.from("activities").insert({ kind: "system", body: `Candidate application ${ref} received.` });
      lead = null as unknown as D; // candidates live in applications, not the sales pipeline
      return { name, email, summary, link: `${siteUrl}/admin/applications/${app?.id ?? ""}`, leadId: null };
    }
    case "audience":
      name = s(d.name) ?? "";
      lead = { ...lead, title: `Audience · ${name}`, name, phone: s(d.phone), value_inr: 0 };
      summary = [["Name", name], ["Tickets", String(d.quantity ?? 1)]];
      break;
    case "waitlist":
      name = s(d.name) ?? "";
      lead = { ...lead, kind: "waitlist", title: `Waitlist (${d.kind}) · ${name}`, name, stage: "nurture" };
      summary = [["Name", name], ["List", String(d.kind)]];
      break;
    case "company": {
      name = s(d.contactName) ?? "";
      const org = await upsertOrg("company", s(d.organization), { segment: s(d.industry) });
      lead = { ...lead, title: `Recruiter · ${s(d.organization)}`, name, org_id: org, product: "Recruiter seat (show)" };
      summary = [["Organisation", s(d.organization) ?? "–"], ["Contact", `${name}, ${s(d.role) ?? ""}`], ["Openings", String(d.openings ?? "–")]];
      break;
    }
    case "college": {
      name = s(d.contactName) ?? "";
      const org = await upsertOrg("college", s(d.institution), { city: s(d.city) });
      lead = { ...lead, title: `Campus · ${s(d.institution)}`, name, phone: s(d.phone), org_id: org, product: "Campus partnership" };
      summary = [["Institution", s(d.institution) ?? "–"], ["City", s(d.city) ?? "–"], ["Contact", name]];
      break;
    }
    case "sponsor": {
      name = s(d.contactName) ?? "";
      const org = await upsertOrg("sponsor", s(d.organization));
      lead = { ...lead, title: `Sponsor · ${s(d.organization)}`, name, phone: s(d.phone), org_id: org, product: String(d.interest ?? "Sponsorship") };
      summary = [["Organisation", s(d.organization) ?? "–"], ["Interest", String(d.interest ?? "–")], ["Budget", String(d.budgetRange ?? "–")]];
      break;
    }
    case "contact":
      name = s(d.name) ?? "";
      lead = { ...lead, title: `Message · ${d.topic} · ${name}`, name };
      summary = [["Name", name], ["Topic", String(d.topic)], ["Message", String(d.message ?? "").slice(0, 300)]];
      break;
  }

  const { data: row } = await sb.from("leads").insert(lead).select("id").single();
  if (row) await sb.from("activities").insert({ lead_id: row.id, kind: "system", body: `Created from the ${form} form${ref ? ` (${ref})` : ""}.` });
  return { name, email, summary, link: `${siteUrl}/admin/leads/${row?.id ?? ""}`, leadId: (row?.id as string) ?? null };
}

/** Runs after the response is sent: acknowledgement to the sender, alert to the team. */
export async function notifyIntake(form: string, ref: string, r: { name: string; email: string | null; summary: [string, string][]; link: string; leadId: string | null }) {
  const jobs: Promise<unknown>[] = [];
  if (r.email) jobs.push(sendMail(r.email, acknowledgement(form, r.name, ref), { leadId: r.leadId }));
  const team = teamInbox();
  if (team.length) jobs.push(sendMail(team, teamAlert(form, ref, r.summary, r.link), { leadId: r.leadId }));
  await Promise.allSettled(jobs);
}
