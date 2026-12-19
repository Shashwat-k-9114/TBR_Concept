import data from "@/generated/site-registry.json";

export type SiteField = { key: string; default: string; type: "text" | "long" | "url"; rich?: boolean; label?: string; section?: string; tag?: string; href?: string };
export type SitePage = { id: string; label: string; paths: string[]; fields: SiteField[] };

/** Every editable piece of public-site text, generated from the code and the homepage by scripts/site-registry.mjs. */
export const SITE_PAGES = data as SitePage[];
export const sitePage = (id: string) => SITE_PAGES.find((p) => p.id === id) ?? null;
