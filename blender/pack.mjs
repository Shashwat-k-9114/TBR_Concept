// d.glb -> meshopt-compressed glTF as .json (bin embedded) + external .webp textures
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'fs'; import path from 'path';
const [,, src, outDir, name] = process.argv;
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }), prune());
let i = 0;
for (const t of doc.getRoot().listTextures()) t.setURI(`${name}/t${i++}.${t.getMimeType() === 'image/png' ? 'png' : t.getMimeType() === 'image/jpeg' ? 'jpg' : 'webp'}`);
const { json, resources } = await io.writeJSON(doc);
fs.mkdirSync(path.join(outDir, name), { recursive: true });
for (const [uri, data] of Object.entries(resources)) {
  if (uri.endsWith('.bin')) {
    const b = json.buffers.find(b => b.uri === uri);
    b.uri = 'data:application/octet-stream;base64,' + Buffer.from(data).toString('base64');
  } else fs.writeFileSync(path.join(outDir, uri), data);
}
fs.writeFileSync(path.join(outDir, name + '.json'), JSON.stringify(json));
console.log('wrote', name + '.json', (fs.statSync(path.join(outDir, name + '.json')).size / 1024 | 0) + ' KB');
