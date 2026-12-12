import { z } from "zod";
import { platformConfigured } from "@/lib/auth";
import { issueLogin, safeNext } from "@/lib/login";
import { allow } from "@/lib/ratelimit";
import { clientIp, json, readJson, sameOrigin } from "@/lib/security";
import { loginEmail } from "@/lib/email/templates";
import { sendMail } from "@/lib/email/send";
import { siteUrl } from "@/lib/email/layout";

export const runtime = "nodejs";
const schema = z.object({ email: z.string().trim().toLowerCase().email(), next: z.string().optional() });

/** Emails a sign-in code and link. Always answers the same way, so it never reveals who has an account. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden", message: "Cross-site request blocked." }, 403);
  if (!platformConfigured()) return json({ error: "unavailable", message: "Sign-in isn't connected yet." }, 503);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "validation", message: "Enter a valid email address." }, 422);
  const { email } = parsed.data;
  if (!(await allow(`login-ip:${clientIp(req)}`, 10, 600)) || !(await allow(`login-email:${email}`, 4, 600))) {
    return json({ error: "rate_limited", message: "Too many requests. Please wait a few minutes." }, 429);
  }
  const next = safeNext(parsed.data.next);
  const { code, token } = await issueLogin(email, next);
  const r = await sendMail(email, loginEmail(code, `${siteUrl}/auth/callback?t=${token}`));
  // Local development and automated tests (never a Vercel production deploy) may read the code back when email isn't set up.
  const devCodes = process.env.VERCEL_ENV !== "production" && (process.env.NODE_ENV !== "production" || process.env.AUTH_DEV_CODES === "1");
  if (!r.ok && !devCodes) return json({ error: "email", message: "We couldn't send the email. Try again shortly." }, 502);
  return json({ ok: true, ...(devCodes && !r.ok ? { devCode: code } : {}) });
}
