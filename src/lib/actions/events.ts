"use server";

import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/auth";
import { insert, one, q, update } from "@/lib/db/sql";
import { makeRef } from "@/lib/security";
import { registrationApproved, registrationDeclined, registrationWaitlist, type EventLite } from "@/lib/email/templates";
import { sendMail } from "@/lib/email/send";
import { isWaGroup, WA_DEFAULTS } from "@/lib/event-wa";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
/** datetime-local inputs are IST wall-clock; store as an instant. */
const ist = (v: string | null) => (v ? new Date(`${v}:00+05:30`).toISOString() : null);
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
const REG = ["pending", "approved", "waitlist", "declined", "checked_in", "cancelled"];

export async function createEvent(f: FormData) {
  await assertStaff();
  const title = str(f, "title") ?? "Untitled event";
  let id: string;
  try {
    id = (await insert<{ id: string }>("events", {
      title, slug: slugify(str(f, "slug") ?? title), kind: str(f, "kind") ?? "summit", starts_at: ist(str(f, "starts_at")), ends_at: ist(str(f, "ends_at")),
      venue: str(f, "venue"), city: str(f, "city"), capacity: str(f, "capacity") ? Number(str(f, "capacity")) : null,
    }, "id")).id;
  } catch (e) {
    throw new Error(/duplicate|unique/i.test((e as Error).message) ? "That web address (slug) is taken." : (e as Error).message);
  }
  redirect(`/admin/events/${id}`);
}

export async function updateEvent(id: string, f: FormData) {
  await assertStaff();
  await update("events", id, {
    title: str(f, "title") ?? undefined, slug: str(f, "slug") ? slugify(str(f, "slug")!) : undefined, kind: str(f, "kind") ?? undefined, status: str(f, "status") ?? undefined,
    starts_at: ist(str(f, "starts_at")), ends_at: ist(str(f, "ends_at")), venue: str(f, "venue"), city: str(f, "city"),
    capacity: str(f, "capacity") ? Number(str(f, "capacity")) : null, summary: str(f, "summary"), description_md: str(f, "description_md"),
    is_public: f.get("is_public") === "on", requires_approval: f.get("requires_approval") === "on",
  });
  revalidatePath(`/admin/events/${id}`);
  revalidatePath("/events/[slug]", "page");
  revalidatePath("/sitemap.xml");
}

async function notifyRegistrations(ids: string[], status: string, sentBy: string) {
  const rows = await q<{ full_name: string; email: string; ticket_code: string; ref: string; title: string; starts_at: string | null; venue: string | null; city: string | null; slug: string }>(
    "select r.full_name, r.email, r.ticket_code, r.ref, e.title, e.starts_at, e.venue, e.city, e.slug from registrations r join events e on e.id = r.event_id where r.id = any($1::uuid[])", [ids]);
  await Promise.allSettled(rows.map((r) => {
    const ev: EventLite = { title: r.title, starts_at: r.starts_at, venue: r.venue, city: r.city, slug: r.slug };
    const mail = status === "approved" ? registrationApproved(r.full_name, ev, r.ticket_code, r.ref) : status === "waitlist" ? registrationWaitlist(r.full_name, ev) : status === "declined" ? registrationDeclined(r.full_name, ev) : null;
    return mail ? sendMail(r.email, mail, { sentBy }) : Promise.resolve();
  }));
}

export async function setRegistrations(eventId: string, f: FormData) {
  const me = await assertStaff();
  const ids = f.getAll("ids").map(String).filter((x) => /^[0-9a-f-]{36}$/.test(x));
  const status = str(f, "status");
  if (!ids.length || !status || !REG.includes(status)) return;
  await q(`update registrations set status = $1, checked_in_at = case when $1 = 'checked_in' then coalesce(checked_in_at, now()) else checked_in_at end
           where id = any($2::uuid[]) and event_id = $3`, [status, ids, eventId]);
  if (f.get("notify") === "on") await notifyRegistrations(ids, status, me.id);
  await audit(me.id, "registration.status", "event", eventId, `${ids.length} registration${ids.length === 1 ? "" : "s"} → ${status}`);
  revalidatePath(`/admin/events/${eventId}`);
}

