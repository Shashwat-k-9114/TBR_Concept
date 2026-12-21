# The Believing Room platform: setup and go-live

This repository is the production website for thebelievingroom.com. It deploys to the Vercel project `tbr-concept`.

- **`/`** is the cinematic 3D home. Its source is in `cinematic/`, built into `public/home.html`.
- **Public pages:**
  - about, recruiters, colleges, sponsors, FAQ, legal pages and `/verify`
  - `/gallery`
  - `/blog` (with RSS)
  - `/events/<slug>` with registration
  - `/ticket/<code>`
- **`/admin`** is the team console:
  - dashboard with the Gate 2 tracker
  - leads, the pipeline board, candidates and organisations (CSV import and export)
  - events: registration approval, QR tickets, agenda, Problem Ledger and a phone-camera check-in scanner
  - sponsorships
  - branded email through Resend
  - team access
- **The content manager** covers the gallery, blog, social posts and reels, partners, FAQs and site settings. It compresses images automatically: AVIF and WebP at four sizes, with EXIF and location data stripped.
- **`/portal`** lets candidates and delegates sign in with an emailed code and see their status and QR pass.

## How it fits together

| Piece | Service |
|---|---|
| Database | **Neon Postgres** (serverless HTTP driver). Schema in `db/migrations/` |
| Sign-in | Passwordless email code or link. Sessions are signed cookies; roles are read from the database on every request |
| Images | **Vercel Blob** |
| Email | **Resend** (transactional, broadcasts, delivery webhook) |
| Schedules | Vercel Cron: 08:00 IST team digest, 09:00 IST event reminders |

Every console page, server action and API route checks the person's role on the server. Public pages only ever select published rows. Until `DATABASE_URL` and `AUTH_SECRET` are set, the site still works: forms go to the Google Sheet, and `/admin` shows a setup checklist.

## 1. Database (Neon), already done

- **Where it lives:** the platform uses the database `tbr_platform` in the Neon project **tbr-production** (AWS US East 1). `DATABASE_URL` is set on the Vercel project.
- **Old data is untouched:** the older tables in that project's `neondb` database are left exactly as they were.
- **Server region:** the site's server functions run in Washington DC (`vercel.json` → `regions: ["iad1"]`), next to the database. Pages and the 3D home are served from Vercel's global CDN either way.
- **Migrations run themselves:** every deploy applies any new file in `db/migrations/` before building. To run them by hand: `DATABASE_URL=… npm run db:migrate`. It works over Neon's HTTPS endpoint, so a blocked port 5432 doesn't matter.
- **Moving to Singapore later (optional):** create a Neon database in Singapore from Vercel → Storage, run `npm run db:migrate` against it, copy the data across, then switch `DATABASE_URL` and `regions` to `sin1`.

## 2. Environment variables in Vercel (Production and Preview)

| Variable | Value |
|---|---|
| `DATABASE_URL` | set (Neon `tbr_platform`) |
| `AUTH_SECRET` | set. Changing it signs everyone out |
| `FOUNDER_EMAILS` | set to `kashyapshashwat77@gmail.com`. Add co-founders comma-separated |
| `BLOB_READ_WRITE_TOKEN` | set (Blob store `tbr-media`) |
| `RESEND_API_KEY` | Resend → API keys |
| `EMAIL_FROM` | `The Believing Room <hello@thebelievingroom.com>` |
| `EMAIL_REPLY_TO` | `connect@thebelievingroom.com` |
| `TEAM_EMAILS` | inboxes for new-lead alerts and the daily digest |
| `CRON_SECRET` | set |
| `RESEND_WEBHOOK_SECRET` | optional, from the Resend webhook (step 3) |
| `NEXT_PUBLIC_SITE_URL` | `https://www.thebelievingroom.com` |
| `GOOGLE_SHEET_WEBHOOK_URL`, `GOOGLE_SHEET_SECRET`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` | copy from the old `thebelievingroom` project. The sheet stays as a mirror of every form, and `/admin/sheets` keeps working |

Redeploy after changing variables.

## 3. Resend

1. Verify the domain `thebelievingroom.com`. Resend gives you the SPF, DKIM and MX records to add at your DNS host.
2. Create an API key with sending access.
3. Optional: add a webhook to `https://www.thebelievingroom.com/api/resend/webhook` for the events sent, delivered, bounced, complained, opened and clicked. Bounces and complaints then unsubscribe that address automatically, and the console's sent log shows delivery status.

Sign-in emails also go through Resend. Without it, nobody can receive a code on the live site.

## 4. First sign-in

Go to `/admin/login`, enter a `FOUNDER_EMAILS` address and type the 6-digit code. Then add the rest of the team under **Team access**. There are three roles:

- `team`: everything
- `editor`: website content only, for interns
- `founder`: can also change who has access

Removing someone signs them out everywhere at once.

## 5. Going live on thebelievingroom.com

