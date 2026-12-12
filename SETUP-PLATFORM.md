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
