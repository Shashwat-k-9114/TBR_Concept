/**
 * Single source of truth for brand, pricing, season details and external links.
 * Anything `null` is UNCONFIRMED: the UI must show a truthful "to be announced"
 * state for it, never an invented value.
 */

export const brand = {
  name: "The Believing Room",
  shortName: "The Believing Room",
  tagline: "Where Opportunity Meets Belief.",
  description:
    "A live recruitment show where students pitch their abilities to industry professionals, and hiring companies meet early-career talent in person. Filmed for YouTube.",
  locale: "en-IN",
  /**
   * The public origin for links that leave the site (emails, canonicals, sitemaps). NEXT_PUBLIC_SITE_URL wins when set;
   * otherwise it is this project's production domain on Vercel, so links always reach the deployment that sent them.
   * (www.thebelievingroom.com currently serves a different project, so it must not be assumed.)
   */
  url: (process.env.NEXT_PUBLIC_SITE_URL
    ?? ((process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL) ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://www.thebelievingroom.com")).replace(/\/$/, ""),
  contactEmail: "connect@thebelievingroom.com",
  /** Owner-supplied channels. Edit here only. */
  social: {
    youtube: "https://youtube.com/@thebelievingroom",
    instagram: "https://www.instagram.com/the.believing.room/",
    linkedin: "https://www.linkedin.com/company/the-believing-room/",
    x: "https://x.com/thbelievingroom",
    reddit: "https://www.reddit.com/user/thebelievingroom/",
    facebook: "https://www.facebook.com/people/The-Believing-Room/61595893110286/",
  },
  podcast: {
    /** The podcast identity has not been supplied; this is a working title. */
    name: "The Believing Room Podcast",
    youtubePlaylistUrl: process.env.NEXT_PUBLIC_PODCAST_PLAYLIST_URL ?? null,
    spotifyUrl: null as string | null,
    applePodcastsUrl: null as string | null,
  },
};

export const socialLinks = [
  { key: "youtube", label: "YouTube", handle: "@thebelievingroom", href: brand.social.youtube },
  { key: "instagram", label: "Instagram", handle: "@the.believing.room", href: brand.social.instagram },
  { key: "linkedin", label: "LinkedIn", handle: "The Believing Room", href: brand.social.linkedin },
  { key: "x", label: "X", handle: "@thbelievingroom", href: brand.social.x },
  { key: "reddit", label: "Reddit", handle: "u/thebelievingroom", href: brand.social.reddit },
  { key: "facebook", label: "Facebook", handle: "The Believing Room", href: brand.social.facebook },
] as const;

/**
 * Season 01 was free. From Season 02, candidates (to apply and to pitch), audiences and companies pay.
 * Prices are not final: while `amount` is null every price on the site reads "To be announced".
 * Set whole rupees here when they are decided. Never hardcode a price anywhere else.
 */
export const PRICE_NOTE =
  "Season 01 was free. Season 02 is a paid format for candidates and audiences. Prices are being finalised and will be published on this site before any payment is taken. Nothing is charged on this site today.";
export const PRICE_SHORT = "Season 02 pricing to be announced";

export const pricing = {
  currency: "INR",
  candidate: { label: "Candidate ticket", amount: null as number | null, listPrice: 1000 },
  audience: { label: "Audience ticket", amount: null as number | null, listPrice: 300 },
  foodIncluded: true,
  /** Percentages applied on top of the base amount. */
  gstPercent: 0,
  platformFeePercent: 0,
  /**
   * Quick-pick buttons stop at `quickPickMax`; "More" opens a custom field with no limit shown to the visitor.
   * `maxPerOrder` is only a technical ceiling so the server rejects absurd values (typos, abuse).
   */
  audienceTickets: { quickPickMax: 5, maxPerOrder: 1000 },
  /**
   * Owner decision (Dec 2026): from Season 02 candidates pay to apply and to pitch.
   * No payment is collected on the site yet; this records where the fee will be taken.
   */
  candidatePaymentStage: "at_application" as "after_shortlist" | "at_application",
};

/**
 * Registration windows, enforced by the submit route and shown on the register pages.
 * `candidateClosesAt` is an ISO instant after which candidate applications are refused; set it to null for
 * no deadline. The on/off switch for each form is `submissionsOpen` below.
 */
export const registration = {
  candidateClosesAt: "2026-10-31T18:55:35Z" as string | null,
};

export function candidateRegistrationOpen(now = Date.now()): boolean {
  return submissionsOpen.candidate && (registration.candidateClosesAt === null || now < Date.parse(registration.candidateClosesAt));
}

export type PassKind = "candidate" | "audience";

/**
 * Submission freeze. While a flag is `false`, the form's page shows a "closed" notice and
 * /api/submit/<form> refuses new rows. Flip back to `true` to reopen; nothing else changes.
 */
export const submissionsOpen: Record<PassKind, boolean> = { candidate: true, audience: false };

export const SUBMISSIONS_CLOSED_MESSAGE = "Registrations are closed for now. Please check back soon or email us.";

export function formatINR(amount: number | null): string {
  if (amount === null) return "To be announced";
  if (amount === 0) return "Free";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
}

export function priceBreakdown(kind: PassKind, quantity = 1) {
  // While a price is still to be announced nothing can be charged, so the breakdown is zero.
  const unit = pricing[kind].amount ?? 0;
  const subtotal = unit * quantity;
  const fee = Math.round((subtotal * pricing.platformFeePercent) / 100);
  const gst = Math.round(((subtotal + fee) * pricing.gstPercent) / 100);
  return { unit, quantity, subtotal, fee, gst, total: subtotal + fee + gst };
}

/**
 * Season 01 as described by the reference page. These are PLANNED numbers,
 * not bookings or confirmed participation. Real inventory comes from the
 * events table once ticketing is live.
 */
export const season = {
  label: "Season 01",
  planned: {
    candidatePlaces: 40,
    audiencePlaces: 20,
    candidatesPerEpisode: 10,
    /** Target set by the organiser; companies are named only once verified. */
    hiringCompanies: 16,
  },
  /** Not announced. Do not invent. */
  date: null as string | null,
  venue: null as string | null,
  /**
   * PROPOSED run of show for one candidate slot. Shown publicly only as "proposed"; keep configurable
   * until the final run of show is confirmed.
   */
  slot: { pitchMinutes: 3, panelMinutes: 5, transitionMinutes: 2 },
  /** Four industry blocks of roughly ten candidates is the broader plan; a smaller pilot is also under consideration. */
  industryBlocks: 4,
};

export type EventStatus =
  | "draft"
  | "announced"
  | "registration_open"
  | "registration_closed"
  | "upcoming"
  | "live"
  | "completed"
  | "cancelled";

export const PUBLIC_EVENT_STATUSES: EventStatus[] = ["announced", "registration_open", "registration_closed", "upcoming", "live", "completed", "cancelled"];

/**
 * Inclusions are taken from the reference page's terms ("lunch and goodies for
 * all attendees"). FLAGGED: operational confirmation required before publishing
 * anything beyond food.
 */
export const inclusions = {
  both: ["Food and goodies included"],
  candidate: ["Panel review and guidance for every candidate"],
  /** Goodies are now confirmed by the owner and included in `both`. */
  unconfirmed: [] as string[],
};

