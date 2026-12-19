import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Site copy never uses an em dash. This also catches the HTML entity and the JS escape for it. */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css|md)$/.test(f) ? [p] : [];
  });
}

describe("copy", () => {
  it("has no em dashes in source", () => {
    const bad = walk("src").filter((f) => /—|&mdash;|\\u2014/i.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});

describe("journal", () => {
  it("migration is generated from the current article files", async () => {
    const { execFileSync } = await import("node:child_process");
    const before = readFileSync("db/migrations/0007_journal.sql", "utf8");
    execFileSync("node", ["scripts/journal-sql.mjs"]);
    expect(readFileSync("db/migrations/0007_journal.sql", "utf8")).toBe(before);
  });
  it("articles have the fields the blog needs and no en or em dashes", () => {
    for (const f of readdirSync("src/content/journal")) {
      const s = readFileSync(join("src/content/journal", f), "utf8");
      for (const k of ["slug:", "title:", "excerpt:", "tags:", "seo_title:", "seo_description:", "faq:"]) expect(s, `${f} ${k}`).toContain(k);
      expect(/[—–]/.test(s), f).toBe(false);
    }
  });
});
