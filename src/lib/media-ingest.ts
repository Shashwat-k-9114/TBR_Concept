import "server-only";
import sharp, { type Metadata, type Sharp } from "sharp";
import { randomUUID } from "node:crypto";
import { insert, jsonb } from "@/lib/db/sql";
import { putFile } from "@/lib/storage";

const WIDTHS = [480, 960, 1600, 2400];

export class IngestError extends Error { constructor(msg: string, public status: number) { super(msg); } }

/**
 * Optimise and store one image. Orients by EXIF, strips metadata (including GPS), then writes AVIF and WebP at
 * 480/960/1600/2400 px (never upscaled), a JPEG for social platforms and a 20 px blur placeholder. Returns the media row.
 */
export async function ingestImage(input: Buffer, o: { alt?: string; credit?: string | null; createdBy?: string | null; originalBytes?: number }) {
  let base: Sharp;
  let meta: Metadata;
  try {
    base = sharp(input, { failOn: "error", animated: false }).rotate();
    meta = await base.metadata();
  } catch {
    throw new IngestError("That file isn't a readable image.", 422);
  }
  const oriented = (meta.orientation ?? 1) >= 5;
  const W = (oriented ? meta.height : meta.width) ?? 0;
  const H = (oriented ? meta.width : meta.height) ?? 0;
  if (!W || !H) throw new IngestError("Couldn't read the image size.", 422);
  const d = new Date();
  const dir = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}`;
  const widths = [...new Set([...WIDTHS.filter((w) => w < W), Math.min(W, 2400)])].sort((a, b) => a - b);
  let stored = 0;
  const variants = await Promise.all(widths.map(async (w) => {
    const resized = base.clone().resize({ width: w, withoutEnlargement: true });
    const [avif, webp] = await Promise.all([
      resized.clone().avif({ quality: 62, effort: 4, chromaSubsampling: "4:2:0" }).toBuffer(),
      resized.clone().webp({ quality: 84, effort: 5, smartSubsample: true }).toBuffer(),
    ]);
    const [avifUrl, webpUrl] = await Promise.all([putFile(`${dir}/w${w}.avif`, avif, "image/avif"), putFile(`${dir}/w${w}.webp`, webp, "image/webp")]);
    stored += avif.length + webp.length;
    return { w, avif: avifUrl, webp: webpUrl };
  }));
  // A JPEG of the largest size for Instagram and other platforms that refuse AVIF/WebP.
  const top = Math.min(W, 2400);
  const jpeg = await base.clone().resize({ width: Math.min(top, 1440), withoutEnlargement: true }).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
  const jpegUrl = await putFile(`${dir}/social.jpg`, jpeg, "image/jpeg");
  stored += jpeg.length;
  const tiny = await base.clone().resize({ width: 20 }).webp({ quality: 40 }).toBuffer();
  const data = await insert<{ id: string }>("media", {
    path: dir, alt: (o.alt ?? "").slice(0, 300), width: top, height: Math.round((top / W) * H), variants: jsonb(variants), placeholder: `data:image/webp;base64,${tiny.toString("base64")}`,
    jpeg_url: jpegUrl, bytes_original: o.originalBytes ?? input.length, bytes_stored: stored, credit: o.credit || null, created_by: o.createdBy ?? null,
  });
  return { data, stored };
}
