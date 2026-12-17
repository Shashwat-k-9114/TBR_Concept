import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * WhatsApp Business Cloud API (Meta). Needs a WhatsApp Business Account, a registered number and a permanent
 * system-user token. Marketing outside the 24-hour customer-service window must use an approved template, and
 * only to people who opted in. Without credentials the console falls back to click-to-chat links.
 */
const V = process.env.WHATSAPP_API_VERSION ?? "v21.0";
const TOKEN = () => process.env.WHATSAPP_TOKEN ?? "";
const PHONE_ID = () => process.env.WHATSAPP_PHONE_NUMBER_ID ?? "";
const WABA_ID = () => process.env.WHATSAPP_WABA_ID ?? "";
export const whatsappConfigured = () => Boolean(TOKEN() && PHONE_ID());

export type WaTemplate = { name: string; language: string; status: string; category: string; body: string; vars: number };

async function graph(path: string, init?: RequestInit) {
  const r = await fetch(`https://graph.facebook.com/${V}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN()}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const j = (await r.json().catch(() => ({}))) as { error?: { message?: string; error_user_msg?: string } } & Record<string, unknown>;
  if (!r.ok) throw new Error(j.error?.error_user_msg ?? j.error?.message ?? `WhatsApp API ${r.status}`);
  return j;
}

export async function listTemplates(): Promise<WaTemplate[]> {
  if (!whatsappConfigured() || !WABA_ID()) return [];
  const j = (await graph(`${WABA_ID()}/message_templates?fields=name,language,status,category,components&limit=200`)) as { data?: { name: string; language: string; status: string; category: string; components: { type: string; text?: string }[] }[] };
  return (j.data ?? []).map((t) => {
    const body = t.components.find((c) => c.type === "BODY")?.text ?? "";
    return { name: t.name, language: t.language, status: t.status, category: t.category, body, vars: (body.match(/\{\{\d+\}\}/g) ?? []).length };
  });
}

export async function sendTemplate(to: string, name: string, lang: string, params: string[]): Promise<string> {
  const j = (await graph(`${PHONE_ID()}/messages`, {
    method: "POST",
    body: JSON.stringify({
      messaging_product: "whatsapp", to, type: "template",
      template: { name, language: { code: lang }, ...(params.length ? { components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text: text.slice(0, 1000) })) }] } : {}) },
    }),
  })) as { messages?: { id: string }[] };
  return j.messages?.[0]?.id ?? "";
}

export async function sendText(to: string, body: string): Promise<string> {
  const j = (await graph(`${PHONE_ID()}/messages`, { method: "POST", body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: body.slice(0, 4096), preview_url: true } }) })) as { messages?: { id: string }[] };
  return j.messages?.[0]?.id ?? "";
}

/** Meta signs webhook bodies with the app secret: X-Hub-Signature-256: sha256=<hex>. */
export function verifyMetaSignature(raw: string, header: string | null): boolean {
  const secret = process.env.META_APP_SECRET;
  if (!secret || !header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(raw).digest();
  const got = Buffer.from(header.slice(7), "hex");
  return got.length === expected.length && timingSafeEqual(got, expected);
}
