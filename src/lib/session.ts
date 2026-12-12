/**
 * Platform sessions: a signed, httpOnly cookie carrying the user id and a session version.
 * Web Crypto only, so the proxy (edge) and route handlers share it. Roles are always read fresh from the database,
 * so promoting, demoting or removing someone takes effect on their next request.
 */
export const USER_COOKIE = "tbr_session";
export const USER_TTL_SECONDS = 60 * 60 * 24 * 30;

const enc = new TextEncoder();
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export const authSecret = () => process.env.AUTH_SECRET ?? "";
export const authConfigured = () => authSecret().length >= 32;

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(authSecret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data))));
}

export type SessionClaims = { uid: string; ver: number; exp: number };

export async function signSession(uid: string, ver: number, now = Date.now()): Promise<string> {
  const body = b64u(enc.encode(JSON.stringify({ uid, ver, exp: Math.floor(now / 1000) + USER_TTL_SECONDS })));
  return `${body}.${await hmac(body)}`;
}

export async function readSession(token: string | undefined | null, now = Date.now()): Promise<SessionClaims | null> {
  if (!token || !authConfigured()) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = await hmac(body);
  if (expected.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff) return null;
  try {
    const c = JSON.parse(new TextDecoder().decode(fromB64u(body))) as SessionClaims;
    return c.exp > Math.floor(now / 1000) ? c : null;
  } catch {
    return null;
  }
}

/** SHA-256 hex, used for login codes and link tokens so the database never stores them in the clear. */
export async function sha256(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(`${authSecret()}:${s}`)));
  return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
}
