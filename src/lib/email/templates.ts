import { renderEmail, siteUrl, type Block } from "./layout";

export type Mail = { subject: string; html: string; text: string; template: string };

const fmtWhen = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso)) + " IST" : "To be announced";

/** Every inbound form gets a calm, specific acknowledgement. */
export function acknowledgement(kind: string, name: string, ref: string): Mail {
  const first = name.split(" ")[0] || "there";
  const copy: Record<string, { title: string; lines: string[]; next: string[] }> = {
    candidate: {
      title: "Your application is in.",
      lines: [`Hi ${first}, thank you for applying to pitch on The Believing Room. Every application is read by a person on our team.`],
      next: ["We review applications in batches and write to every applicant, whatever the outcome.", "If you are shortlisted, we will invite you to a short screening conversation.", "Season 02 is a paid format. We will tell you the price and what it includes before asking for any payment, and paying never buys selection or an offer."],
    },
    audience: { title: "You're on the list.", lines: [`Hi ${first}, thank you for registering to watch the show live.`], next: ["We will confirm your seat by email before the show.", "Bring a photo ID on the day."] },
    company: { title: "Thank you for your interest.", lines: [`Hi ${first}, thank you for telling us about your hiring needs. A founder will reply personally within two working days.`], next: ["We will share the recruiter brief and the Season 02 dates.", "There is no obligation until you have seen the brief."] },
    college: { title: "Thank you for reaching out.", lines: [`Hi ${first}, thank you for your interest in bringing The Believing Room to your campus.`], next: ["A founder will reply within two working days to set up a short call."] },
    sponsor: { title: "Thank you for your interest in partnering.", lines: [`Hi ${first}, thank you for your sponsorship enquiry. We will send the partnership deck and a suggested call time within two working days.`], next: [] },
    contact: { title: "We've got your message.", lines: [`Hi ${first}, thank you for writing to us. We reply to every message, usually within two working days.`], next: [] },
    waitlist: { title: "You're on the list.", lines: [`Hi ${first}, we will write to you the moment registrations open.`], next: [] },
    delegate: { title: "Registration received.", lines: [`Hi ${first}, thank you for registering. Registration for this event is by invitation, so our team reviews every request.`], next: ["You will receive a confirmation with your entry QR code once approved."] },
  };
  const c = copy[kind] ?? copy.contact;
  const blocks: Block[] = [...c.lines.map((text) => ({ t: "p" as const, text })), { t: "facts", rows: [["Reference", ref]] }];
  if (c.next.length) blocks.push({ t: "h", text: "What happens next" }, { t: "list", items: c.next });
  blocks.push({ t: "p", text: "You can reply to this email at any time." });
  const r = renderEmail({ preheader: `${c.title} Reference ${ref}.`, eyebrow: "Received", title: c.title, blocks, reason: "You received this because you submitted a form on our website." });
  return { subject: `${c.title} (${ref})`, ...r, template: `ack_${kind}` };
}

export function applicationDecision(name: string, status: "shortlisted" | "selected" | "not_selected", note?: string): Mail {
  const first = name.split(" ")[0] || "there";
  const map = {
    shortlisted: { title: "You've been shortlisted.", p: `Hi ${first}, congratulations. Your application stood out, and we would like to invite you to the next step: a short screening conversation.`, sub: "You've been shortlisted" },
    selected: { title: "You're on the show.", p: `Hi ${first}, we are delighted to tell you that you have been selected to pitch on The Believing Room.`, sub: "You're on the show" },
    not_selected: { title: "Thank you for applying.", p: `Hi ${first}, thank you for applying to The Believing Room. We had far more strong applications than places, and this time we are not able to offer you a spot. This is not a judgement of your potential. We would genuinely like to see you apply again next season.`, sub: "An update on your application" },
  }[status];
  const blocks: Block[] = [{ t: "p", text: map.p }];
  if (note) blocks.push({ t: "quote", text: note });
  blocks.push({ t: "button", label: "Open your portal", href: `${siteUrl}/portal` });
  const r = renderEmail({ preheader: map.title, eyebrow: "Your application", title: map.title, blocks, reason: "You received this because you applied to pitch on The Believing Room." });
  return { subject: map.sub, ...r, template: `application_${status}` };
}

export type EventLite = { title: string; starts_at?: string | null; venue?: string | null; city?: string | null; slug: string };

export function registrationApproved(name: string, ev: EventLite, ticket: string, ref: string): Mail {
  const first = name.split(" ")[0] || "there";
  const r = renderEmail({
    preheader: `Your seat is confirmed for ${ev.title}. Your QR code is inside.`,
    eyebrow: "Confirmed",
    title: "Your seat is confirmed.",
    blocks: [
      { t: "p", text: `Hi ${first}, we are pleased to confirm your place at ${ev.title}.` },
      { t: "facts", rows: [["When", fmtWhen(ev.starts_at)], ["Where", [ev.venue, ev.city].filter(Boolean).join(", ") || "To be announced"], ["Reference", ref]] },
      { t: "qr", code: ticket, caption: "Show this code at the registration desk. It is personal to you." },
      { t: "button", label: "Event details", href: `${siteUrl}/events/${ev.slug}` },
      { t: "p", text: "If your plans change, reply to this email so we can offer your seat to someone on the waitlist." },
    ],
  });
  return { subject: `Confirmed: ${ev.title}`, ...r, template: "registration_approved" };
}

