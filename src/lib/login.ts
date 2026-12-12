import "server-only";
import { cookies } from "next/headers";
import { one, q } from "@/lib/db/sql";
import { USER_COOKIE, USER_TTL_SECONDS, sha256, signSession } from "@/lib/session";

const founders = () => (process.env.FOUNDER_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
export const safeNext = (n: unknown) => (typeof n === "string" && /^\/(admin|portal)(\/|\?|$)/.test(n) && !n.startsWith("//") ? n : "/portal");

/** Creates a 6-digit code and a link token for an email. Both are stored hashed and expire in 15 minutes. */
export async function issueLogin(email: string, next: string) {
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  const token = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
  await q("delete from login_codes where email = $1 or expires_at < now()", [email]);
  await q("insert into login_codes (email, code_hash, token_hash, next_path, expires_at) values ($1, $2, $3, $4, now() + interval '15 minutes')", [email, await sha256(`code:${email}:${code}`), await sha256(`link:${token}`), next]);
  return { code, token };
}

/** Finds the user (creating a portal member on first sign-in), sets the session cookie and returns where to go. */
async function signIn(email: string, next: string | null) {
  const promote = founders().includes(email.toLowerCase());
  const u = await one<{ id: string; session_version: number; role: string }>(
    `insert into users (email, role, last_login_at) values ($1, $2, now())
     on conflict (email) do update set last_login_at = now(), role = case when $3 then 'founder'::app_role else users.role end
     returning id, session_version, role`,
    [email, promote ? "founder" : "member", promote],
  );
  if (!u) throw new Error("Couldn't sign in.");
  (await cookies()).set(USER_COOKIE, await signSession(u.id, u.session_version), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: USER_TTL_SECONDS });
  const staff = ["founder", "team", "editor"].includes(u.role);
  const dest = safeNext(next);
  return dest.startsWith("/admin") && !staff ? "/portal" : dest;
}

export async function verifyCode(email: string, code: string): Promise<{ ok: true; next: string } | { ok: false; message: string }> {
  const row = await one<{ id: string; code_hash: string; attempts: number; next_path: string | null }>(
    "select id, code_hash, attempts, next_path from login_codes where email = $1 and expires_at > now() order by created_at desc limit 1", [email]);
  if (!row) return { ok: false, message: "That code has expired. Request a new one." };
  if (row.attempts >= 5) return { ok: false, message: "Too many tries. Request a new code." };
  if (row.code_hash !== (await sha256(`code:${email}:${code}`))) {
    await q("update login_codes set attempts = attempts + 1 where id = $1", [row.id]);
    return { ok: false, message: "That code didn't match. Check the latest email." };
  }
  await q("delete from login_codes where email = $1", [email]);
  return { ok: true, next: await signIn(email, row.next_path) };
}

export async function verifyLink(token: string): Promise<string | null> {
  const row = await one<{ email: string; next_path: string | null }>(
    "delete from login_codes where token_hash = $1 and expires_at > now() returning email, next_path", [await sha256(`link:${token}`)]);
  if (!row) return null;
  await q("delete from login_codes where email = $1", [row.email]);
  return signIn(row.email, row.next_path);
}
