/** WhatsApp "send details" messages for an event, sent by the team from their own phones (click-to-chat). */

export const WA_GROUPS = {
  candidate: { label: "Candidates", kinds: ["candidate"] },
  audience: { label: "Audience", kinds: ["audience"] },
  recruiter: { label: "Recruiters and guests", kinds: ["delegate", "sponsor_guest", "vip", "speaker", "media"] },
} as const;
export type WaGroup = keyof typeof WA_GROUPS;
export const isWaGroup = (g: unknown): g is WaGroup => typeof g === "string" && g in WA_GROUPS;

/** Starting wording. Only facts the system holds; the team adds anything else (reporting time, what to bring) before sending. */
export const WA_DEFAULTS: Record<WaGroup, string> = {
  candidate: "Hi {first}, this is The Believing Room Team. You're confirmed as a candidate for {event}.\n\nDate: {date}\nTime: {time}\nVenue: {venue}\nYour entry pass: {ticket}\n\nShow the pass at the door. Reply here if you have any questions.",
  audience: "Hi {first}, this is The Believing Room Team. Your seat for {event} is confirmed.\n\nDate: {date}\nTime: {time}\nVenue: {venue}\nYour entry pass: {ticket}\n\nShow the pass at the door. See you there!",
  recruiter: "Hello {first}, this is The Believing Room Team. Thank you for joining {event} as our guest.\n\nDate: {date}\nTime: {time}\nVenue: {venue}\nYour entry pass: {ticket}\n\nPlease reply here if you need anything before the day.",
};

export const WA_FIELDS = ["{first}", "{name}", "{org}", "{event}", "{date}", "{time}", "{venue}", "{ticket}", "{ref}"] as const;

export type WaEvent = { title: string; starts_at: string | null; venue: string | null; city: string | null };
export type WaPerson = { full_name: string; org_name: string | null; ref: string; ticket_code: string };

export function fillWa(text: string, e: WaEvent, p: WaPerson, origin: string): string {
  const d = e.starts_at ? new Date(e.starts_at) : null;
  const v: Record<string, string> = {
    first: p.full_name.trim().split(/\s+/)[0] ?? "",
    name: p.full_name.trim(),
    org: p.org_name ?? "",
    event: e.title,
    date: d ? d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "long", year: "numeric" }) : "to be announced",
    time: d ? d.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }) : "to be announced",
    venue: [e.venue, e.city].filter(Boolean).join(", ") || "to be announced",
    ticket: `${origin}/ticket/${p.ticket_code}`,
    ref: p.ref,
  };
  return text.replace(/\{(first|name|org|event|date|time|venue|ticket|ref)\}/g, (_, k: string) => v[k] ?? "");
}
