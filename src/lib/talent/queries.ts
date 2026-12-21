import "server-only";
import { like, one, q } from "@/lib/db/sql";

/**
 * What a recruiter may see. Contact details (email, phone, LinkedIn) and the résumé file never leave TBR:
 * recruiters ask through TBR and the team makes the introduction.
 */
export type TalentCard = {
  ref: string; full_name: string; headline: string | null; college: string | null; course: string | null; grad_year: number | null;
  industry: string | null; skills: string | null; status: string; attendance: string | null; pitch_video_url: string | null;
  season: string; show: string | null; has_resume: boolean; shortlisted: boolean;
};
export type TalentProfile = TalentCard & {
  id: string; pitch_summary: string | null; experience: string | null; feedback: string | null; portfolio: string | null; github: string | null;
  show_date: string | null;
};

const CARD = `a.ref, a.full_name, a.headline, a.college, a.course, a.grad_year, a.industry, a.skills, a.status, a.attendance, a.pitch_video_url, a.season,
  e.title as show, coalesce(nullif(a.links->>'resume', ''), null) is not null as has_resume`;

export type PoolFilter = { q?: string; industry?: string; college?: string; pitched?: string; selected?: string; video?: string; saved?: string };

export async function talentPool(userId: string, f: PoolFilter) {
  return q<TalentCard>(
    `select ${CARD}, exists (select 1 from talent_shortlist s where s.user_id = $1 and s.application_id = a.id) as shortlisted
     from applications a left join events e on e.id = a.event_id
     where a.pool_visible and a.status <> 'withdrawn'
       and ($2::text is null or a.full_name ilike $2 or a.skills ilike $2 or a.headline ilike $2 or a.pitch_summary ilike $2 or a.course ilike $2)
       and ($3::text is null or a.industry = $3)
       and ($4::uuid is null or a.org_id = $4)
       and ($5::boolean is null or a.attendance in ('attended', 'walk_in'))
       and ($6::boolean is null or a.status = 'selected')
       and ($7::boolean is null or a.pitch_video_url is not null)
       and ($8::boolean is null or exists (select 1 from talent_shortlist s where s.user_id = $1 and s.application_id = a.id))
     order by (a.status = 'selected') desc, (a.attendance in ('attended', 'walk_in')) desc, (a.pitch_video_url is not null) desc, a.created_at desc
     limit 500`,
    [userId, f.q ? like(f.q) : null, f.industry || null, f.college && /^[0-9a-f-]{36}$/.test(f.college) ? f.college : null,
      f.pitched === "1" ? true : null, f.selected === "1" ? true : null, f.video === "1" ? true : null, f.saved === "1" ? true : null]);
}

export async function talentProfile(ref: string, userId: string) {
  return one<TalentProfile>(
    `select a.id, ${CARD}, a.pitch_summary, a.experience, a.feedback, nullif(a.links->>'portfolio', '') as portfolio, nullif(a.links->>'github', '') as github,
       e.starts_at as show_date, exists (select 1 from talent_shortlist s where s.user_id = $2 and s.application_id = a.id) as shortlisted
     from applications a left join events e on e.id = a.event_id
     where a.ref = $1 and a.pool_visible and a.status <> 'withdrawn'`, [ref, userId]);
}

export const poolColleges = () =>
  q<{ id: string; name: string; n: number }>(
    `select o.id, o.name, count(a.id)::int n from organisations o join applications a on a.org_id = o.id
     where o.kind = 'college' and a.pool_visible group by o.id order by n desc, o.name`);

/** YouTube links become an embeddable, privacy-enhanced player; anything else is shown as a link. */
export function videoEmbed(url: string | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0` : null;
}

export const REQUEST_KINDS = {
  intro: { label: "Request an introduction", short: "Introduction", note: "We ask the candidate, then connect you both by email." },
  interview: { label: "Invite to interview", short: "Interview", note: "Tell us the role and the format. We arrange it with the candidate." },
  offer: { label: "Make an offer through TBR", short: "Offer", note: "Share the role, stipend and start date. We pass it on and confirm." },
  more_info: { label: "Ask for the résumé or a question", short: "Question", note: "We send a résumé with contact details removed, or put your question to them." },
} as const;
export type RequestKind = keyof typeof REQUEST_KINDS;

export const REQUEST_STATUS: Record<string, string> = {
  new: "Received by TBR", asked_candidate: "We have asked the candidate", candidate_yes: "Candidate is interested",
  candidate_no: "Candidate declined", connected: "Introduced", closed: "Closed",
};
