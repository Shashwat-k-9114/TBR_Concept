/** Step-by-step guides for the help center. Plain words, one action per step, a link to the exact screen. */
export type Step = { text: string; href?: string; link?: string };
export type Guide = { id: string; title: string; who: "everyone" | "team" | "founders"; group: string; intro: string; steps: Step[]; tips?: string[]; keywords: string };

export const GUIDES: Guide[] = [
  {
    id: "start", group: "Start here", who: "everyone", title: "What is where",
    intro: "The console is the company's ops center. Everything is linked: a lead knows its invoices, tasks and WhatsApp chat; an event knows its registrations and sponsors.",
    steps: [
      { text: "Today (Ops center) shows what needs someone now: tasks due, follow-ups, posts going out, events. Start every day here.", href: "/admin", link: "Open Today" },
      { text: "Run: leads (everyone you talk to), pipeline (deals by stage), candidates, organisations, tasks and the activity log." },
      { text: "Events: your shows, registrations, the check-in scanner and sponsorships." },
      { text: "Marketing: the social calendar, published links, email and WhatsApp campaigns, and the WhatsApp inbox." },
      { text: "Finance (founders only): money in and out, invoices, budgets." },
      { text: "Website: gallery, blog, FAQs, partners, reels and site settings. Changes show on the website within a minute." },
      { text: "Lost? Type what you want in Search, for example “invoice” or a person's name.", href: "/admin/search", link: "Open search" },
    ],
    tips: ["On a phone, add the console to your home screen: in Safari tap Share → Add to Home Screen; in Chrome tap ⋮ → Add to Home screen. It opens like an app called TBR Ops."],
    keywords: "start help overview where navigation",
  },
  {
    id: "leads", group: "Sales and partners", who: "team", title: "Add a lead and follow up",
    intro: "A lead is anyone you are talking to: a sponsor, recruiter, college or delegate. Website forms create leads automatically.",
    steps: [
      { text: "Tap New lead, give it a title like “Zenith · Title sponsor”, the contact's name, email and phone, and the deal value if you know it.", href: "/admin/leads/new", link: "New lead" },
      { text: "On the lead, set the stage and a Next action with a date, for example “Send deck” on Friday. It appears on Today when it is due." },
      { text: "After every call or meeting, write one line in Log activity. Your team can then pick up where you left off." },
      { text: "Add a task if someone else needs to do something, and pick who owns it." },
      { text: "Use Open in WhatsApp or Email this lead to message them; both are recorded on the lead." },
    ],
    tips: ["Overdue follow-ups turn up in amber on Today. Clear them daily.", "Import a spreadsheet of contacts from the bottom of the Leads page (CSV)."],
    keywords: "lead crm contact follow up next action sponsor recruiter college",
  },
  {
    id: "pipeline", group: "Sales and partners", who: "team", title: "Move deals through the pipeline",
    intro: "Every lead sits in one stage. The pipeline board shows all of them as columns, so you can see what is close to closing.",
    steps: [
      { text: "Open Pipeline. On a computer, drag a card to the next column. On a phone, change the stage menu on the card, or open the lead and change it there.", href: "/admin/pipeline", link: "Open pipeline" },
      { text: "Stages in order: New → Contacted → In conversation → Proposal sent → Verbal yes → Signed → Advance cleared → Won. Use Nurture for “not now” and Lost when it's a no (add the reason)." },
      { text: "Signed and paid sponsor deals feed the Gate 2 tracker on Today." },
    ],
    keywords: "pipeline stage kanban deal board",
  },
  {
    id: "candidates", group: "Candidates", who: "team", title: "Review candidates and tell them the decision",
    intro: "Students apply on the website. They never pay, and nobody is published without their consent.",
    steps: [
      { text: "Make sure applications are open: Website → Site settings → Candidate applications.", href: "/admin/content/settings", link: "Site settings" },
      { text: "Open Candidates. New applications show as “New application”.", href: "/admin/applications", link: "Candidates" },
      { text: "Open one, read the pitch, give a score and pick a decision: Screening, Shortlisted, Selected or Not selected." },
      { text: "Tick “Email them” to send the decision in a kind, branded email, then Save decision." },
    ],
    tips: ["Candidates can see their status any time at /portal by signing in with their email."],
    keywords: "candidate application student shortlist decision pitch",
  },
  {
    id: "events", group: "Events", who: "team", title: "Run an event from start to door",
    intro: "Create the event, open registration, approve people, and scan tickets at the door.",
    steps: [
      { text: "Events → fill in the title, date, venue and capacity → Create.", href: "/admin/events", link: "Events" },
      { text: "On the event, press “Open registration and show it”. The event page goes live on the website." },
      { text: "Registrations arrive under the event. Tick people, choose Approved, keep “Email them” ticked and press Apply. Approved guests get a QR ticket by email." },
      { text: "VIPs you invite yourself: use “Add a guest by hand”." },
      { text: "On the day, open Check-in on a phone and scan each QR ticket, or type the ticket code.", href: "/admin/checkin", link: "Check-in" },
    ],
    tips: ["Export the guest list to a spreadsheet from the event page.", "Close registration from the same banner when you are full."],
    keywords: "event registration ticket qr check-in door guest approve",
  },
  {
    id: "sponsors", group: "Sales and partners", who: "team", title: "Sell sponsorship",
    intro: "The rate card holds your tiers and prices. Each deal is a tier sold to an organisation.",
    steps: [
      { text: "Sponsorships → Add tier: name, price and how many you can sell.", href: "/admin/sponsorships", link: "Sponsorships" },
      { text: "When a sponsor agrees, Add deal: pick the tier and the organisation. Leave the amount blank to use the tier price." },
      { text: "Change the deal's status as it moves: Proposed → Signed → Advance paid → Paid." },
      { text: "Founders: send the invoice from the lead (New invoice) and record payments there. Paid amounts update the deal." },
    ],
    keywords: "sponsor sponsorship tier rate card deal",
  },
  {
    id: "invoice", group: "Money", who: "founders", title: "Send an invoice and record payment",
    intro: "Invoices are numbered automatically (TBR/2026-27/001), include GST, and have a private link your client can open and print.",
    steps: [
      { text: "First time only: Finance → Company details. Add GSTIN, PAN, bank details and UPI.", href: "/admin/finance/settings", link: "Company details" },
      { text: "Open the lead and tap New invoice, or Finance → Invoices → New invoice.", href: "/admin/finance/invoices/new", link: "New invoice" },
      { text: "Add line items, choose GST (CGST+SGST inside Delhi, IGST outside), check the bill-to details and Save." },
      { text: "Press Email invoice to send the link, or Print / PDF to download it." },
      { text: "When money arrives, use Record payment with the amount and method. The invoice becomes Part paid or Paid." },
    ],
    tips: ["Have your CA check the GST treatment before the first real invoice."],
    keywords: "invoice gst bill payment receipt pdf",
  },
  {
    id: "money", group: "Money", who: "founders", title: "Record money in and out",
    intro: "Every rupee in or out is a transaction. The overview turns them into cash position, runway and event profit.",
    steps: [
      { text: "Finance → Transactions → pick In or Out, the amount, a category and a short description → Save.", href: "/admin/finance/transactions", link: "Transactions" },
      { text: "Link it to an event so the event's profit and loss is right." },
      { text: "Partners' own money put in is Capital; money taken out is Drawing." },
      { text: "Set a monthly limit per category in Budgets to see overspending early.", href: "/admin/finance/budgets", link: "Budgets" },
    ],
    keywords: "expense income transaction spend money budget cash",
  },
  {
    id: "social", group: "Marketing", who: "everyone", title: "Plan, approve and post on social",
    intro: "Every post lives on the calendar. Interns draft, the team approves, and live links are kept for every platform.",
    steps: [
      { text: "Social calendar → New post (or tap ＋ on any day). Pick the platforms, write the caption, add images or a reel.", href: "/admin/social/new", link: "New post" },
      { text: "Set the date and time. Interns choose “Waiting for approval”; the team changes it to Approved." },
      { text: "Drag a post to another day to move it." },
      { text: "After posting, open the post and paste the live link for each platform. Add views and likes later to track reach." },
      { text: "Already posted something from your phone? Published links → Log something already live.", href: "/admin/social/library", link: "Published links" },
    ],
    tips: ["Instagram can post automatically at the scheduled time once Instagram is connected. LinkedIn, YouTube and X are posted by hand, then the link is pasted."],
    keywords: "social instagram youtube linkedin x post reel calendar schedule approve link",
  },
  {
    id: "analytics", group: "Marketing", who: "everyone", title: "Read the analytics and act on them",
    intro: "Analytics shows how the website and the social accounts are doing, and the “What to do next” list says what to change.",
    steps: [
      { text: "Open Analytics → Overview. Start with “What to do next”: each line has a button that takes you to the fix.", href: "/admin/analytics", link: "Overview" },
      { text: "Switch between 7, 30 and 90 days at the top right. Each number shows its change against the period before." },
      { text: "Website shows where visits come from, which pages people read, which cities and devices, and how many finish each form.", href: "/admin/analytics/website", link: "Website" },
      { text: "Social shows followers, views and engagement per platform, the best posts, which formats work and the best time to post.", href: "/admin/analytics/social", link: "Social" },
      { text: "To fill Social automatically, a founder or team member presses Connect for Instagram, YouTube and LinkedIn (after the CTO's one-time setup). Connected accounts also publish scheduled posts on time." },
      { text: "Share tracked links instead of plain addresses: Tracked links → Make link → copy it into the bio, post or poster (QR code). You'll see exactly how many people each one brings.", href: "/admin/analytics/links", link: "Tracked links" },
    ],
    tips: ["The website counts visits without cookies and never stores IP addresses. Visitors who ask not to be tracked, signed-in people and bots are left out, so numbers are a little lower than other tools would show."],
    keywords: "analytics stats numbers followers views reach engagement website visits traffic dashboard report insights utm link qr",
  },
  {
    id: "campaign", group: "Marketing", who: "team", title: "Send an email or WhatsApp campaign",
    intro: "Message a whole group from the CRM: leads of one type or stage, registrations for an event, candidates or organisation contacts.",
    steps: [
      { text: "Campaigns → New email campaign.", href: "/admin/campaigns/new?channel=email", link: "New email campaign" },
      { text: "Choose who it goes to. The number of people updates as you choose." },
      { text: "Write the subject and message. {{first_name}} becomes each person's first name. Check the preview on the right." },
      { text: "Save, then Send me a test. If it looks right, Send now or Schedule it for later." },
      { text: "WhatsApp campaigns only reach people who agreed to WhatsApp messages. Until WhatsApp Business is connected, you get a list to tap through and send from your phone." },
    ],
    tips: ["People who unsubscribed are skipped automatically."],
    keywords: "campaign email newsletter blast whatsapp broadcast message group",
  },
  {
    id: "whatsapp", group: "Marketing", who: "team", title: "WhatsApp",
    intro: "Message one person from their lead page, or many with a campaign.",
    steps: [
      { text: "On any lead with a phone number, tap Open in WhatsApp. It opens WhatsApp with a greeting ready." },
      { text: "If someone agrees to WhatsApp updates in person, record it on their lead: “They agreed: record opt-in”." },
      { text: "To send automatically and see replies in the WhatsApp page, WhatsApp Business has to be connected once. It needs a phone number that isn't already on WhatsApp and a Meta Business account; ask the CTO, the technical steps are in the setup guide (SETUP-PLATFORM.md)." },
    ],
    keywords: "whatsapp message chat reply opt-in",
  },
  {
    id: "website", group: "Website", who: "everyone", title: "Update the website",
    intro: "Most of the website is edited here, no code needed. Changes appear within a minute.",
    steps: [
      { text: "Gallery: upload photos. They are compressed automatically. Only publish photos of people who agreed.", href: "/admin/content/gallery", link: "Gallery" },
      { text: "Blog: write articles with headings and links. Save as draft, then publish.", href: "/admin/content/blog", link: "Blog" },
      { text: "FAQs, Partners and Reels each have their own page in the Website section." },
      { text: "Site settings: the announcement bar, Season 01 numbers, and opening or closing applications and audience tickets.", href: "/admin/content/settings", link: "Site settings" },
    ],
    keywords: "website gallery photo blog article faq partner logo reel announcement settings",
  },
  {
    id: "team", group: "Admin", who: "team", title: "Give someone access",
    intro: "People sign in with their email and a 6-digit code. No passwords.",
    steps: [
      { text: "Team → enter their email and name, pick a role → Grant access.", href: "/admin/team", link: "Team" },
      { text: "Founder: everything, including finance. Team: everything except finance. Intern (editor): social calendar, published links, website content and their own tasks." },
      { text: "Remove someone and they are signed out on every device straight away." },
    ],
    keywords: "team access role invite intern founder permission user",
  },
  {
    id: "email", group: "Admin", who: "team", title: "Connect email",
    intro: "All email (sign-in codes, tickets, invoices, campaigns) goes through Resend from your own domain.",
    steps: [
      { text: "At resend.com → Domains, add thebelievingroom.com." },
      { text: "Copy the DNS records Resend shows into your domain's DNS (Hostinger). Do not remove your existing mail records." },
      { text: "Press Verify in Resend and wait until it turns green, usually within an hour." },
      { text: "The API key is already set in Vercel as RESEND_API_KEY. Once verified, Today stops showing the email warning." },
      { text: "Optional, to see deliveries, opens and clicks on campaigns: in Resend → Webhooks add https://thebelievingroom.com/api/resend/webhook, then copy its signing secret into Vercel as RESEND_WEBHOOK_SECRET." },
    ],
    keywords: "email resend domain dns verify sign in code not arriving",
  },
];

