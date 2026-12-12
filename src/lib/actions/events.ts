"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { registrationApproved, registrationDeclined, registrationWaitlist } from "@/lib/email/templates";
import { sendMail } from "@/lib/email/send";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
/** datetime-local inputs are IST wall-clock; store as an instant. */
const ist = (v: string | null) => (v ? new Date(`${v}:00+05:30`).toISOString() : null);
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);

export async function createEvent(f: FormData) {
  await assertStaff();
  const sb = await serverClient();
  const title = str(f, "title") ?? "Untitled event";
  const { data, error } = await sb.from("events").insert({
    title, slug: str(f, "slug") ?? slugify(title), kind: str(f, "kind") ?? "summit", starts_at: ist(str(f, "starts_at")), ends_at: ist(str(f, "ends_at")),
    venue: str(f, "venue"), city: str(f, "city"), capacity: str(f, "capacity") ? Number(str(f, "capacity")) : null,
  }).select("id").single();
  if (error) throw new Error(error.message.includes("duplicate") ? "That web address (slug) is taken." : error.message);
  redirect(`/admin/events/${data.id}`);
}

export async function updateEvent(id: string, f: FormData) {
  await assertStaff();
  const sb = await serverClient();
  const { error } = await sb.from("events").update({
    title: str(f, "title"), slug: str(f, "slug"), kind: str(f, "kind"), status: str(f, "status"), starts_at: ist(str(f, "starts_at")), ends_at: ist(str(f, "ends_at")),
    venue: str(f, "venue"), city: str(f, "city"), capacity: str(f, "capacity") ? Number(str(f, "capacity")) : null, summary: str(f, "summary"),
    description_md: str(f, "description_md"), is_public: f.get("is_public") === "on", requires_approval: f.get("requires_approval") === "on",
  }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/events/${id}`);
  revalidatePath("/events/[slug]", "page");
}

async function notifyRegistration(sb: Awaited<ReturnType<typeof serverClient>>, ids: string[], status: string, sentBy: string) {
  const { data } = await sb.from("registrations").select("id,full_name,email,ticket_code,ref,events(title,starts_at,venue,city,slug)").in("id", ids);
  await Promise.allSettled((data ?? []).map((r) => {
    const ev = r.events as unknown as { title: string; starts_at: string | null; venue: string | null; city: string | null; slug: string };
    const mail = status === "approved" ? registrationApproved(r.full_name, ev, r.ticket_code, r.ref) : status === "waitlist" ? registrationWaitlist(r.full_name, ev) : status === "declined" ? registrationDeclined(r.full_name, ev) : null;
    return mail ? sendMail(r.email, mail, { sentBy }) : Promise.resolve();
  }));
}

export async function setRegistrations(eventId: string, f: FormData) {
  const me = await assertStaff();
  const ids = f.getAll("ids").map(String).filter(Boolean);
  const status = str(f, "status");
  if (!ids.length || !status) return;
  const sb = await serverClient();
  await sb.from("registrations").update({ status, ...(status === "checked_in" ? { checked_in_at: new Date().toISOString() } : {}) }).in("id", ids);
  if (f.get("notify") === "on") await notifyRegistration(sb, ids, status, me.id);
  revalidatePath(`/admin/events/${eventId}`);
}

export async function addRegistrationByHand(eventId: string, f: FormData) {
  const me = await assertStaff();
  const sb = await serverClient();
  const { makeRef } = await import("@/lib/security");
  const { data } = await sb.from("registrations").insert({
    event_id: eventId, ref: makeRef("TBR-D"), kind: str(f, "kind") ?? "vip", status: "approved", full_name: str(f, "full_name") ?? "Guest", email: (str(f, "email") ?? "").toLowerCase(),
    phone: str(f, "phone"), org_name: str(f, "org_name"), designation: str(f, "designation"),
  }).select("id").single();
  if (data && f.get("notify") === "on") await notifyRegistration(sb, [data.id], "approved", me.id);
  revalidatePath(`/admin/events/${eventId}`);
}

/** Scanner and manual check-in. Accepts a raw ticket code or a scanned ticket URL. */
export async function checkIn(eventId: string, raw: string): Promise<{ ok: boolean; message: string; name?: string; org?: string; kind?: string }> {
  await assertStaff();
  const code = raw.trim().split("/").filter(Boolean).pop()?.replace(/[^a-f0-9]/gi, "") ?? "";
  if (code.length < 8) return { ok: false, message: "That isn't a ticket code." };
  const sb = await serverClient();
  const { data: r } = await sb.from("registrations").select("id,event_id,full_name,org_name,kind,status,checked_in_at").eq("ticket_code", code).maybeSingle();
  if (!r) return { ok: false, message: "No ticket with that code." };
  if (r.event_id !== eventId) return { ok: false, message: "This ticket is for a different event.", name: r.full_name };
  if (r.status === "checked_in") return { ok: false, message: `Already checked in at ${new Date(r.checked_in_at!).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}.`, name: r.full_name, org: r.org_name ?? undefined };
  if (r.status !== "approved") return { ok: false, message: `Not approved (status: ${r.status}).`, name: r.full_name };
  await sb.from("registrations").update({ status: "checked_in", checked_in_at: new Date().toISOString() }).eq("id", r.id);
  return { ok: true, message: "Welcome in.", name: r.full_name, org: r.org_name ?? undefined, kind: r.kind };
}

export async function addAgenda(eventId: string, f: FormData) {
  await assertStaff();
  const sb = await serverClient();
  await sb.from("agenda_items").insert({ event_id: eventId, starts_at: ist(str(f, "starts_at")), ends_at: ist(str(f, "ends_at")), title: str(f, "title"), room: str(f, "room"), speakers: str(f, "speakers"), kind: str(f, "kind") ?? "session" });
  revalidatePath(`/admin/events/${eventId}`);
}
export async function deleteAgenda(eventId: string, id: string) {
  await assertStaff();
  const sb = await serverClient();
  await sb.from("agenda_items").delete().eq("id", id);
  revalidatePath(`/admin/events/${eventId}`);
}

export async function addLedger(eventId: string, f: FormData) {
  await assertStaff();
  const sb = await serverClient();
  const { count } = await sb.from("ledger_items").select("id", { count: "exact", head: true }).eq("event_id", eventId);
  await sb.from("ledger_items").insert({ event_id: eventId, code: `PL-${String((count ?? 0) + 1).padStart(3, "0")}`, problem: str(f, "problem"), raised_by: str(f, "raised_by"), owner_org: str(f, "owner_org"), owner_name: str(f, "owner_name"), next_step: str(f, "next_step"), due_on: str(f, "due_on"), table_no: str(f, "table_no") ? Number(str(f, "table_no")) : null });
  revalidatePath(`/admin/events/${eventId}`);
}
export async function updateLedger(eventId: string, id: string, f: FormData) {
  await assertStaff();
  const sb = await serverClient();
  await sb.from("ledger_items").update({ status: str(f, "status"), is_public: f.get("is_public") === "on", owner_org: str(f, "owner_org"), next_step: str(f, "next_step"), due_on: str(f, "due_on") }).eq("id", id);
  revalidatePath(`/admin/events/${eventId}`);
}

// ---------------------------------------------------------------- sponsorships
export async function addTier(f: FormData) {
  await assertStaff();
  const sb = await serverClient();
  await sb.from("sponsor_tiers").insert({ event_id: str(f, "event_id"), name: str(f, "name"), price_inr: Number(str(f, "price_inr") ?? 0), units: Number(str(f, "units") ?? 1), summit_share: Number(str(f, "summit_share") ?? 1), benefits: str(f, "benefits") });
  revalidatePath("/admin/sponsorships");
}
export async function addSponsorship(f: FormData) {
  await assertStaff();
  const sb = await serverClient();
  const { data: tier } = await sb.from("sponsor_tiers").select("price_inr,summit_share").eq("id", str(f, "tier_id")!).single();
  await sb.from("sponsorships").insert({ tier_id: str(f, "tier_id"), org_id: str(f, "org_id"), lead_id: str(f, "lead_id"), status: str(f, "status") ?? "proposed", amount_inr: Number(str(f, "amount_inr") ?? 0) || Number(tier?.price_inr ?? 0) * Number(tier?.summit_share ?? 1), cleared_inr: Number(str(f, "cleared_inr") ?? 0), signed_on: str(f, "signed_on"), notes: str(f, "notes") });
  revalidatePath("/admin/sponsorships");
  revalidatePath("/admin");
}
export async function updateSponsorship(id: string, f: FormData) {
  await assertStaff();
  const sb = await serverClient();
  await sb.from("sponsorships").update({ status: str(f, "status"), amount_inr: Number(str(f, "amount_inr") ?? 0), cleared_inr: Number(str(f, "cleared_inr") ?? 0), signed_on: str(f, "signed_on") }).eq("id", id);
  revalidatePath("/admin/sponsorships");
  revalidatePath("/admin");
}
