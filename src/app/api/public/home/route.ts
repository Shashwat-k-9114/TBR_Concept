import { gallery, settings, socials } from "@/lib/db/public";

export const revalidate = 120;

/** Feed for the cinematic home's "From the room" band: featured gallery photos first, reels, and the Season 01 facts. */
export async function GET() {
  const [g, s, st] = await Promise.all([gallery(60), socials(12), settings()]);
  const ordered = [...g.filter((i) => i.featured), ...g.filter((i) => !i.featured)].slice(0, 9);
  return Response.json(
    { gallery: ordered, socials: s, season01: st.season01, announcement: st.announcement?.active ? st.announcement : null },
    { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } },
  );
}