export async function addRegistrationByHand(eventId: string, f: FormData) {
  const me = await assertStaff();
  const email = (str(f, "email") ?? "").toLowerCase();
  if (!email) throw new Error("An email is required.");
  const r = await insert<{ id: string }>("registrations", {
    event_id: eventId, ref: makeRef("TBR-D"), kind: str(f, "kind") ?? "vip", status: "approved", full_name: str(f, "full_name") ?? "Guest", email,
    phone: str(f, "phone"), org_name: str(f, "org_name"), designation: str(f, "designation"),
  }, "id");
  if (f.get("notify") === "on") await notifyRegistrations([r.id], "approved", me.id);
  revalidatePath(`/admin/events/${eventId}`);
}

/** Scanner and manual check-in. Accepts a raw ticket code or a scanned ticket URL. */
export async function checkIn(eventId: string, raw: string): Promise<{ ok: boolean; message: string; name?: string; org?: string; kind?: string }> {
  await assertStaff();
  const code = raw.trim().split("/").filter(Boolean).pop()?.replace(/[^a-f0-9]/gi, "").toLowerCase() ?? "";
  if (code.length < 16) return { ok: false, message: "That isn't a ticket code." };
  const r = await one<{ id: string; event_id: string; full_name: string; org_name: string | null; kind: string; status: string; checked_in_at: string | null }>(
    "select id, event_id, full_name, org_name, kind, status, checked_in_at from registrations where ticket_code = $1", [code]);
  if (!r) return { ok: false, message: "No ticket with that code." };
  if (r.event_id !== eventId) return { ok: false, message: "This ticket is for a different event.", name: r.full_name };
  if (r.status === "checked_in") return { ok: false, message: `Already checked in at ${new Date(r.checked_in_at!).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })}.`, name: r.full_name, org: r.org_name ?? undefined };
  if (r.status !== "approved") {
    const why: Record<string, string> = { pending: "is still waiting for approval. Approve them on the event page first", waitlist: "is on the waitlist", declined: "was declined", cancelled: "was cancelled" };
    return { ok: false, message: `Don't let them in yet: this registration ${why[r.status] ?? `is ${r.status.replace("_", " ")}`}.`, name: r.full_name };
  }
  // The status guard makes a double scan from two phones check in only once.
  const done = await one("update registrations set status = 'checked_in', checked_in_at = now() where id = $1 and status = 'approved' returning 1", [r.id]);
  if (!done) return { ok: false, message: "Already checked in.", name: r.full_name };
  return { ok: true, message: "Welcome in.", name: r.full_name, org: r.org_name ?? undefined, kind: r.kind };
}

export async function addAgenda(eventId: string, f: FormData) {
  await assertStaff();
  await insert("agenda_items", { event_id: eventId, starts_at: ist(str(f, "starts_at")), ends_at: ist(str(f, "ends_at")), title: str(f, "title"), room: str(f, "room"), speakers: str(f, "speakers"), kind: str(f, "kind") ?? "session" }, "id");
  revalidatePath(`/admin/events/${eventId}`);
}
export async function deleteAgenda(eventId: string, id: string) {
  await assertStaff();
  await q("delete from agenda_items where id = $1 and event_id = $2", [id, eventId]);
  revalidatePath(`/admin/events/${eventId}`);
}

export async function addLedger(eventId: string, f: FormData) {
  await assertStaff();
  const n = await one<{ n: number }>("select count(*)::int as n from ledger_items where event_id = $1", [eventId]);
  await insert("ledger_items", { event_id: eventId, code: `PL-${String((n?.n ?? 0) + 1).padStart(3, "0")}`, problem: str(f, "problem"), raised_by: str(f, "raised_by"), owner_org: str(f, "owner_org"), owner_name: str(f, "owner_name"), next_step: str(f, "next_step"), due_on: str(f, "due_on"), table_no: str(f, "table_no") ? Number(str(f, "table_no")) : null }, "id");
  revalidatePath(`/admin/events/${eventId}`);
}
export async function updateLedger(eventId: string, id: string, f: FormData) {
  await assertStaff();
  await update("ledger_items", id, { status: str(f, "status") ?? undefined, is_public: f.get("is_public") === "on", owner_org: str(f, "owner_org"), next_step: str(f, "next_step"), due_on: str(f, "due_on") });
  revalidatePath(`/admin/events/${eventId}`);
}

