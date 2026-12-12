"use client";

import { Mail, KeyRound } from "lucide-react";
import { useState } from "react";

async function post(url: string, body: unknown) {
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { ok: r.ok, data: (await r.json().catch(() => ({}))) as { message?: string; next?: string; devCode?: string } };
  } catch {
    return { ok: false, data: { message: "You appear to be offline." } };
  }
}

/** Passwordless sign-in: a 6-digit code (best on phones) or the link in the same email. */
export function SignIn({ title, lede, next, configured, notice }: { title: string; lede: string; next: string; configured: boolean; notice?: string }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(!configured ? "Sign-in isn't connected yet. Add DATABASE_URL and AUTH_SECRET in Vercel (see SETUP-PLATFORM.md)." : notice ?? null);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (!email || busy) return;
    setBusy(true); setMsg(null);
    const r = await post("/api/auth/request", { email, next });
    setBusy(false);
    if (!r.ok) return setMsg(r.data.message ?? "Couldn't send the email.");
    if (r.data.devCode) setCode(r.data.devCode);
    setStage("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6 || busy) return;
    setBusy(true); setMsg(null);
    const r = await post("/api/auth/verify", { email, code });
    if (!r.ok) { setBusy(false); return setMsg(r.data.message ?? "That code didn't work."); }
    location.assign(r.data.next ?? next);
  }

  return (
    <div className="adm-login">
      {stage === "email" ? (
        <form className="adm-login-card" onSubmit={send} noValidate>
          <div className="adm-login-mark" aria-hidden="true"><Mail size={20} /></div>
          <p className="adm-eyebrow">The Believing Room</p>
          <h1>{title}</h1>
          <p className="adm-muted">{lede}</p>
          <label htmlFor="si-email">Email</label>
          <input id="si-email" type="email" inputMode="email" autoComplete="email" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} disabled={!configured} />
          {msg && <p className="adm-error" role="alert">{msg}</p>}
          <button type="submit" className="adm-btn adm-btn-primary" disabled={busy || !email || !configured}>{busy ? "Sending…" : "Email me a sign-in code"}</button>
        </form>
      ) : (
        <form className="adm-login-card" onSubmit={verify} noValidate>
          <div className="adm-login-mark" aria-hidden="true"><KeyRound size={20} /></div>
          <p className="adm-eyebrow">Check your inbox</p>
          <h1>Enter your code</h1>
          <p className="adm-muted">We sent a 6-digit code and a sign-in link to <strong>{email}</strong>. It expires in 15 minutes.</p>
          <label htmlFor="si-code">6-digit code</label>
          <input id="si-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6} autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          {msg && <p className="adm-error" role="alert">{msg}</p>}
          <button type="submit" className="adm-btn adm-btn-primary" disabled={busy || code.length !== 6}>{busy ? "Checking…" : "Sign in"}</button>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button type="button" className="adm-link" onClick={() => { setStage("email"); setCode(""); setMsg(null); }}>Different email</button>
            <button type="button" className="adm-link" onClick={() => send()}>Send a new code</button>
          </div>
        </form>
      )}
    </div>
  );
}
