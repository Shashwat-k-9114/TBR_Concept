import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dbConfigured, one } from "@/lib/db/sql";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your ticket", robots: { index: false, follow: false } };

/** What a scanned QR opens on a guest's phone: their pass. Staff scan the same QR in the console to check them in. */
export default async function Ticket({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.replace(/[^a-f0-9]/gi, "");
  if (!dbConfigured() || code.length < 16) notFound();
  const r = await one<{ full_name: string; org_name: string | null; kind: string; status: string; ref: string; title: string; starts_at: string | null; venue: string | null; city: string | null }>(
    "select r.full_name, r.org_name, r.kind, r.status, r.ref, e.title, e.starts_at, e.venue, e.city from registrations r join events e on e.id = r.event_id where r.ticket_code = $1", [code.toLowerCase()]);
  if (!r) notFound();
  const ev = r;
  const ok = r.status === "approved" || r.status === "checked_in";
  return (
    <section data-theme="dark" className="grid min-h-[100svh] place-items-center bg-[#160f1c] px-5 py-28">
      <div className="w-full max-w-sm overflow-hidden rounded-[1.6rem] border border-[#cbae76]/40 bg-[#211828] text-center shadow-[0_40px_80px_-40px_rgba(0,0,0,.9)]">
        <div className="border-b border-dashed border-[#cbae76]/40 p-7">
          <p className="eyebrow">The Believing Room</p>
          <h1 className="display mt-3 text-3xl">{ev.title}</h1>
          {ev.starts_at && <p className="mt-2 text-[var(--fg-dim)]">{new Date(ev.starts_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full", timeStyle: "short" })}</p>}
          <p className="text-[var(--fg-dim)]">{[ev.venue, ev.city].filter(Boolean).join(", ")}</p>
        </div>
        <div className="p-7">
          {ok ? <img src={`/api/ticket/${code}/qr`} width={220} height={220} alt="Entry QR code" className="mx-auto rounded-xl" /> : <p className="text-[var(--fg-dim)]">This pass is {r.status.replace("_", " ")}.</p>}
          <p className="display mt-5 text-2xl">{r.full_name}</p>
          <p className="text-[var(--fg-dim)]">{r.org_name}</p>
          <p className="eyebrow mt-4">{r.kind.replace("_", " ")} · {r.ref}{r.status === "checked_in" ? " · checked in" : ""}</p>
        </div>
      </div>
    </section>
  );
}