// ---------------------------------------------------------------- sponsorships
export async function addTier(f: FormData) {
  await assertStaff();
  await insert("sponsor_tiers", { event_id: str(f, "event_id"), name: str(f, "name"), price_inr: Number(str(f, "price_inr") ?? 0), units: Number(str(f, "units") ?? 1), summit_share: Number(str(f, "summit_share") ?? 1), benefits: str(f, "benefits") }, "id");
  revalidatePath("/admin/sponsorships");
}
export async function addSponsorship(f: FormData) {
  await assertStaff();
  const tier = await one<{ price_inr: string; summit_share: string }>("select price_inr, summit_share from sponsor_tiers where id = $1", [str(f, "tier_id")]);
  if (!tier) throw new Error("Choose a tier.");
  await insert("sponsorships", {
    tier_id: str(f, "tier_id"), org_id: str(f, "org_id"), lead_id: str(f, "lead_id"), status: str(f, "status") ?? "proposed",
    amount_inr: Number(str(f, "amount_inr") ?? 0) || Number(tier.price_inr) * Number(tier.summit_share), cleared_inr: Number(str(f, "cleared_inr") ?? 0), signed_on: str(f, "signed_on"), notes: str(f, "notes"),
  }, "id");
  revalidatePath("/admin/sponsorships");
  revalidatePath("/admin");
}
export async function updateSponsorship(id: string, f: FormData) {
  await assertStaff();
  await update("sponsorships", id, { status: str(f, "status") ?? undefined, amount_inr: Number(str(f, "amount_inr") ?? 0), cleared_inr: Number(str(f, "cleared_inr") ?? 0), signed_on: str(f, "signed_on") });
  revalidatePath("/admin/sponsorships");
  revalidatePath("/admin");
}

/** One tap from the event page: show it on the website and take registrations, or take it down again. */
export async function setEventLive(id: string, live: boolean) {
  const me = await assertStaff();
  const e = await one<{ slug: string; title: string }>(
    live ? "update events set status = 'open', is_public = true where id = $1 returning slug, title" : "update events set status = 'closed' where id = $1 returning slug, title", [id]);
  if (!e) return;
  await audit(me.id, live ? "event.open" : "event.close", "event", id, `${e.title}: registration ${live ? "opened and shown on the website" : "closed"}`);
  revalidatePath(`/admin/events/${id}`); revalidatePath("/admin/events"); revalidatePath(`/events/${e.slug}`); revalidatePath("/events"); revalidatePath("/");
}

// ---------------------------------------------------------------- WhatsApp details (sent from the team's own phones)

export async function saveWaText(eventId: string, group: string, f: FormData) {
  await assertStaff();
  if (!isWaGroup(group)) throw new Error("Unknown group.");
  const reset = f.get("restore") === "1";
  const text = (str(f, "text") ?? "").slice(0, 1500);
  await q("update events set wa_texts = case when $3 then wa_texts - $2 else wa_texts || jsonb_build_object($2::text, $4::text) end where id = $1",
    [eventId, group, reset || !text || text === WA_DEFAULTS[group], text]);
  revalidatePath(`/admin/events/${eventId}`);
}

/** Logged when a team member taps "Open in WhatsApp", so everyone sees who already has their details. */
export async function markEventWa(eventId: string, group: string, registrationId: string, phone: string, body: string) {
  const me = await assertStaff();
  if (!isWaGroup(group)) return { ok: false };
  const r = await one<{ lead_id: string | null }>("select lead_id from registrations where id = $1 and event_id = $2", [registrationId, eventId]);
  if (!r) return { ok: false };
  await q("insert into wa_messages (direction, phone, lead_id, registration_id, template, body, status, sent_by) values ('out', $1, $2, $3, $4, $5, 'manual', $6)",
    [phone, r.lead_id, registrationId, `event:${group}`, body.slice(0, 2000), me.id]);
  if (r.lead_id) await q("insert into activities (lead_id, kind, body, actor_id) values ($1, 'note', $2, $3)", [r.lead_id, "Event details sent on WhatsApp from a team phone.", me.id]);
  return { ok: true };
}