1. Check the `tbr-concept` production deployment:
   - submit a form, and confirm the lead and the email
   - register for a test event, approve it, and scan the QR code at `/admin/checkin`
   - upload a photo
2. In Vercel, remove `thebelievingroom.com` and `www.thebelievingroom.com` from the old `thebelievingroom` project and add them to `tbr-concept`. The DNS records stay the same, because both projects are on the same team.
3. Keep the old project for a week. Rolling back means moving the domains back.

## 6. Finance, tasks, activity, campaigns and the social calendar

All of this lives in the console and links back to leads, organisations and events.

- **Finance** (founders only, hidden from the team and interns): transactions (income, expenses, partner capital and drawings), GST invoices with a printable PDF and a private client link, payments that update the invoice and the matching sponsorship, monthly budgets against actual spend, and an overview with cash position, runway, receivables, event P&L and GST. Fill in **Finance → Company details** first (legal name, GSTIN, PAN, bank, UPI). Invoices are numbered TBR/2026-27/001 by financial year. The invoice template is a working draft, not reviewed by a chartered accountant: have your CA check the GST treatment before the first real invoice.
- **Tasks**: a board per person, also on each lead. Due tasks appear in the morning digest.
- **Activity**: who did what, when. Money entries only show to founders.
- **Campaigns**: email or WhatsApp to any CRM audience (leads by type and stage, event registrations, candidates, organisation contacts). Schedule them and the hourly job sends them. Unsubscribed addresses are always skipped.
- **WhatsApp**: only people with a recorded opt-in are included in WhatsApp campaigns (the event registration form now asks; the team can also record a consent given in person on the lead page). Replies of STOP remove the opt-in.
- **Ops center** (/admin): today's agenda across tasks, lead follow-ups, posts, campaigns and events; what needs attention; the next 7 days; quick add; money this month for founders. Search everything from the box in the sidebar (press /) or the magnifier on a phone. On a phone the console has a bottom tab bar: Today, Leads, Tasks, Social, More.
- **Published library**: every live post with its link on Instagram, YouTube, LinkedIn, X and Facebook, plus views, likes, comments and shares the team types in. Log content that is already live in one step, filter by platform, export to CSV for sponsor reports.
- **Social calendar**: month view and status board. Editors draft and submit for review; the team approves. Drag a post to another day to move it. Paste the live link when it's posted and it can appear in the website's reels strip.

### WhatsApp Business (optional, when you're ready)

Until this is set up, WhatsApp works in **click-to-chat mode**: one tap opens WhatsApp on a phone with the message filled in, and the console records it.

1. In Meta Business Suite, create a WhatsApp Business account and add a phone number that is not already on the WhatsApp app.
2. In developers.facebook.com, create an app with the WhatsApp product, generate a permanent System User token with whatsapp_business_messaging and whatsapp_business_management.
3. In Vercel, add WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_WABA_ID, WHATSAPP_VERIFY_TOKEN (any random string) and META_APP_SECRET, then redeploy.
4. In the app's WhatsApp → Configuration, set the webhook to https://www.thebelievingroom.com/api/whatsapp/webhook with the same verify token, and subscribe to **messages**.
5. Create message templates in WhatsApp Manager (marketing ones need approval). Approved templates appear in the campaign editor. Meta charges per conversation; check current rates in WhatsApp Manager before a large send.

### Auto-publishing

Once an account is connected (section 7), approved posts with "publish automatically" ticked go out at their time to every connected platform on the post, and "Publish now" does the same on demand. X and platforms that aren't connected stay manual: post, then paste the link.

The hourly job (/api/cron/hourly) needs Vercel Pro; on Hobby, scheduled campaigns and auto-posts wait until you press Send or Publish.

## 7. Analytics

### Website analytics: works as soon as it deploys