/** "Type what you want" shortcuts for the search box. */
export const ACTIONS: { label: string; href: string; keywords: string; who: Guide["who"] }[] = [
  { label: "Add a lead", href: "/admin/leads/new", keywords: "new lead add contact sponsor recruiter crm", who: "team" },
  { label: "Add a task", href: "/admin/tasks#new", keywords: "new task todo reminder assign", who: "everyone" },
  { label: "Plan a social post", href: "/admin/social/new", keywords: "new post social instagram reel schedule", who: "everyone" },
  { label: "Log a live post link", href: "/admin/social/library#log", keywords: "link published live posted url instagram youtube linkedin x", who: "everyone" },
  { label: "Create an invoice", href: "/admin/finance/invoices/new", keywords: "invoice bill gst new", who: "founders" },
  { label: "Record an expense", href: "/admin/finance/transactions#add", keywords: "expense spend paid cost money out transaction", who: "founders" },
  { label: "Record money received", href: "/admin/finance/transactions#add", keywords: "income received payment money in", who: "founders" },
  { label: "Send an email campaign", href: "/admin/campaigns/new?channel=email", keywords: "email campaign newsletter blast announce", who: "team" },
  { label: "Send a WhatsApp campaign", href: "/admin/campaigns/new?channel=whatsapp", keywords: "whatsapp broadcast campaign", who: "team" },
  { label: "Create an event", href: "/admin/events", keywords: "event show new create", who: "team" },
  { label: "Check people in at the door", href: "/admin/checkin", keywords: "check in scan qr ticket door", who: "team" },
  { label: "Open or close candidate applications", href: "/admin/content/settings", keywords: "applications open close registration candidate season", who: "team" },
  { label: "Upload photos to the gallery", href: "/admin/content/gallery", keywords: "photo upload gallery image picture", who: "everyone" },
  { label: "Write a blog article", href: "/admin/content/blog", keywords: "blog article write post", who: "everyone" },
  { label: "Give someone access", href: "/admin/team", keywords: "invite access team user role intern", who: "team" },
  { label: "Send event details on WhatsApp", href: "/admin/events", keywords: "whatsapp details candidates audience recruiters venue pass ticket message send", who: "team" },
  { label: "See analytics", href: "/admin/analytics", keywords: "analytics stats numbers report dashboard visits followers views", who: "team" },
  { label: "See how social posts are doing", href: "/admin/analytics/social", keywords: "social analytics followers views reach engagement instagram youtube linkedin", who: "everyone" },
  { label: "Make a tracked link or QR code", href: "/admin/analytics/links", keywords: "tracked link qr code utm bio short link poster", who: "everyone" },
  { label: "Connect Instagram, YouTube or LinkedIn", href: "/admin/analytics/social#accounts", keywords: "connect instagram youtube linkedin account auto publish", who: "team" },
  { label: "Export to a spreadsheet", href: "/admin/help#start", keywords: "export csv excel spreadsheet download", who: "team" },
];

export const canSee = (who: Guide["who"], role: string) => who === "everyone" || (who === "team" ? role !== "editor" : role === "founder");
