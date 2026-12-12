/** Shown instead of the console until Supabase is connected, so a fresh preview explains itself rather than erroring. */
export function Setup() {
  const has = (k: string) => Boolean(process.env[k]);
  const rows: [string, boolean, string][] = [
    ["DATABASE_URL", has("DATABASE_URL") || has("POSTGRES_URL"), "Neon → Connection string (pooled). Added automatically by the Vercel Neon integration"],
    ["AUTH_SECRET", (process.env.AUTH_SECRET ?? "").length >= 32, "At least 32 random characters; signs the sign-in cookie"],
    ["FOUNDER_EMAILS", has("FOUNDER_EMAILS"), "Comma-separated emails that become founders on first sign-in"],
    ["BLOB_READ_WRITE_TOKEN", has("BLOB_READ_WRITE_TOKEN"), "Vercel → Storage → Blob store connected to this project"],
    ["RESEND_API_KEY", has("RESEND_API_KEY"), "Resend → API keys"],
    ["EMAIL_FROM", has("EMAIL_FROM"), "e.g. The Believing Room <hello@thebelievingroom.com>"],
    ["TEAM_EMAILS", has("TEAM_EMAILS"), "Inboxes for new-lead alerts and the daily digest"],
    ["CRON_SECRET", has("CRON_SECRET"), "Any long random string"],
  ];
  return (
    <div className="adm-login">
      <div className="adm-login-card" style={{ maxWidth: 560 }}>
        <p className="adm-eyebrow">Team console</p>
        <h1>Connect the platform</h1>
        <p className="adm-muted">The console, CRM, CMS and event platform need these environment variables in Vercel. The first two are required; the rest switch on email, uploads and scheduled jobs. Full steps are in SETUP-PLATFORM.md in the repo.</p>
        <table className="con-table" style={{ marginTop: 12 }}>
          <tbody>
            {rows.map(([k, ok, hint]) => (
              <tr key={k}><td><code>{k}</code><br /><small className="adm-muted">{hint}</small></td><td style={{ textAlign: "right" }}>{ok ? "✓ set" : "missing"}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="adm-muted" style={{ marginTop: 12 }}>The legacy Google-Sheet viewer still works at <a href="/admin/sheets">/admin/sheets</a>.</p>
      </div>
    </div>
  );
}
