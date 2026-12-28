// Packs the baked venue for the web: the same steps as pack.sh (dedup, prune, 1024px WebP textures, meshopt),
// writing public/venue/venue.gltf + venue.bin + venue/t*.webp, plus venue/lm.json with the bake's scales.
// Needs: npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
// Run:   node pack-venue.mjs /tmp/bake/venue-lm.glb /tmp/bake/lm-meta.json ../public/venue
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, textureCompress, meshopt, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const [, , src, metaPath, outDir, gainsPath] = process.argv;
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(src);
await doc.transform(
  dedup(), prune(), weld(),
  textureCompress({ encoder: sharp, targetFormat: "webp", resize: [1024, 1024], quality: 78 }),
  // baked light needs 8 bits a channel (it is stored as a square root); normals are fine at 8 bits too
  meshopt({ encoder: MeshoptEncoder, level: "medium", quantizeGeneric: 8, quantizeNormal: 8 }),
);
let i = 0;
for (const t of doc.getRoot().listTextures()) t.setURI(`venue/t${i++}.webp`);
doc.getRoot().listBuffers().forEach((b) => b.setURI("venue.bin"));
fs.mkdirSync(path.join(outDir, "venue"), { recursive: true });
for (const f of fs.readdirSync(path.join(outDir, "venue"))) fs.rmSync(path.join(outDir, "venue", f));
await io.write(path.join(outDir, "venue.gltf"), doc);
const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
const gains = gainsPath && fs.existsSync(gainsPath) ? JSON.parse(fs.readFileSync(gainsPath, "utf8")) : {};
const lm = { scale: Object.fromEntries(Object.entries(meta).map(([k, v]) => [k, v.scale])), gain: gains.gain ?? {}, env: gains.env ?? 1 };
fs.writeFileSync(path.join(outDir, "lm.json"), JSON.stringify(lm));
const size = (p) => fs.statSync(p).size;
const tex = fs.readdirSync(path.join(outDir, "venue")).reduce((a, f) => a + size(path.join(outDir, "venue", f)), 0);
console.log(`wrote venue.gltf (${size(path.join(outDir, "venue.gltf")) >> 10} KB), venue.bin (${size(path.join(outDir, "venue.bin")) >> 10} KB), ${i} textures (${tex >> 10} KB), lm.json`);
