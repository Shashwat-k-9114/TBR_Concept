/** Shown instead of the console until Supabase is connected, so a fresh preview explains itself rather than erroring. */
export function Setup() {
  const has = (k: string) => Boolean(process.env[k]);
  const rows: [string, boolean, string][] = [
    ["NEXT_PUBLIC_SUPABASE_URL", has("NEXT_PUBLIC_SUPABASE_URL"), "Supabase → Project settings → API"],
    ["NEXT_PUBLIC_SUPABASE_ANON_KEY", has("NEXT_PUBLIC_SUPABASE_ANON_KEY") || has("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), "Publishable (anon) key"],
    ["SUPABASE_SERVICE_ROLE_KEY", has("SUPABASE_SERVICE_ROLE_KEY"), "Secret key, server only"],
    ["RESEND_API_KEY", has("RESEND_API_KEY"), "Resend → API keys"],
    ["EMAIL_FROM", has("EMAIL_FROM"), 'e.g. The Believing Room <hello@thebelievingroom.com>'],
    ["TEAM_EMAILS", has("TEAM_EMAILS"), "Comma-separated inboxes for alerts and the digest"],
    ["CRON_SECRET", has("CRON_SECRET"), "Any long random string"],
  ];
  return (
    <div className="adm-login">
      <div className="adm-login-card" style={{ maxWidth: 560 }}>
        <p className="adm-eyebrow">Team console</p>
        <h1>Connect the platform</h1>
        <p className="adm-muted">The console, CRM, CMS and event platform need these environment variables in Vercel. Full steps are in SETUP-PLATFORM.md in the repo.</p>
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
