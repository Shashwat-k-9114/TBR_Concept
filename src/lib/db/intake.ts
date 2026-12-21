import "server-only";
import { canonicalCollege, nameKey } from "@/lib/talent/orgs";
import { insert, one, q } from "@/lib/db/sql";
import type { FormKey } from "@/lib/forms";
import { acknowledgement, teamAlert } from "@/lib/email/templates";
import { sendMail, teamInbox } from "@/lib/email/send";
import { siteUrl } from "@/lib/email/layout";

type D = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export async function upsertOrg(kind: string, raw: string | null, extra: D = {}) {
  if (!raw) return null;
  const name = kind === "college" ? canonicalCollege(raw) : raw.trim();
  const key = nameKey(name);
  const found = await one<{ id: string }>("select id from organisations where kind = $2 and (name_key = $1 or lower(name) = lower($3))", [key, kind, name]);
  if (found) return found.id;
  return (await insert<{ id: string }>("organisations", { kind, name, name_key: key, ...extra }, "id")).id;
}

export type IntakeResult = { name: string; email: string | null; summary: [string, string][]; link: string; leadId: string | null };

/** Turns a validated public form into CRM records. */
export async function intake(form: FormKey, d: D, ref: string): Promise<IntakeResult> {
  const email = s(d.email);
  let summary: [string, string][] = [];
  let name = "";
  let lead: D = { ref, kind: form, source: `web:${form}`, payload: d, email };

  switch (form) {
    case "candidate": {
      name = s(d.fullName) ?? "";
      const collegeId = await upsertOrg("college", s(d.college));
      const show = await one<{ id: string }>("select id from events where kind = 'show' and status in ('open', 'draft') order by starts_at nulls last limit 1");
      const app = await insert<{ id: string }>("applications", {
        ref, org_id: collegeId, event_id: show?.id ?? null, full_name: name, email, phone: s(d.phone), college: s(d.college), course: s(d.course), grad_year: d.gradYear ?? null,
        industry: s(d.industry), skills: s(d.skills), pitch_summary: s(d.pitchSummary), experience: s(d.experience),
        links: { portfolio: d.portfolioUrl ?? null, github: d.githubUrl ?? null, linkedin: d.linkedinUrl ?? null, resume: d.resumeUrl ?? null },
        consents: { terms: d.consentTerms, privacy: d.consentPrivacy, filming: d.consentFilming, publishPitch: d.consentPublishPitch, showNameCollege: d.consentShowNameCollege, promoClips: d.consentPromoClips },
      }, "id");
      summary = [["Name", name], ["College", s(d.college) ?? "–"], ["Industry", s(d.industry) ?? "–"]];
      return { name, email, summary, link: `${siteUrl}/admin/applications/${app.id}`, leadId: null };
    }
    case "audience":
      name = s(d.name) ?? "";
      lead = { ...lead, title: `Audience · ${name}`, name, phone: s(d.phone) };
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

  const row = await insert<{ id: string }>("leads", lead, "id");
  await q("insert into activities (lead_id, kind, body) values ($1, 'system', $2)", [row.id, `Created from the ${form} form (${ref}).`]);
  return { name, email, summary, link: `${siteUrl}/admin/leads/${row.id}`, leadId: row.id };
}

/** Runs after the response is sent: acknowledgement to the sender, alert to the team. */
export async function notifyIntake(form: string, ref: string, r: IntakeResult) {
  const jobs: Promise<unknown>[] = [];
  if (r.email) jobs.push(sendMail(r.email, acknowledgement(form, r.name, ref), { leadId: r.leadId }));
  const team = teamInbox();
  if (team.length) jobs.push(sendMail(team, teamAlert(form, ref, r.summary, r.link), { leadId: r.leadId }));
  await Promise.allSettled(jobs);
}
