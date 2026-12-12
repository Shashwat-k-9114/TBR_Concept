# The Believing Room platform: setup

This repository (TBR_Concept) is the production website. It deploys to the Vercel project `tbr-concept`.

This branch adds the following to the site:

- **The cinematic 3D home** at `/`. The source is in `cinematic/` and is built into `public/home.html`.
- **The team console** at `/admin`. It has these parts:
  - Dashboard and the Gate 2 tracker
  - Leads, pipeline board, candidates and organisations, including CSV import and export
  - Events: registrations with approval, QR tickets, agenda, Problem Ledger and a check-in scanner
  - Sponsorships
  - Branded email through Resend
  - Team access
- **A CMS** for the gallery, blog, social posts and reels, partners, FAQs and site settings. It includes automatic image compression: each upload is stored as AVIF and WebP at four sizes, with EXIF and location data stripped.
- **The portal** at `/portal`. Candidates and delegates sign in with their email and see their application status and QR passes.
- **Public pages:**
  - `/gallery`
  - `/blog` and `/blog/<slug>`, plus an RSS feed
  - Event pages at `/events/<slug>` with registration
  - `/ticket/<code>`
  - `/unsubscribe`

Until the environment variables below are set, the site keeps working as before:

- Forms still go to the Google Sheet.
- `/admin` shows a checklist instead of the console.
- The legacy sheet viewer has moved to `/admin/sheets`.

## 1. Supabase (about 10 minutes)

1. Create a project in **Mumbai (ap-south-1)**. Your organisation is on the free plan, which allows two active projects, and two are already active (ask-mizoram and conversational-commerce-research-lab). Either pause one of them or upgrade the organisation to Pro.
2. Open **SQL Editor**, paste all of `supabase/migrations/0001_platform.sql` and run it. The script is safe to run again. It creates:
   - every table, with row-level security
   - the public `media` storage bucket
   - the two seeded events (Season 01 is public; the Alignment Room 2027 is a hidden draft)
   - the sponsorship rate card
3. Give yourself founder access. Run this once in the SQL editor:
   ```sql
   insert into team_allowlist (email, role, full_name) values ('kashyapshashwat77@gmail.com', 'founder', 'Shashwat Kashyap');
   ```
   After that, add everyone else from **Console → Team access**. There are three roles:
   - `team`: everything
   - `editor`: website content only, for social-media interns
   - `founder`: can also change who has access
4. Go to **Authentication → URL configuration**:
   - Site URL: `https://www.thebelievingroom.com`
   - Redirect URLs: add `https://www.thebelievingroom.com/auth/callback`, `https://*.vercel.app/auth/callback` and `http://localhost:3000/auth/callback`.
5. Go to **Authentication → Emails → SMTP** and switch on custom SMTP using Resend, so sign-in emails come from your own domain:
   - host `smtp.resend.com`
   - port `465`
   - user `resend`
   - password: your Resend API key
   - sender: `hello@thebelievingroom.com`

   In the **Magic link** template, include `{{ .Token }}` so people can type the 6-digit code. This helps on phones that open links in a different browser.

## 2. Resend

1. Add and verify the domain `thebelievingroom.com`. Resend gives you the SPF, DKIM and MX records to add at your DNS host.
2. Create an API key with sending access.
3. Optional: add a webhook to `https://www.thebelievingroom.com/api/resend/webhook` for the events sent, delivered, bounced, complained, opened and clicked. Copy its signing secret (`whsec_…`). Bounces and complaints are then added to the unsubscribe list automatically, and the console's sent log shows delivery status.

## 3. Vercel environment variables (Production and Preview)

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project settings → API → URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the publishable (anon) key |
| `SUPABASE_SERVICE_ROLE_KEY` | the secret service-role key. Server only; never prefix it with `NEXT_PUBLIC_` |
| `RESEND_API_KEY` | from Resend |
| `RESEND_WEBHOOK_SECRET` | the `whsec_…` secret, if you set up the webhook |
| `EMAIL_FROM` | `The Believing Room <hello@thebelievingroom.com>` |
| `EMAIL_REPLY_TO` | `connect@thebelievingroom.com` |
| `TEAM_EMAILS` | comma-separated inboxes that receive new-lead alerts and the daily digest |
| `CRON_SECRET` | any long random string. Vercel sends it to the cron routes |

Keep the existing variables: `NEXT_PUBLIC_SITE_URL`, the Google Sheet variables and `ADMIN_*`. The Google Sheet stays as a mirror of every form submission.

Redeploy after adding them. The scheduled jobs in `vercel.json` run every day:

- 08:00 IST: team digest
- 09:00 IST: event reminders to approved guests, the day before the event

## 4. First day in the console

1. **Gallery:** upload the Season 01 photos. They start as drafts. Tick **Consent confirmed**, then **Live on site**. Tick **Feature on home** for the six photos you want on the home page band.
2. **Social & reels:** paste the Instagram or YouTube links, and upload a 9:16 cover frame for each one.
3. **Organisations:** import the prospect database CSV. Then add leads, or import them too.
4. **Events → The Alignment Room 2027:**
   - Confirm the date and venue under Settings.
   - Write the description.
   - Tick **Show the public page** only after the Gate 2 decision.
5. **Blog:** publish the Season 01 recap.

## Editing the 3D home

```bash
cd cinematic && npm install && node sync.mjs
```

This builds the scene and copies `home.html` and its assets into `public/`. Commit both folders. The copy is in `cinematic/index.html`, which also holds the JSON-LD; the AI summary is in `cinematic/public/llms.txt`. The Season 01 numbers on the home page also update live from **Site settings**.

## How the parts connect

```
Website forms ─▶ /api/submit/<form> ─▶ Supabase (lead or application) + Google Sheet mirror
                                    └▶ Resend: acknowledgement to the sender, alert to TEAM_EMAILS
Event page   ─▶ /api/events/<slug>/register ─▶ registration (pending or auto-approved) ─▶ QR ticket email
Console      ─▶ server actions (role-checked; Supabase row-level security as a second lock)
CMS upload   ─▶ browser pre-shrink ─▶ /api/console/media ─▶ sharp ─▶ Storage (AVIF + WebP at 480/960/1600/2400)
Public pages ─▶ cookie-free reads of published rows only, cached and refreshed within 2–5 minutes
```

Checks: `npm run typecheck && npm run lint && npm test`. `node scripts/check-sql.mjs` validates the SQL migration against an embedded Postgres (PGlite).

## Going live on thebelievingroom.com

The domain is currently attached to the older Vercel project, `thebelievingroom`, which builds the The-Believing-Room repository. To switch over:

1. Merge `platform-v1` into `main` here. `tbr-concept.vercel.app` then serves the full site.
2. Copy that older project's environment variables into `tbr-concept` (Production and Preview): `NEXT_PUBLIC_SITE_URL=https://www.thebelievingroom.com`, `GOOGLE_SHEET_WEBHOOK_URL`, `GOOGLE_SHEET_SECRET`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` and the YouTube links. Then add the platform variables from step 3 above.
3. Check the `tbr-concept` production deployment end to end:
   - submit a form, and confirm the lead appears in `/admin` and the email arrives
   - register for a test event, and check in with the QR code
   - upload a photo
4. In Vercel, remove `thebelievingroom.com` and `www.thebelievingroom.com` from the old project and add them to `tbr-concept`. The DNS records stay the same, because both projects are on the same Vercel account. Then redeploy.
5. Keep the old project paused for a week as a fallback. Rolling back only means moving the domains back.
