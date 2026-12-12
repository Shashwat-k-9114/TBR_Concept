import { dbConfigured, q } from "@/lib/db/sql";
import { verifyUnsubscribe } from "@/lib/email/send";

/** RFC 8058 one-click unsubscribe (Gmail and Yahoo "Unsubscribe" button) posts here. */
export async function POST(req: Request) {
  const u = new URL(req.url);
  const e = u.searchParams.get("e") ?? "", s = u.searchParams.get("s") ?? "";
  if (dbConfigured() && verifyUnsubscribe(e, s)) await q("insert into unsubscribes (email, reason) values ($1, 'one-click') on conflict (email) do nothing", [e.toLowerCase()]);
  return new Response(null, { status: 204 });
}
