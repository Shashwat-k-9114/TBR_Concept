import type { Metadata } from "next";
import { adminClient } from "@/lib/supa/admin";
import { serviceConfigured } from "@/lib/supa/config";
import { verifyUnsubscribe } from "@/lib/email/send";
import { LiquidButton } from "@/components/liquid/LiquidButton";
import { PageShell } from "@/components/layout/PageShell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

async function unsubscribe(f: FormData) {
  "use server";
  const e = String(f.get("e") ?? ""), s = String(f.get("s") ?? "");
  if (serviceConfigured() && verifyUnsubscribe(e, s)) await adminClient().from("unsubscribes").upsert({ email: e.toLowerCase(), reason: "link" });
}

export default async function Unsub({ searchParams }: { searchParams: Promise<{ e?: string; s?: string }> }) {
  const { e = "", s = "" } = await searchParams;
  const valid = verifyUnsubscribe(e, s);
  return (
    <PageShell eyebrow="Email preferences" title="Unsubscribe" lede={valid ? `Stop update emails to ${e}? You will still receive emails about anything you registered for.` : "This link isn't valid. Email connect@thebelievingroom.com and we'll remove you by hand."}>
      {valid && <form action={unsubscribe}><input type="hidden" name="e" value={e} /><input type="hidden" name="s" value={s} /><LiquidButton type="submit" variant="primary">Unsubscribe me</LiquidButton></form>}
    </PageShell>
  );
}
