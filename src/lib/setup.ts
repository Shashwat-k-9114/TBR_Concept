import "server-only";
import { one } from "@/lib/db/sql";
import { emailConfigured } from "@/lib/email/send";
import { registrationState } from "@/lib/db/public";
import { whatsappConfigured } from "@/lib/whatsapp";

export type SetupItem = { id: string; done: boolean; title: string; why: string; href: string; cta: string; optional?: boolean };
export type Health = { tone: "bad" | "gold"; text: string; href: string; cta: string };

/** What a new founder or team member still has to do before the company runs smoothly, worked out from live data. */
export async function setupChecklist(founder: boolean): Promise<{ items: SetupItem[]; health: Health[] }> {
  const [c, reg, lastMail] = await Promise.all([
    one<Record<string, number | boolean>>(`select
      (select count(*)::int from users where role in ('team', 'editor')) staff,
      (select count(*)::int from events where starts_at > now() and status = 'open' and is_public) open_events,
      (select count(*)::int from events where starts_at > now()) future_events,
      (select count(*)::int from sponsor_tiers) tiers,
      (select count(*)::int from leads) leads,
      (select count(*)::int from social_posts where scheduled_at > now() or status = 'published') posts,
      (select coalesce((value->>'gstin') <> '' and (value->>'bank') <> '', false) from site_settings where key = 'finance') finance_ok,
      (select count(*)::int from gallery_items where published) photos`),
    registrationState(),
    one<{ status: string; error: string | null; created_at: string }>("select status, error, created_at from email_log where status <> 'skipped' order by created_at desc limit 1"),
  ]);
  const n = (k: string) => Number(c?.[k] ?? 0);
  const items: SetupItem[] = [
    { id: "email", done: emailConfigured() && lastMail?.status !== "failed", title: "Connect email", why: "Sign-in codes, tickets, invoices and campaigns all go by email.", href: "/admin/help#email", cta: "How to connect" },
    ...(founder ? [{ id: "finance", done: Boolean(c?.finance_ok), title: "Add company details for invoices", why: "GSTIN, PAN and bank details print on every invoice.", href: "/admin/finance/settings", cta: "Add details" }] : []),
    { id: "team", done: n("staff") > 0, title: "Give your team access", why: "Each person signs in with their own email. Interns only see content and social.", href: "/admin/team", cta: "Add people" },
    { id: "event", done: n("open_events") > 0, title: n("future_events") ? "Open registration for your next event" : "Create your next event", why: "Delegates and guests register on the website once it is open.", href: "/admin/events", cta: n("future_events") ? "Open it" : "Create event" },
    { id: "apply", done: reg.candidateOpen, title: "Open candidate applications", why: "Students apply on the website only while this is switched on.", href: "/admin/content/settings", cta: "Switch on" },
    { id: "tiers", done: n("tiers") > 0, title: "Set up the sponsor rate card", why: "Tiers and prices feed deals, invoices and the Gate 2 tracker.", href: "/admin/sponsorships", cta: "Add tiers" },
    { id: "leads", done: n("leads") > 0, title: "Add your first lead", why: "Every sponsor, recruiter and college you talk to lives here.", href: "/admin/leads/new", cta: "Add lead" },
    { id: "social", done: n("posts") > 0, title: "Plan your first post", why: "The calendar shows the whole team what goes out when.", href: "/admin/social/new", cta: "Plan a post" },
    { id: "photos", done: n("photos") > 0, title: "Put photos in the gallery", why: "Photos from the last show make the website feel real.", href: "/admin/content/gallery", cta: "Upload" },
    { id: "whatsapp", done: whatsappConfigured(), title: "Connect WhatsApp Business (optional)", why: "Until then WhatsApp works by tapping to send from your phone.", href: "/admin/help#whatsapp", cta: "How to connect", optional: true },
  ];
  const health: Health[] = [];
  if (!emailConfigured()) health.push({ tone: "bad", text: "Email isn't connected, so nobody can receive sign-in codes, tickets or invoices.", href: "/admin/help#email", cta: "Fix this" });
  else if (lastMail?.status === "failed") health.push({ tone: "bad", text: `The last email failed${lastMail.error ? `: ${lastMail.error.slice(0, 140)}` : "."}`, href: "/admin/help#email", cta: "What to do" });
  return { items, health };
}
