import html from "@/generated/home-html";
import { overrides } from "@/lib/site/copy";
import { applyCopy } from "@/lib/site/inject";

// The cinematic homepage with the team's edits applied. Cached and regenerated when the homepage copy is saved.
export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  const edits = await overrides("home");
  return new Response(Object.keys(edits).length ? applyCopy(html, edits) : html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate" },
  });
}
