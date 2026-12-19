import { describe, expect, it } from "vitest";
import { applyCopy, richHtml } from "@/lib/site/inject";
import registry from "@/generated/site-registry.json";

const html = `<main><section id="about"><h2 data-cms="about.h21" class="split-words">Not a job board. <em>A stage.</em></h2>
<p data-cms="about.p1">Old <b>text</b></p><div><div data-cms="x.div1">a<div>nested</div>b</div></div>
<a data-cms="footer.a1" href="https://old.example" target="_blank">Old link</a></section></main>`;

describe("homepage copy injection", () => {
  it("formats stars, escapes HTML and keeps line breaks", () => {
    expect(richHtml("Not a job board. *A stage.*")).toBe("Not a job board. <em>A stage.</em>");
    expect(richHtml("**Bold** <script>")).toBe("<strong>Bold</strong> &lt;script&gt;");
    expect(richHtml("one\ntwo")).toBe("one<br>two");
  });
  it("replaces only edited elements, keeping attributes", () => {
    const out = applyCopy(html, { "about.h21": "Not a CV pile. *A spotlight.*" });
    expect(out).toContain('<h2 data-cms="about.h21" class="split-words">Not a CV pile. <em>A spotlight.</em></h2>');
    expect(out).toContain("Old <b>text</b>");
  });
  it("handles nested elements of the same name", () => {
    expect(applyCopy(html, { "x.div1": "new" })).toContain('<div data-cms="x.div1">new</div></div>');
  });
  it("changes link targets only to safe URLs", () => {
    expect(applyCopy(html, { "footer.a1@href": "https://new.example/x" })).toContain('href="https://new.example/x"');
    expect(applyCopy(html, { "footer.a1@href": "javascript:alert(1)" })).toContain('href="https://old.example"');
  });
  it("ignores unknown keys and empty values", () => {
    expect(applyCopy(html, { "nope.p1": "x", "about.p1": "  " })).toBe(html);
  });
});

describe("site registry", () => {
  const pages = registry as { id: string; fields: { key: string; default: string }[] }[];
  it("covers the homepage and the main pages", () => {
    for (const id of ["home", "site", "about", "for-recruiters", "for-colleges", "sponsors", "contact"]) expect(pages.find((p) => p.id === id)?.fields.length).toBeGreaterThan(3);
  });
  it("has unique keys with real default wording on every page", () => {
    for (const p of pages) {
      expect(new Set(p.fields.map((f) => f.key)).size).toBe(p.fields.length);
      for (const f of p.fields) expect(f.default.trim().length).toBeGreaterThan(0);
    }
  });
});
