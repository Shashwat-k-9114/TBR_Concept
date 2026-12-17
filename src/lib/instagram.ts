import "server-only";

/**
 * Instagram Graph API content publishing (Business or Creator account linked to a Facebook Page).
 * Images must be JPEG and publicly reachable; reels need an MP4 URL and finish processing before publishing.
 */
const V = process.env.WHATSAPP_API_VERSION ?? "v21.0";
const TOKEN = () => process.env.INSTAGRAM_TOKEN ?? "";
const USER = () => process.env.INSTAGRAM_USER_ID ?? "";
export const instagramConfigured = () => Boolean(TOKEN() && USER());

async function call(path: string, params: Record<string, string>, method: "GET" | "POST" = "POST") {
  const u = new URL(`https://graph.facebook.com/${V}/${path}`);
  const body = new URLSearchParams({ ...params, access_token: TOKEN() });
  const r = method === "GET" ? await fetch(`${u}?${body}`, { cache: "no-store" }) : await fetch(u, { method, body, cache: "no-store" });
  const j = (await r.json().catch(() => ({}))) as { id?: string; status_code?: string; permalink?: string; error?: { message?: string; error_user_msg?: string } };
  if (!r.ok) throw new Error(j.error?.error_user_msg ?? j.error?.message ?? `Instagram API ${r.status}`);
  return j;
}

async function waitReady(creationId: string) {
  for (let i = 0; i < 20; i++) {
    const s = await call(creationId, { fields: "status_code" }, "GET");
    if (s.status_code === "FINISHED") return;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram couldn't process the media (${s.status_code}).`);
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error("Instagram is still processing the video. Try publishing again in a minute.");
}

/** Publishes a single image, a carousel of images, or a reel. Returns the post id and permalink. */
export async function publishInstagram(opts: { caption: string; images: string[]; videoUrl?: string | null }): Promise<{ id: string; permalink?: string }> {
  let creation: string;
  if (opts.videoUrl) {
    creation = (await call(`${USER()}/media`, { media_type: "REELS", video_url: opts.videoUrl, caption: opts.caption, share_to_feed: "true" })).id!;
    await waitReady(creation);
  } else if (opts.images.length > 1) {
    const children: string[] = [];
    for (const image_url of opts.images.slice(0, 10)) children.push((await call(`${USER()}/media`, { image_url, is_carousel_item: "true" })).id!);
    creation = (await call(`${USER()}/media`, { media_type: "CAROUSEL", children: children.join(","), caption: opts.caption })).id!;
    await waitReady(creation);
  } else if (opts.images.length === 1) {
    creation = (await call(`${USER()}/media`, { image_url: opts.images[0], caption: opts.caption })).id!;
  } else {
    throw new Error("Add an image or a video before publishing to Instagram.");
  }
  const post = await call(`${USER()}/media_publish`, { creation_id: creation });
  const info = await call(post.id!, { fields: "permalink" }, "GET").catch(() => ({ permalink: undefined }));
  return { id: post.id!, permalink: info.permalink };
}
