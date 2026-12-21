import { brand } from "@/config/site";

/** Search results show about 155 to 160 characters of a description; longer ones get cut mid-word. */
export function metaDescription(s: string, max = 158): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const at = cut.lastIndexOf(" ");
  return `${(at > 100 ? cut.slice(0, at) : cut).replace(/[,;:.\s]+$/, "")}…`;
}

/** Titles over about 60 characters get cut in results; long ones drop the " · The Believing Room" suffix. */
export function pageTitle(t: string): string | { absolute: string } {
  return t.length + brand.name.length + 3 > 62 ? { absolute: t } : t;
}

/** The site-wide share card, for pages with no image of their own. */
export const defaultShareImage = { url: "/og.jpg", width: 1200, height: 630, alt: `${brand.name}: a live recruitment show. Students pitch on stage, companies decide in the room.` };
