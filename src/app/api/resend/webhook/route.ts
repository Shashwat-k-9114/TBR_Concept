import { createHmac, timingSafeEqual } from "node:crypto";
import { dbConfigured, q } from "@/lib/db/sql";

export const runtime = "nodejs";

/** Verifies a Svix-signed Resend webhook (whsec_… secret), rejecting anything older than five minutes. */
function verify(body: string, h: Headers): boolean {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  const id = h.get("svix-id"), ts = h.get("svix-timestamp"), sigs = h.get("svix-signature");
  if (!secret || !id || !ts || !sigs) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest();
  return sigs.split(" ").some((s) => {
    const b = Buffer.from(s.split(",")[1] ?? "", "base64");
    return b.length === expected.length && timingSafeEqual(b, expected);
  });
}

const STATUS: Record<string, string> = {
  "email.sent": "sent", "email.delivered": "delivered", "email.delivery_delayed": "delayed", "email.bounced": "bounced",
  "email.complained": "complained", "email.opened": "opened", "email.clicked": "clicked", "email.failed": "failed",
};

export async function POST(req: Request) {
  const body = await req.text();
  if (!verify(body, req.headers)) return new Response("Invalid signature", { status: 401 });
  if (!dbConfigured()) return new Response(null, { status: 204 });
  const evt = JSON.parse(body) as { type: string; data: { email_id?: string; to?: string[] } };
  const status = STATUS[evt.type];
  // Opens and clicks never overwrite a bounce or complaint.
  if (status && evt.data.email_id) await q("update email_log set status = $1 where resend_id = $2 and status not in ('bounced', 'complained')", [status, evt.data.email_id]);
  if ((evt.type === "email.bounced" || evt.type === "email.complained") && evt.data.to?.length) {
    for (const e of evt.data.to) await q("insert into unsubscribes (email, reason) values ($1, $2) on conflict (email) do nothing", [e.toLowerCase(), evt.type.replace("email.", "")]);
  }
  return new Response(null, { status: 204 });
}
