import { createHash, timingSafeEqual } from "node:crypto";
import { one, insert } from "@/lib/db/sql";
import { storageConfigured } from "@/lib/storage";
import { IngestError, ingestImage } from "@/lib/media-ingest";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * TEMPORARY (Dec 2026): one-off import of the Season 01 show photos from the team's Drive, which are too large for
 * the Drive connector. Locked by a one-time token whose SHA-256 is below. Remove this route after the import.
 */
const TOKEN_SHA256 = "8c949ed73f7f4634a47393b7c27307d715d8cb39380b14812a295ed9fd62c827";
const cors = { "access-control-allow-origin": "*" };

export async function POST(req: Request) {
  const t = new URL(req.url).searchParams.get("t") ?? "";
  const got = createHash("sha256").update(t).digest();
  if (!timingSafeEqual(got, Buffer.from(TOKEN_SHA256, "hex"))) return Response.json({ error: "Not allowed" }, { status: 403, headers: cors });
  if (!storageConfigured()) return Response.json({ error: "Storage not configured" }, { status: 503, headers: cors });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const name = String(form?.get("name") ?? "").slice(0, 60);
  if (!(file instanceof File) || file.size > 4_400_000) return Response.json({ error: "Bad file" }, { status: 400, headers: cors });
  const tag = `s01-show:${name}`;
  if (await one("select 1 from media where credit = $1", [tag])) return Response.json({ skipped: name }, { headers: cors });
  try {
    const { data } = await ingestImage(Buffer.from(await file.arrayBuffer()), { alt: "A moment from The Believing Room Season 01 show at BIT Noida, 1 November 2026", credit: tag, originalBytes: file.size });
    const n = Number(form?.get("i") ?? 0);
    await insert("gallery_items", {
      media_id: data.id, caption: "Season 01, show day at BIT Noida", album: "Season 01", consent_ok: true, published: true, featured: n < 4, sort: -100 + n,
      event_id: (await one<{ id: string }>("select id from events where slug = 'season-01'"))?.id ?? null,
    });
    return Response.json({ ok: name }, { headers: cors });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: e instanceof IngestError ? e.status : 500, headers: cors });
  }
}
