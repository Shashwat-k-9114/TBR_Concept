import * as esbuild from "esbuild";
import { cpSync, rmSync, mkdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/assets", { recursive: true });
cpSync("public", "dist", { recursive: true, filter: (src) => !/public[\\/]fonts/.test(src) });
copyFileSync("index.html", "dist/index.html");

// Every file in /assets carries a content hash in its name, because /assets is cached
// for a year. A new deploy then always gets new URLs, and a browser can never pair a
// cached old script with new venue files.
const out = (meta, entry) => Object.keys(meta.outputs).find((f) => meta.outputs[f].entryPoint === entry).replace(/^dist\//, "");

const css = await esbuild.build({
  entryPoints: ["src/styles.css", "src/booth.css"], outdir: "dist/assets", entryNames: "[name]-[hash]",
  minify: true, bundle: true, external: ["../type/*", "../env/*"], metafile: true,
});
const stylesFile = out(css.metafile, "src/styles.css");
const boothFile = out(css.metafile, "src/booth.css");

const js = await esbuild.build({
  entryPoints: ["src/main.js"], bundle: true, splitting: true, format: "esm", outdir: "dist/assets",
  minify: true, target: ["es2020", "safari15"], legalComments: "none",
  entryNames: "[name]-[hash]", chunkNames: "[name]-[hash]",
  loader: { ".json": "json" }, metafile: true,
  define: { __BOOTH_CSS__: JSON.stringify("./" + boothFile.replace(/^assets\//, "")) },
});
const outs = js.metafile.outputs;
const mainFile = out(js.metafile, "src/main.js");

// Ask the browser for the 3D engine and the venue while it is still parsing the page,
// instead of discovering them one after another.
const exp = Object.keys(outs).find((f) => /experience-[^/]+\.js$/.test(f));
const chunks = new Set([exp, ...outs[exp].imports.filter((i) => i.kind === "import-statement").map((i) => i.path)]);
const hints = [
  ...[...chunks].map((f) => `<link rel="modulepreload" href="${f.replace(/^dist\//, "")}">`),
  `<link rel="preload" href="venue/venue.gltf" as="fetch" crossorigin="anonymous">`,
  `<link rel="preload" href="venue/venue.bin" as="fetch" crossorigin="anonymous">`,
  `<link rel="preload" href="logo/emblem.webp" as="image">`,
  // the poster still is the first thing anyone sees, so it outranks everything but the CSS
  `<link rel="preload" href="env/poster-960.webp" as="image" type="image/webp" fetchpriority="high" media="(max-width: 760px)">`,
  `<link rel="preload" href="env/poster.webp" as="image" type="image/webp" fetchpriority="high" media="(min-width: 761px)">`,
].join("\n");

let html = readFileSync("dist/index.html", "utf8");
for (const [from, to] of [["assets/main.js", mainFile], ["assets/styles.css", stylesFile]]) {
  if (!html.includes(from)) throw new Error(`index.html no longer references ${from}`);
  html = html.split(`"${from}"`).join(`"${to}"`);
}
html = html.replace("</head>", `${hints}\n</head>`);
writeFileSync("dist/index.html", html);
console.log("built", mainFile, stylesFile, boothFile);
