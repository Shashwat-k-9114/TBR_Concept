import { adminClient } from "@/lib/supa/admin";
import { serviceConfigured } from "@/lib/supa/config";
import { verifyUnsubscribe } from "@/lib/email/send";

/** RFC 8058 one-click unsubscribe (Gmail and Yahoo "Unsubscribe" button) posts here. */
export async function POST(req: Request) {
  const u = new URL(req.url);
  const e = u.searchParams.get("e") ?? "", s = u.searchParams.get("s") ?? "";
  if (serviceConfigured() && verifyUnsubscribe(e, s)) await adminClient().from("unsubscribes").upsert({ email: e.toLowerCase(), reason: "one-click" });
  return new Response(null, { status: 204 });
}
