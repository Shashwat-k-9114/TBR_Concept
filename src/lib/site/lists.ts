import "server-only";
import { cache } from "react";
import { dbConfigured, q } from "@/lib/db/sql";
import type { Episode, Panelist } from "@/lib/content";

/** Lists the team manages in the admin (Website → Episodes / Panelists), stored as JSON in site_content. */
type StoredEpisode = Omit<Episode, "releaseDate"> & { releaseDate: string | null; published?: boolean };

const read = cache(async (key: string): Promise<unknown[] | null> => {
  if (!dbConfigured()) return null;
  try {
    const r = await q<{ value: unknown }>("select value from site_content where key = $1", [key]);
    return Array.isArray(r[0]?.value) ? (r[0].value as unknown[]) : null;
  } catch (e) {
    console.error("[site lists]", (e as Error).message);
    return null;
  }
});

export async function storedEpisodes(all = false): Promise<StoredEpisode[]> {
  const v = (await read("list.episodes")) as StoredEpisode[] | null;
  return (v ?? []).filter((e) => all || e.published !== false);
}
export async function storedPanelists(): Promise<Panelist[]> {
  return ((await read("list.panelists")) as Panelist[] | null) ?? [];
}
export const toEpisode = (e: StoredEpisode): Episode => ({ ...e, releaseDate: e.releaseDate ? new Date(e.releaseDate) : null });