Every public page loads `/a.js`, a small first-party script. It records page views, time on page, where visits came from (referrer site and UTM tags), country, region and city (from Vercel's location headers), device, browser, system, language, form submissions, outbound, email, phone, WhatsApp and download clicks, and 404s. Dashboards: Analytics → Overview and Website (founders and team).

How it stays inside data-protection law (India's DPDP Act and Rules, GDPR for visitors from Europe):

- No cookies and nothing stored in the visitor's browser, so no cookie banner is needed.
- IP addresses are never stored. A visitor is counted with a one-way hash of IP + browser + a random salt that changes every day; old salts are deleted, so nobody can be followed across days or identified later.
- Do Not Track, Global Privacy Control and the "Don't count my visits" switch on /privacy are honoured; bots, link previews and signed-in people are left out.
- Ticket and invoice codes are removed from addresses before saving; form contents are never sent to analytics.
- Raw events are deleted after 400 days (daily job).
- The privacy page explains all of this under "Website analytics".

### Tracked links and QR codes

Analytics → Tracked links makes short links like `thebelievingroom.com/go/season-02-bio` with UTM tags and a printable QR code. Use one per bio, post, poster or email so every source is measured. Link previews by WhatsApp, LinkedIn and others don't count as clicks.

### Social analytics: needs one app per platform, once

Each platform needs a developer app owned by TBR. Register this redirect URL in each (the Social page shows the exact one for the address you're on):

`https://www.thebelievingroom.com/api/social/callback/instagram` (or `/youtube`, `/linkedin`)

Then add the two values to Vercel (Production and Preview), redeploy, and press **Connect** in Analytics → Social while signed in to the brand account.

| Platform | Where | Vercel variables | Permissions | Review |
|---|---|---|---|---|
| Instagram | developers.facebook.com → app → Instagram → API setup with Instagram login | INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET | instagram_business_basic, instagram_business_manage_insights, instagram_business_content_publish | Works for accounts added as app testers right away; Meta's App Review needed before anyone else connects. Professional (Business or Creator) account required. |
| YouTube | console.cloud.google.com → enable YouTube Data API v3 and YouTube Analytics API → OAuth client (Web) | GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET | youtube.readonly, yt-analytics.readonly, youtube.upload | Add the brand account as a test user while the consent screen is in testing. Uploads stay private until Google's API audit is passed. |
| LinkedIn | linkedin.com/developers → app linked to the TBR Page → request Community Management API | LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET | r_organization_social, w_organization_social, rw_organization_admin, r_organization_followers | Community Management API access needs LinkedIn's approval. Tokens last 60 days; the console warns before expiry. |

What gets collected: account totals per day (followers, views, reach, profile visits, website taps, engagement, watch time on YouTube) and every post's numbers (views, reach, likes, comments, shares, saves). Numbers refresh every 6 hours and on "Refresh numbers now". Only TBR's own account totals are read; follower lists and other people's profiles are never collected. Tokens are stored encrypted (AES-256-GCM with a key derived from AUTH_SECRET).

Platforms limit history: Instagram gives up to about two years of post numbers but only recent daily account numbers, so follower charts fill in from the day you connect.

## 8. Editing the public website

Website → **Pages and text** lists every page: the homepage, About, How it works, For recruiters, For colleges, Sponsors, Partners, Events, Episodes, Podcast, Stories, Industries, Contact, Link in bio, and the site-wide details (contact email, footer tagline, social links). Open one, change any heading, paragraph or button label, press **Publish changes**. Pages refresh within a minute.

- `*stars*` give the gold italic accent used in headings, `**double stars**` bold, Enter a line break. Anything else is plain text, so nothing typed can break the page.
- Only changed lines are stored. "Use original" (or clearing a box) puts the original wording back.
- Homepage buttons that are links also have an editable link; only `https://`, `mailto:`, `/` and `#` links are accepted.
- Website → **Episodes** adds show episodes, podcasts and clips (YouTube link, summary, season and number, guests). Panelists for the partners page are added there too.
- Photos, blog posts, FAQs, partner logos and events keep their own sections. Search-result titles (page metadata) stay in code.

How it works, for developers: public pages read their text through `copy("page")` / `t("key", "original")` (src/lib/site/copy.ts). `scripts/site-registry.mjs` scans those calls, plus every `data-cms` element of the cinematic homepage, into `src/generated/site-registry.json` (the editor's field list) and embeds the homepage in `src/generated/home-html.ts`. `/` is served by `src/app/home-page/route.ts`, which swaps edited text into the static homepage. The registry runs before every build (vercel.json) and after `cinematic/sync.mjs`. When adding text to a page, wrap it in `t("new-key", "Wording")` and it appears in the editor on the next build.

The analytics globe uses land outlines derived from Natural Earth (public domain) via the world-atlas package, in public/globe-land.json.

## Day one in the console

1. **Gallery:** upload the Season 01 photos. Tick **Consent confirmed**, then **Live on site**. Tick **Feature on home** for the photos you want on the home page band.
2. **Social & reels:** paste the Instagram or YouTube links, and add a 9:16 cover frame to each.
3. **Organisations:** import the prospect CSV. Then create leads, or import them too.
4. **Events → The Alignment Room 2027:** confirm the date and venue, and tick **Show the public page** after the Gate 2 decision.
5. **Blog:** publish the Season 01 recap. Add an FAQ block: answer engines quote it.

## Local development

```bash
npm install
npm run db:local                      # terminal 1: in-memory Postgres on :5433
export DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres AUTH_SECRET=$(openssl rand -hex 32) FOUNDER_EMAILS=you@example.com
npm run db:migrate && npm run dev     # terminal 2
```

Without Resend, the sign-in code is filled in for you in development. Uploaded images go to `public/uploads/`, which git ignores.

To edit the 3D home: `cd cinematic && npm install && npm run sync`, then commit `cinematic/` and `public/`.

Checks: `npm run typecheck && npm run lint && npm test && npm run db:check`.
