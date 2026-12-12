"use client";

import { Mail, KeyRound } from "lucide-react";
import { useState } from "react";
import { browserClient } from "@/lib/supa/browser";

/** Passwordless sign-in: a magic link, or the 6-digit code from the same email (easier on phones that open links in another browser). */
export function SignIn({ title, lede, next, configured, denied }: { title: string; lede: string; next: string; configured: boolean; denied?: boolean }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(
    !configured ? "Sign-in isn't connected yet. Add the Supabase keys in Vercel (see SETUP-PLATFORM.md)." : denied ? "That account doesn't have access to the team console. Ask a founder to add your email." : null,
  );

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    if (!email || busy) return;
    setBusy(true); setMsg(null);
    const sb = browserClient();
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: true },
    });
    setBusy(false);
    if (error) return setMsg(error.message.includes("rate") ? "Too many attempts. Please wait a minute." : error.message);
    setStage("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (code.length < 6 || busy) return;
    setBusy(true); setMsg(null);
    const { error } = await browserClient().auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: "email" });
    if (error) { setBusy(false); return setMsg("That code didn't work. Check the latest email, or request a new one."); }
    location.assign(next);
  }

  return (
    <div className="adm-login">
      {stage === "email" ? (
        <form className="adm-login-card" onSubmit={sendLink} noValidate>
          <div className="adm-login-mark" aria-hidden="true"><Mail size={20} /></div>
          <p className="adm-eyebrow">The Believing Room</p>
          <h1>{title}</h1>
          <p className="adm-muted">{lede}</p>
          <label htmlFor="si-email">Email</label>
          <input id="si-email" type="email" inputMode="email" autoComplete="email" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} disabled={!configured} />
          {msg && <p className="adm-error" role="alert">{msg}</p>}
          <button type="submit" className="adm-btn adm-btn-primary" disabled={busy || !email || !configured}>{busy ? "Sending…" : "Email me a sign-in link"}</button>
        </form>
      ) : (
        <form className="adm-login-card" onSubmit={verify} noValidate>
          <div className="adm-login-mark" aria-hidden="true"><KeyRound size={20} /></div>
          <p className="adm-eyebrow">Check your inbox</p>
          <h1>Enter your code</h1>
          <p className="adm-muted">We sent a link and a 6-digit code to <strong>{email}</strong>. Tap the link, or type the code here.</p>
          <label htmlFor="si-code">6-digit code</label>
          <input id="si-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={8} autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          {msg && <p className="adm-error" role="alert">{msg}</p>}
          <button type="submit" className="adm-btn adm-btn-primary" disabled={busy || code.length < 6}>{busy ? "Checking…" : "Sign in"}</button>
          <button type="button" className="adm-link" onClick={() => { setStage("email"); setCode(""); setMsg(null); }}>Use a different email</button>
        </form>
      )}
    </div>
  );
}