export function registrationWaitlist(name: string, ev: EventLite): Mail {
  const r = renderEmail({
    preheader: `You're on the waitlist for ${ev.title}.`,
    eyebrow: "Waitlist",
    title: "You're on the waitlist.",
    blocks: [{ t: "p", text: `Hi ${name.split(" ")[0]}, ${ev.title} is at capacity for now. We have placed you on the waitlist and will write the moment a seat opens.` }],
  });
  return { subject: `Waitlist: ${ev.title}`, ...r, template: "registration_waitlist" };
}

export function registrationDeclined(name: string, ev: EventLite): Mail {
  const r = renderEmail({
    preheader: `An update on your registration for ${ev.title}.`,
    eyebrow: "Registration",
    title: "An update on your registration.",
    blocks: [{ t: "p", text: `Hi ${name.split(" ")[0]}, thank you for your interest in ${ev.title}. The room is designed around a fixed mix of institutions and employers, and we are not able to confirm a seat for this edition. We would be glad to keep you informed about future events.` }],
  });
  return { subject: `Your registration: ${ev.title}`, ...r, template: "registration_declined" };
}

export function eventReminder(name: string, ev: EventLite, ticket: string): Mail {
  const r = renderEmail({
    preheader: `${ev.title} is tomorrow. Your QR code is inside.`,
    eyebrow: "Tomorrow",
    title: `See you tomorrow.`,
    blocks: [
      { t: "p", text: `Hi ${name.split(" ")[0]}, a quick reminder that ${ev.title} is tomorrow.` },
      { t: "facts", rows: [["When", fmtWhen(ev.starts_at)], ["Where", [ev.venue, ev.city].filter(Boolean).join(", ") || "To be announced"]] },
      { t: "qr", code: ticket, caption: "Your entry code." },
      { t: "list", items: ["Arrive 30 minutes early for registration.", "Carry a photo ID.", "The day runs on time; doors close for the opening segment."] },
    ],
  });
  return { subject: `Tomorrow: ${ev.title}`, ...r, template: "event_reminder" };
}

/**
 * A campaign email. The body is written as plain paragraphs, with three light marks: a line starting "## " is a section
 * heading, lines starting "- " are a list, and a paragraph starting "> " is a pull quote.
 */
export function broadcast(subject: string, title: string, bodyMd: string, ctaLabel: string | undefined, ctaHref: string | undefined, unsubscribeUrl: string): Mail {
  const blocks: Block[] = [];
  for (const para of bodyMd.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean)) {
    const lines = para.split("\n");
    if (para.startsWith("## ")) { blocks.push({ t: "h", text: para.slice(3).trim() }); continue; }
    if (para.startsWith("> ")) { blocks.push({ t: "quote", text: lines.map((l) => l.replace(/^>\s?/, "")).join(" ") }); continue; }
    if (lines.every((l) => /^[-*] /.test(l))) { blocks.push({ t: "list", items: lines.map((l) => l.slice(2).trim()) }); continue; }
    blocks.push({ t: "p", text: para });
  }
  if (ctaLabel && ctaHref) blocks.push({ t: "button", label: ctaLabel, href: ctaHref });
  const first = blocks.find((b) => b.t === "p") as { text: string } | undefined;
  const r = renderEmail({ preheader: first ? first.text.slice(0, 120) : title, eyebrow: "From The Believing Room", title, blocks, unsubscribeUrl, reason: "You received this because you registered with or wrote to The Believing Room." });
  return { subject, ...r, template: "broadcast" };
}

export function teamAlert(kind: string, ref: string, summary: [string, string][], link: string): Mail {
  const r = renderEmail({
    preheader: `New ${kind}: ${ref}`,
    eyebrow: "New in the CRM",
    title: `New ${kind}`,
    blocks: [{ t: "facts", rows: [["Reference", ref], ...summary] }, { t: "button", label: "Open in console", href: link }],
    signoff: false,
  });
  return { subject: `[TBR] New ${kind} · ${ref}`, ...r, template: "team_alert" };
}

export function teamDigest(rows: [string, string][], due: string[]): Mail {
  const blocks: Block[] = [{ t: "facts", rows }];
  if (due.length) blocks.push({ t: "h", text: "Follow-ups due today" }, { t: "list", items: due });
  blocks.push({ t: "button", label: "Open the console", href: `${siteUrl}/admin` });
  const r = renderEmail({ preheader: "Your daily pipeline digest.", eyebrow: "Daily digest", title: "Today at The Believing Room", blocks, signoff: false });
  return { subject: "[TBR] Daily digest", ...r, template: "team_digest" };
}

export function loginEmail(code: string, link: string): Mail {
  const r = renderEmail({
    preheader: `Your sign-in code is ${code}. It expires in 15 minutes.`,
    eyebrow: "Secure sign in",
    title: "Your sign-in code",
    centered: true,
    blocks: [
      { t: "p", text: "Enter this code on the sign-in screen to open your Believing Room account." },
      { t: "code", code, note: "Valid for 15 minutes · Works once" },
      { t: "p", text: "Or sign in on this device with one tap." },
      { t: "button", label: "Sign in", href: link },
      { t: "notice", text: "We will never ask for this code by phone, WhatsApp or email. If you didn't try to sign in, you can ignore this message: your account stays as it is." },
    ],
    signoff: false,
    reason: "You received this because someone asked to sign in with this email address.",
  });
  return { subject: `${code} is your sign-in code`, ...r, template: "login" };
}
