export const STAGES = ["new", "contacted", "conversation", "proposal", "verbal", "signed", "cleared", "won", "lost", "nurture"] as const;
export type Stage = (typeof STAGES)[number];
export const OPEN_STAGES: Stage[] = ["new", "contacted", "conversation", "proposal", "verbal", "signed", "cleared"];
export const STAGE_LABEL: Record<Stage, string> = {
  new: "New", contacted: "Contacted", conversation: "In conversation", proposal: "Proposal sent", verbal: "Verbal yes",
  signed: "Signed", cleared: "Advance cleared", won: "Won", lost: "Lost", nurture: "Nurture",
};
/** Probability used for the weighted pipeline. Same ladder as the financial model's sponsorship conversion. */
export const STAGE_WEIGHT: Record<Stage, number> = { new: 0.05, contacted: 0.1, conversation: 0.2, proposal: 0.35, verbal: 0.6, signed: 0.9, cleared: 1, won: 1, lost: 0, nurture: 0.02 };
export const LEAD_KINDS = ["sponsor", "company", "college", "partner", "delegate", "media", "expert", "audience", "contact", "waitlist", "candidate"] as const;
export const ORG_KINDS = ["college", "company", "sponsor", "media", "government", "association", "expert", "other"] as const;
export const APP_STATUSES = ["received", "screening", "shortlisted", "selected", "not_selected", "withdrawn"] as const;
export const REG_STATUSES = ["pending", "approved", "waitlist", "declined", "checked_in", "cancelled"] as const;
export const REG_KINDS = ["delegate", "audience", "candidate", "speaker", "media", "sponsor_guest", "vip", "crew"] as const;

/** Gate 2 of the Alignment Room 2027 plan. Override any value in Site settings → key "gate2". */
export const GATE2 = { date: "2027-01-29", signedTarget: 3390000, signedWithLevers: 2760000, clearedTarget: 1100000 };
