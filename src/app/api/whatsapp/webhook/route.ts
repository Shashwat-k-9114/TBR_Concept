import { dbConfigured, one, q } from "@/lib/db/sql";
import { verifyMetaSignature } from "@/lib/whatsapp";

export const runtime = "nodejs";

/** Meta's one-time subscription check. */
export function GET(req: Request) {
  const u = new URL(req.url);
  const ok = u.searchParams.get("hub.mode") === "subscribe" && process.env.WHATSAPP_VERIFY_TOKEN && u.searchParams.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN;
  return ok ? new Response(u.searchParams.get("hub.challenge") ?? "") : new Response("Forbidden", { status: 403 });
}

type Change = { value: { messages?: { from: string; id: string; type: string; text?: { body: string }; button?: { text: string }; interactive?: { button_reply?: { title: string } } }[]; contacts?: { profile?: { name?: string }; wa_id: string }[]; statuses?: { id: string; status: string; errors?: { title?: string; message?: string }[] }[] } };

/** Delivery receipts and inbound messages. STOP / UNSUBSCRIBE removes the WhatsApp opt-in. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"))) return new Response("Invalid signature", { status: 401 });
  if (!dbConfigured()) return new Response(null, { status: 200 });
  const payload = JSON.parse(raw) as { entry?: { changes?: Change[] }[] };
  for (const entry of payload.entry ?? []) for (const ch of entry.changes ?? []) {
    const v = ch.value;
    for (const s of v.statuses ?? []) {
      // Never move backwards: read beats delivered beats sent.
      await q(`update wa_messages set status = $1, error = coalesce($2, error)
               where wa_id = $3 and not (status = 'read' and $1 in ('sent', 'delivered')) and not (status = 'delivered' and $1 = 'sent')`, [s.status, s.errors?.[0]?.message ?? s.errors?.[0]?.title ?? null, s.id]);
    }
    for (const m of v.messages ?? []) {
      const body = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? `[${m.type}]`;
      const lead = await one<{ id: string }>("select id from leads where right(regexp_replace(coalesce(phone, ''), '\\D', '', 'g'), 10) = right($1, 10) order by updated_at desc limit 1", [m.from]);
      await q("insert into wa_messages (direction, phone, lead_id, body, wa_id, status) values ('in', $1, $2, $3, $4, 'received') on conflict (wa_id) do nothing", [m.from, lead?.id ?? null, body.slice(0, 4000), m.id]);
      if (lead) {
        await q("insert into activities (lead_id, kind, body) values ($1, 'system', $2)", [lead.id, `WhatsApp from them: ${body.slice(0, 200)}`]);
        if (/^\s*(stop|unsubscribe|band karo)\s*$/i.test(body)) await q("update leads set whatsapp_optin = false where id = $1", [lead.id]);
      }
    }
  }
  return new Response(null, { status: 200 });
}
