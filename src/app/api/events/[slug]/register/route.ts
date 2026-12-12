import { after } from "next/server";
import { z } from "zod";
import { adminClient } from "@/lib/supa/admin";
import { serviceConfigured } from "@/lib/supa/config";
import { clientIp, json, limitHit, makeRef, readJson, sameOrigin } from "@/lib/security";
import { fieldErrors } from "@/lib/validation";
import { acknowledgement, registrationApproved, teamAlert } from "@/lib/email/templates";
import { sendMail, teamInbox } from "@/lib/email/send";
import { siteUrl } from "@/lib/email/layout";

export const runtime = "nodejs";

const t = (min: number, max: number, label: string) => z.string().trim().min(min, `${label} is required`).max(max, `${label} is too long`);
const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const schema = z.object({
  fullName: t(2, 120, "Name"),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: z.string().trim().max(20).optional().transform((v) => v || null).refine((v) => !v || /^(\+?91[\s-]?)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, "")), "Enter a 10-digit Indian mobile"),
  organisation: t(2, 160, "Organisation"),
  designation: t(2, 120, "Designation"),
  kind: z.enum(["delegate", "sponsor_guest", "media", "audience"], { error: "Choose one" }),
  interests: opt(500), dietary: opt(120), accessibility: opt(200),
  consentPrivacy: z.literal(true, { error: "Please accept the privacy notice" }),
  consentFilming: z.boolean().default(false), consentUpdates: z.boolean().default(false),
});

export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  if (!sameOrigin(req)) return json({ error: "forbidden", message: "Cross-site request blocked." }, 403);
  if (!limitHit(`reg:${clientIp(req)}`, 5)) return json({ error: "rate_limited", message: "Too many attempts. Please wait a minute." }, 429);
  if (!serviceConfigured()) return json({ error: "unavailable", message: "Registration is not available right now. Please email us." }, 503);
  const body = await readJson(req);
  if (!body || typeof body !== "object") return json({ error: "bad_request", message: "Malformed request." }, 400);
  if ((body as { website?: string }).website) return json({ ok: true, ref: "TBR-D-000000" }, 201);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return json({ error: "validation", fields: fieldErrors(parsed.error), message: "Please check the highlighted fields." }, 422);
  const d = parsed.data;

  const sb = adminClient();
  const { slug } = await ctx.params;
  const { data: ev } = await sb.from("events").select("id,title,status,starts_at,venue,city,slug,capacity,requires_approval,is_public").eq("slug", slug).maybeSingle();
  if (!ev || !ev.is_public) return json({ error: "not_found", message: "Event not found." }, 404);
  if (ev.status !== "open") return json({ error: "closed", message: "Registration for this event is closed." }, 403);

  const { data: dupe } = await sb.from("registrations").select("ref").eq("event_id", ev.id).eq("email", d.email).not("status", "in", "(cancelled,declined)").maybeSingle();
  if (dupe) return json({ ok: true, ref: dupe.ref, message: "You're already registered." }, 200);

  let status = ev.requires_approval ? "pending" : "approved";
  if (!ev.requires_approval && ev.capacity) {
    const { count } = await sb.from("registrations").select("id", { count: "exact", head: true }).eq("event_id", ev.id).in("status", ["approved", "checked_in"]);
    if ((count ?? 0) >= ev.capacity) status = "waitlist";
  }
  const ref = makeRef("TBR-D");
  const { data: lead } = await sb.from("leads").insert({ ref, kind: "delegate", title: `Delegate · ${d.organisation}`, name: d.fullName, email: d.email, phone: d.phone, source: `event:${ev.slug}`, payload: d, stage: "new" }).select("id").single();
  const { data: reg, error } = await sb.from("registrations").insert({
    event_id: ev.id, ref, kind: d.kind, status, full_name: d.fullName, email: d.email, phone: d.phone, org_name: d.organisation, designation: d.designation,
    dietary: d.dietary, accessibility: d.accessibility, interests: d.interests ? [d.interests] : [], consents: { privacy: true, filming: d.consentFilming, updates: d.consentUpdates }, lead_id: lead?.id ?? null,
  }).select("ticket_code").single();
  if (error || !reg) return json({ error: "server", message: "We couldn't save that. Please try again." }, 502);

  after(async () => {
    const mail = status === "approved" ? registrationApproved(d.fullName, ev, reg.ticket_code, ref) : acknowledgement("delegate", d.fullName, ref);
    await Promise.allSettled([
      sendMail(d.email, mail, { leadId: lead?.id }),
      teamInbox().length ? sendMail(teamInbox(), teamAlert(`registration · ${ev.title}`, ref, [["Name", d.fullName], ["Organisation", `${d.organisation} (${d.designation})`], ["As", d.kind], ["Status", status]], `${siteUrl}/admin/events/${ev.id}`)) : Promise.resolve(),
    ]);
  });
  return json({ ok: true, ref, approved: status === "approved" }, 201);
}
