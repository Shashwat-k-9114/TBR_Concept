import "server-only";
import { createHmac } from "node:crypto";
import { Resend } from "resend";
import { dbConfigured, insertMany, q } from "@/lib/db/sql";
import type { Mail } from "./templates";
import { siteUrl } from "./layout";

const FROM = process.env.EMAIL_FROM ?? "The Believing Room <hello@thebelievingroom.com>";
const REPLY_TO = process.env.EMAIL_REPLY_TO ?? "connect@thebelievingroom.com";
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);
let client: Resend | null = null;
const resend = () => (client ??= new Resend(process.env.RESEND_API_KEY));

/** Comma-separated TEAM_EMAILS receive internal alerts and the daily digest. */
export const teamInbox = () => (process.env.TEAM_EMAILS ?? "").split(",").map((s) => s.trim()).filter(Boolean);

/** Signed one-click unsubscribe link, no login needed. */
export function unsubscribeUrl(email: string) {
  const sig = createHmac("sha256", process.env.AUTH_SECRET ?? process.env.CRON_SECRET ?? "tbr").update(email.toLowerCase()).digest("hex").slice(0, 24);
  return `${siteUrl}/unsubscribe?e=${encodeURIComponent(email)}&s=${sig}`;
}
export const verifyUnsubscribe = (email: string, sig: string) => unsubscribeUrl(email).endsWith(`s=${sig}`);

type SendOpts = { leadId?: string | null; sentBy?: string | null; marketing?: boolean };

async function log(rows: Record<string, unknown>[]) {
  if (!dbConfigured() || !rows.length) return;
  const keys = ["to_email", "template", "subject", "resend_id", "status", "error", "lead_id", "sent_by", "campaign_id"];
  try { await insertMany("email_log", rows.map((r) => Object.fromEntries(keys.map((k) => [k, r[k] ?? null])))); } catch (e) { console.error("[email] log failed", (e as Error).message); }
}

/** Sends one email and records it. Never throws: email trouble must not break a form submission. */
export async function sendMail(to: string | string[], mail: Mail, opts: SendOpts = {}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const list = Array.isArray(to) ? to : [to];
  if (!list.length) return { ok: false, error: "no recipient" };
  if (!emailConfigured()) {
    await log(list.map((e) => ({ to_email: e, template: mail.template, subject: mail.subject, status: "skipped", error: "RESEND_API_KEY not set", lead_id: opts.leadId ?? null, sent_by: opts.sentBy ?? null })));
    return { ok: false, error: "Email is not configured (RESEND_API_KEY)." };
  }
  try {
    const headers: Record<string, string> = {};
    if (opts.marketing && list.length === 1) {
      headers["List-Unsubscribe"] = `<${unsubscribeUrl(list[0]).replace("/unsubscribe?", "/api/unsubscribe?")}>`;
      headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
    }
    const { data, error } = await resend().emails.send({ from: FROM, to: list, replyTo: REPLY_TO, subject: mail.subject, html: mail.html, text: mail.text, headers, tags: [{ name: "template", value: mail.template.replace(/[^a-zA-Z0-9_-]/g, "_") }] });
    await log(list.map((e) => ({ to_email: e, template: mail.template, subject: mail.subject, resend_id: data?.id ?? null, status: error ? "failed" : "sent", error: error?.message ?? null, lead_id: opts.leadId ?? null, sent_by: opts.sentBy ?? null })));
    return error ? { ok: false, error: error.message } : { ok: true, id: data?.id };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await log(list.map((em) => ({ to_email: em, template: mail.template, subject: mail.subject, status: "failed", error: msg, lead_id: opts.leadId ?? null })));
    return { ok: false, error: msg };
  }
}

/** Personalised bulk send through Resend's batch API (100 per call). Skips anyone who unsubscribed. */
export async function sendBatch(items: { to: string; mail: Mail; leadId?: string | null }[], sentBy?: string | null, campaignId?: string | null): Promise<{ sent: number; failed: number; skipped: number }> {
  let sent = 0, failed = 0, skipped = 0;
  let unsubscribed = new Set<string>();
  if (dbConfigured()) {
    const rows = await q<{ email: string }>("select email from unsubscribes");
    unsubscribed = new Set(rows.map((r) => r.email.toLowerCase()));
  }
  const queue = items.filter((i) => (unsubscribed.has(i.to.toLowerCase()) ? (skipped++, false) : true));
  if (!emailConfigured()) return { sent: 0, failed: queue.length, skipped };
  for (let i = 0; i < queue.length; i += 100) {
    const chunk = queue.slice(i, i + 100);
    try {
      const { data, error } = await resend().batch.send(
        chunk.map((c) => ({
          from: FROM, to: [c.to], replyTo: REPLY_TO, subject: c.mail.subject, html: c.mail.html, text: c.mail.text,
          headers: { "List-Unsubscribe": `<${unsubscribeUrl(c.to).replace("/unsubscribe?", "/api/unsubscribe?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        })),
      );
      const ids = (data as { data?: { id: string }[] } | null)?.data ?? [];
      await log(chunk.map((c, k) => ({ to_email: c.to, template: c.mail.template, subject: c.mail.subject, resend_id: ids[k]?.id ?? null, status: error ? "failed" : "sent", error: error?.message ?? null, lead_id: c.leadId ?? null, sent_by: sentBy ?? null, campaign_id: campaignId ?? null })));
      if (error) failed += chunk.length; else sent += chunk.length;
    } catch {
      failed += chunk.length;
    }
  }
  return { sent, failed, skipped };
}
