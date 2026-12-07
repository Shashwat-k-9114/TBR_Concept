import * as esbuild from "esbuild";
import { cpSync, rmSync, mkdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/assets", { recursive: true });
cpSync("public", "dist", { recursive: true, filter: (src) => !/public[\\/]fonts/.test(src) });
copyFileSync("index.html", "dist/index.html");
const js = await esbuild.build({
  entryPoints: ["src/main.js"], bundle: true, splitting: true, format: "esm", outdir: "dist/assets",
  minify: true, target: ["es2020", "safari15"], legalComments: "none", chunkNames: "[name]-[hash]",
  loader: { ".json": "json" }, metafile: true,
});
// Ask the browser for the 3D engine and the venue while it is still parsing the page,
// instead of discovering them one after another.
const outs = js.metafile.outputs;
const exp = Object.keys(outs).find((f) => /experience-[^/]+\.js$/.test(f));
const chunks = new Set([exp, ...outs[exp].imports.filter((i) => i.kind === "import-statement").map((i) => i.path)]);
const hints = [
  ...[...chunks].map((f) => `<link rel="modulepreload" href="${f.replace(/^dist\//, "")}">`),
  `<link rel="preload" href="venue/venue.gltf" as="fetch" crossorigin="anonymous">`,
  `<link rel="preload" href="venue/venue.bin" as="fetch" crossorigin="anonymous">`,
  `<link rel="preload" href="logo/emblem.webp" as="image">`,
].join("\n");
const html = readFileSync("dist/index.html", "utf8").replace("</head>", `${hints}\n</head>`);
writeFileSync("dist/index.html", html);
await esbuild.build({ entryPoints: ["src/styles.css", "src/booth.css"], outdir: "dist/assets", minify: true, bundle: true, external: ["../type/*", "../env/*"] });
console.log("built");
