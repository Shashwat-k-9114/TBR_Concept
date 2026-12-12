import { z } from "zod";
import { platformConfigured } from "@/lib/auth";
import { verifyCode } from "@/lib/login";
import { allow } from "@/lib/ratelimit";
import { clientIp, json, readJson, sameOrigin } from "@/lib/security";

export const runtime = "nodejs";
const schema = z.object({ email: z.string().trim().toLowerCase().email(), code: z.string().trim().regex(/^\d{6}$/) });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden", message: "Cross-site request blocked." }, 403);
  if (!platformConfigured()) return json({ error: "unavailable", message: "Sign-in isn't connected yet." }, 503);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "validation", message: "Enter the 6-digit code." }, 422);
  if (!(await allow(`verify-ip:${clientIp(req)}`, 20, 600))) return json({ error: "rate_limited", message: "Too many tries. Please wait." }, 429);
  const r = await verifyCode(parsed.data.email, parsed.data.code);
  return r.ok ? json({ ok: true, next: r.next }) : json({ error: "invalid", message: r.message }, 400);
}
