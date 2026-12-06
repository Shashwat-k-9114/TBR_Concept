import * as esbuild from "esbuild";
import { cpSync, rmSync, mkdirSync, copyFileSync } from "node:fs";
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/assets", { recursive: true });
cpSync("public", "dist", { recursive: true, filter: (src) => !/public[\\/]fonts/.test(src) });
copyFileSync("index.html", "dist/index.html");
await esbuild.build({
  entryPoints: ["src/main.js"], bundle: true, splitting: true, format: "esm", outdir: "dist/assets",
  minify: true, target: ["es2020", "safari15"], legalComments: "none", chunkNames: "[name]-[hash]",
  loader: { ".json": "json" },
});
await esbuild.build({ entryPoints: ["src/styles.css", "src/booth.css"], outdir: "dist/assets", minify: true, bundle: true, external: ["../type/*", "../env/*"] });
console.log("built");
