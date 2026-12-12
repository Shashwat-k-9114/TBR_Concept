import sharp, { type Metadata, type Sharp } from "sharp";
import { randomUUID } from "node:crypto";
import { assertStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { SUPABASE_URL } from "@/lib/supa/config";

export const runtime = "nodejs";
export const maxDuration = 60;

const WIDTHS = [480, 960, 1600, 2400];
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

  const input = Buffer.from(await file.arrayBuffer());
  let base: Sharp;
  let meta: Metadata;
  try {
    base = sharp(input, { failOn: "error", animated: false }).rotate();
    meta = await base.metadata();
  } catch {
    return Response.json({ error: "That file isn't a readable image." }, { status: 422 });
  }
  const oriented = (meta.orientation ?? 1) >= 5;
  const W = (oriented ? meta.height : meta.width) ?? 0;
  const H = (oriented ? meta.width : meta.height) ?? 0;
  if (!W || !H) return Response.json({ error: "Couldn't read the image size." }, { status: 422 });

  const sb = await serverClient();
  const d = new Date();
  const dir = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}`;
  const widths = [...new Set([...WIDTHS.filter((w) => w < W), Math.min(W, 2400)])].sort((a, b) => a - b);
  const pub = (p: string) => `${SUPABASE_URL}/storage/v1/object/public/media/${p}`;
  let stored = 0;

  try {
    const variants = await Promise.all(widths.map(async (w) => {
      const resized = base.clone().resize({ width: w, withoutEnlargement: true });
      const [avif, webp] = await Promise.all([
        resized.clone().avif({ quality: 62, effort: 4, chromaSubsampling: "4:2:0" }).toBuffer(),
        resized.clone().webp({ quality: 84, effort: 5, smartSubsample: true }).toBuffer(),
      ]);
      const up = async (name: string, buf: Buffer, type: string) => {
        const { error } = await sb.storage.from("media").upload(`${dir}/${name}`, buf, { contentType: type, cacheControl: "31536000", upsert: false });
        if (error) throw new Error(error.message);
        stored += buf.length;
      };
      await Promise.all([up(`w${w}.avif`, avif, "image/avif"), up(`w${w}.webp`, webp, "image/webp")]);
      return { w, avif: pub(`${dir}/w${w}.avif`), webp: pub(`${dir}/w${w}.webp`) };
    }));
    const tiny = await base.clone().resize({ width: 20 }).webp({ quality: 40 }).toBuffer();
    const alt = String(form?.get("alt") ?? "").slice(0, 300);
    const { data, error } = await sb.from("media").insert({
      path: dir, alt, width: Math.min(W, 2400), height: Math.round((Math.min(W, 2400) / W) * H), variants, placeholder: `data:image/webp;base64,${tiny.toString("base64")}`,
      bytes_original: file.size, bytes_stored: stored, credit: String(form?.get("credit") ?? "") || null, created_by: me.id,
    }).select("*").single();
    if (error) throw new Error(error.message);
    return Response.json({ media: data, saved: Math.max(0, 1 - stored / 2 / file.size) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
