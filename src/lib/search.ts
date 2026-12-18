import "server-only";
import { like, q } from "@/lib/db/sql";
import type { Profile } from "@/lib/auth";

export type Hit = { kind: string; id: string; title: string; sub: string | null; href: string };

/** One search box for the whole console. Money only for founders; editors see content only. */
export async function searchAll(term: string, me: Profile): Promise<Hit[]> {
  const t = term.trim();
  if (t.length < 2) return [];
  const p = like(t);
  const digits = t.replace(/\D/g, "");
  const phone = digits.length >= 4 && digits.length * 2 >= t.replace(/\s/g, "").length ? `%${digits.slice(-10)}%` : null;
  const team = me.role === "founder" || me.role === "team";
  const founder = me.role === "founder";
  const parts: Promise<Hit[]>[] = [
    q<Hit>(`select 'Post' kind, id, title, status || ' · ' || array_to_string(platforms, ', ') sub, '/admin/social/' || id href
            from social_posts where title ilike $1 or caption ilike $1 or campaign_tag ilike $1 or published_urls::text ilike $1 order by coalesce(scheduled_at, created_at) desc limit 8`, [p]),
    q<Hit>(`select 'Task' kind, id, title, status || coalesce(' · due ' || to_char(due_on, 'DD Mon'), '') sub, '/admin/tasks?who=all' href
            from tasks where title ilike $1 or coalesce(notes, '') ilike $1 order by created_at desc limit 6`, [p]).catch(() => []),
  ];
  if (team) parts.push(
    q<Hit>(`select 'Lead' kind, id, title, concat_ws(' · ', name, email, stage) sub, '/admin/leads/' || id href from leads
            where title ilike $1 or name ilike $1 or email ilike $1 or ref ilike $1 or ($2::text is not null and regexp_replace(coalesce(phone, ''), '\\D', '', 'g') like $2)
            order by updated_at desc limit 10`, [p, phone]),
    q<Hit>(`select 'Organisation' kind, id, name title, concat_ws(' · ', kind, city) sub, '/admin/organisations/' || id href from organisations where name ilike $1 or website ilike $1 order by name limit 6`, [p]),
    q<Hit>(`select 'Contact' kind, c.id, c.full_name title, concat_ws(' · ', c.designation, o.name) sub, '/admin/organisations/' || c.org_id href
            from contacts c join organisations o on o.id = c.org_id where c.full_name ilike $1 or c.email ilike $1 limit 6`, [p]),
    q<Hit>(`select 'Candidate' kind, id, full_name title, concat_ws(' · ', status, college) sub, '/admin/applications/' || id href from applications
            where full_name ilike $1 or email ilike $1 or ref ilike $1 or ($2::text is not null and regexp_replace(coalesce(phone, ''), '\\D', '', 'g') like $2) order by created_at desc limit 8`, [p, phone]),
    q<Hit>(`select 'Registration' kind, r.id, r.full_name title, concat_ws(' · ', e.title, r.status, r.ticket_code) sub, '/admin/events/' || r.event_id || '?q=' || r.ref href
            from registrations r join events e on e.id = r.event_id where r.full_name ilike $1 or r.email ilike $1 or r.ref ilike $1 or r.ticket_code ilike $1 order by r.created_at desc limit 8`, [p]),
    q<Hit>(`select 'Event' kind, id, title, concat_ws(' · ', to_char(starts_at at time zone 'Asia/Kolkata', 'DD Mon YYYY'), venue) sub, '/admin/events/' || id href from events where title ilike $1 or venue ilike $1 limit 5`, [p]),
    q<Hit>(`select 'Campaign' kind, id, name title, channel || ' · ' || status sub, '/admin/campaigns/' || id href from campaigns where name ilike $1 or coalesce(subject, '') ilike $1 order by created_at desc limit 5`, [p]),
  );
  if (founder) parts.push(
    q<Hit>(`select 'Invoice' kind, id, number title, concat_ws(' · ', bill_to->>'name', status) sub, '/admin/finance/invoices/' || id href from invoices
            where number ilike $1 or coalesce(bill_to->>'name', '') ilike $1 or coalesce(description, '') ilike $1 order by issued_on desc limit 6`, [p]),
    q<Hit>(`select 'Transaction' kind, id, coalesce(description, category) title, concat_ws(' · ', kind, to_char(occurred_on, 'DD Mon YYYY'), '₹' || amount_inr) sub, '/admin/finance/transactions?q=' || $2 href
            from transactions where description ilike $1 or counterparty ilike $1 or reference ilike $1 order by occurred_on desc limit 6`, [p, encodeURIComponent(t)]),
  );
  return (await Promise.all(parts)).flat();
}
