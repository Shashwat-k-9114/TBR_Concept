// Builds the list of editable public-site text for the admin (src/generated/site-registry.json)
// and embeds the cinematic homepage (src/generated/home-html.ts) so the server can swap in edited copy.
// Runs before every build; the outputs are also committed so type-checking works without it.
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&rsquo;/g, "’").replace(/&middot;/g, "·").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

const LABEL = {
  home: "Homepage", about: "About (Our belief)", "how-it-works": "How it works", "for-recruiters": "For recruiters", "for-colleges": "For colleges",
  sponsors: "Sponsors", stories: "Stories", "the-show": "The show", industries: "Industries", industry: "Industry pages", episodes: "Episodes page",
  partners: "Partners", contact: "Contact", podcast: "Podcast", events: "Events page", links: "Link in bio", site: "Site-wide: footer, email, social links",
};
const pages = new Map();
const add = (id, path, field) => {
  if (!pages.has(id)) pages.set(id, { id, label: LABEL[id] ?? id, paths: new Set(), fields: [], keys: new Set() });
  const p = pages.get(id);
  if (path) p.paths.add(path);
  if (!p.keys.has(field.key)) { p.keys.add(field.key); p.fields.push(field); }
};

// 1. React pages: t("key", "default") after const t = await copy("id")
const files = [...walk(join(ROOT, "src/app")).filter((f) => f.endsWith("page.tsx")), join(ROOT, "src/components/layout/Footer.tsx")];
for (const f of files) {
  const s = readFileSync(f, "utf8");
  const ids = [...s.matchAll(/await copy\("([a-z0-9-]+)"\)/g)].map((m) => m[1]);
  if (!ids.length) continue;
  const rel = relative(join(ROOT, "src/app"), f);
  const path = f.endsWith("Footer.tsx") ? "layout" : "/" + rel.replace(/(^|\/)page\.tsx$/, "").replace(/\[[^\]]+\]/g, "*");
  // Which copy() a t() belongs to: the nearest preceding "const <name> = await copy(...)"
  const binds = [...s.matchAll(/const (\w+) = await copy\("([a-z0-9-]+)"\)/g)].map((m) => ({ at: m.index, name: m[1], id: m[2] }));
  for (const m of s.matchAll(/\b(\w+)\(\s*"([a-z0-9][a-z0-9-]*)"\s*,\s*("(?:[^"\\]|\\.)*")\s*\)/g)) {
    const fn = m[1];
    const owner = binds.filter((b) => b.name === fn).pop() ?? (fn === "t" ? binds.find((b) => b.name === "t") : null);
    if (!owner) continue;
    const def = JSON.parse(m[3]);
    const rich = s.slice(Math.max(0, m.index - 6), m.index).includes("rich(");
    add(owner.id, owner.id === "site" ? null : path, { key: m[2], default: def, type: def.length > 90 ? "long" : "text", rich });
  }
}
// 2. Site-wide details from config/site.ts
const cfg = readFileSync(join(ROOT, "src/config/site.ts"), "utf8");
const grab = (re) => cfg.match(re)?.[1] ?? "";
add("site", "layout", { key: "contact-email", default: grab(/contactEmail:\s*"([^"]+)"/), type: "text", label: "Contact email (footer, contact and link pages)" });
add("site", "layout", { key: "tagline", default: grab(/tagline:\s*"([^"]+)"/), type: "text", label: "Tagline in the footer" });
for (const k of ["youtube", "instagram", "linkedin", "x", "facebook", "reddit"]) add("site", "layout", { key: `social-${k}`, default: grab(new RegExp(`\\b${k}:\\s*"([^"]+)"`)), type: "url", label: `${k === "x" ? "X" : k[0].toUpperCase() + k.slice(1)} link` });

// 3. Cinematic homepage: every element tagged data-cms
const html = readFileSync(join(ROOT, "public/home.html"), "utf8");
const slates = [...html.matchAll(/<section[^>]*\bid="([^"]+)"[^>]*?(?:data-slate="([^"]*)")?[^>]*>/g)].map((m) => ({ at: m.index, id: m[1], slate: (m[0].match(/data-slate="([^"]*)"/) ?? [])[1] }));
for (const m of html.matchAll(/<([a-z0-9]+)\s[^>]*?data-cms="([^"]+)"[^>]*>/g)) {
  const tag = m[1], key = m[2], open = m.index + m[0].length;
  // matching close, counting nested same-name tags
  let depth = 1, i = open;
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "g"); re.lastIndex = open;
  let c;
  while ((c = re.exec(html))) { depth += c[1] ? -1 : 1; if (!depth) { i = c.index; break; } }
  const inner = html.slice(open, i);
  const text = decode(inner.replace(/<br\s*\/?>/g, "\n").replace(/<(strong|b)\b[^>]*>(.*?)<\/\1>/gs, "**$2**").replace(/<(em|i)\b[^>]*>(.*?)<\/\1>/gs, "*$2*").replace(/<[^>]+>/g, "")).replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  const sec = slates.filter((s) => s.at < m.index).pop();
  const href = tag === "a" ? (m[0].match(/\shref="([^"]*)"/) ?? [])[1] : undefined;
  add("home", "/", { key, default: text, type: /^h[1-3]$/.test(tag) ? "text" : text.length > 90 ? "long" : "text", rich: /^h[1-3]$/.test(tag) || /\*/.test(text), section: key.startsWith("footer") ? "Footer" : sec?.slate || sec?.id || "Page", tag, ...(href && !href.startsWith("#") ? { href } : {}) });
}

const order = ["home", "site", "about", "how-it-works", "the-show", "for-recruiters", "for-colleges", "sponsors", "partners", "events", "episodes", "podcast", "stories", "industries", "industry", "contact", "links"];
const out = [...pages.values()].sort((a, b) => (order.indexOf(a.id) + 99) % 99 - (order.indexOf(b.id) + 99) % 99).map(({ keys, paths, ...p }) => ({ ...p, paths: [...paths] }));
mkdirSync(join(ROOT, "src/generated"), { recursive: true });
writeFileSync(join(ROOT, "src/generated/site-registry.json"), JSON.stringify(out, null, 1) + "\n");
writeFileSync(join(ROOT, "src/generated/home-html.ts"), `// Generated by scripts/site-registry.mjs from public/home.html. Do not edit.\nconst html: string = ${JSON.stringify(html)};\nexport default html;\n`);
console.log("site registry:", out.map((p) => `${p.id}(${p.fields.length})`).join(" "));
