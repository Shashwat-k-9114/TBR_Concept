import { assertStaff } from "@/lib/auth";
import { storageConfigured } from "@/lib/storage";
import { IngestError, ingestImage } from "@/lib/media-ingest";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 4_400_000; // Vercel's request body cap is 4.5 MB; the browser pre-shrinks large photos.
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic", "image/heif", "image/gif"];

/**
 * Upload → optimise → store. Orients by EXIF, strips metadata (including GPS), then writes AVIF and WebP at
 * 480/960/1600/2400 px (never upscaled) plus a 20 px blur placeholder. Quality is tuned to be visually lossless:
 * AVIF q62 and WebP q84 at these sizes are indistinguishable from the source on screen at a fraction of the bytes.
 */
export async function POST(req: Request) {
  let me;
  try { me = await assertStaff("editor"); } catch { return Response.json({ error: "Not allowed" }, { status: 403 }); }
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file" }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "File too large after compression (max 4.4 MB)." }, { status: 413 });
  if (file.type && !TYPES.includes(file.type)) return Response.json({ error: `Unsupported type ${file.type}` }, { status: 415 });

  if (!storageConfigured()) return Response.json({ error: "Image storage isn't connected yet (BLOB_READ_WRITE_TOKEN)." }, { status: 503 });
  const input = Buffer.from(await file.arrayBuffer());
  try {
    const { data, stored } = await ingestImage(input, { alt: String(form?.get("alt") ?? ""), credit: String(form?.get("credit") ?? "") || null, createdBy: me.id, originalBytes: file.size });
    return Response.json({ media: data, saved: Math.max(0, 1 - stored / 2 / file.size) });
  } catch (e) {
    if (e instanceof IngestError) return Response.json({ error: e.message }, { status: e.status });
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
