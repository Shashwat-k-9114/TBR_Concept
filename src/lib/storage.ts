import "server-only";
import { del, put } from "@vercel/blob";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Media storage. Production uses Vercel Blob (public, CDN-cached, immutable URLs).
 * In local development without a Blob token, files go to public/uploads so the CMS can be tried offline.
 */
const localOk = () => process.env.NODE_ENV !== "production" || (process.env.STORAGE_LOCAL === "1" && !process.env.VERCEL);
export const storageConfigured = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN) || localOk();

export async function putFile(key: string, body: Buffer, contentType: string): Promise<string> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const r = await put(`media/${key}`, body, { access: "public", contentType, addRandomSuffix: false, allowOverwrite: false, cacheControlMaxAge: 31536000 });
    return r.url;
  }
  if (!localOk()) throw new Error("Image storage isn't connected (BLOB_READ_WRITE_TOKEN).");
  const file = path.join(process.cwd(), "public", "uploads", key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
  return `/uploads/${key}`;
}

export async function removeFiles(urls: string[]): Promise<void> {
  if (!urls.length) return;
  if (process.env.BLOB_READ_WRITE_TOKEN) { await del(urls.filter((u) => u.startsWith("https://"))); return; }
  await Promise.allSettled(urls.filter((u) => u.startsWith("/uploads/")).map((u) => unlink(path.join(process.cwd(), "public", u))));
}
