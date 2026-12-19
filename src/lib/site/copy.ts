import "server-only";
import { cache, createElement, Fragment, type ReactNode } from "react";
import { dbConfigured, q } from "@/lib/db/sql";

/** A page's text lookup: t("key", "default wording") returns the edited wording if the team changed it, otherwise the default. */
export type T = (key: string, def: string) => string;

/** Every edited value for one page or block, read once per request. Falls back to nothing (so: the defaults) if the database is unreachable. */
export const overrides = cache(async (page: string): Promise<Record<string, unknown>> => {
  if (!dbConfigured()) return {};
  try {
    const r = await q<{ value: Record<string, unknown> }>("select value from site_content where key = $1", [`page.${page}`]);
    return r[0]?.value ?? {};
  } catch (e) {
    console.error("[site copy]", (e as Error).message);
    return {};
  }
});

export async function copy(page: string): Promise<T> {
  const o = await overrides(page);
  return (key, def) => {
    const v = o[key];
    return typeof v === "string" && v.trim() ? v : def;
  };
}

/** Light formatting the team can type: *gold italic*, **bold**, and line breaks. Everything else is plain text. */
export function rich(s: string): ReactNode {
  const parts: ReactNode[] = [];
  s.split("\n").forEach((line, li) => {
    if (li) parts.push(createElement("br", { key: `br${li}` }));
    const re = /\*\*(.+?)\*\*|\*(.+?)\*/g;
    let last = 0, m: RegExpExecArray | null, i = 0;
    while ((m = re.exec(line))) {
      if (m.index > last) parts.push(line.slice(last, m.index));
      parts.push(m[1] !== undefined ? createElement("strong", { key: `s${li}-${i++}` }, m[1]) : createElement("em", { key: `e${li}-${i++}` }, m[2]));
      last = m.index + m[0].length;
    }
    if (last < line.length) parts.push(line.slice(last));
  });
  return createElement(Fragment, null, ...parts);
}
