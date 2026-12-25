// Optional offline step. Only publish a variant after reading it back successfully.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { mkdir, readdir, stat, writeFile, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder
});
const manifest = {};
const output = 'public/assets/lod';
await mkdir(output, { recursive: true });
for (const folder of ['garden', 'vault']) {
  for (const name of await readdir('public/assets/' + folder)) {
    if (!name.endsWith('.glb')) continue;
    const path = '/assets/' + folder + '/' + name;
    const input = 'public' + path;
    const doc = await io.read(input);
    const nodeNames = doc.getRoot().listNodes().map(node => node.getName()).filter(Boolean);
    await doc.transform(
      weld(),
      simplify({ simplifier: MeshoptSimplifier, ratio: folder === 'garden' ? 0.4 : 0.65, error: 0.001 }),
      textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 85 }),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' })
    );
    const data = await io.writeBinary(doc);
    const check = (await io.readBinary(data)).getRoot();
    const names = new Set(check.listNodes().map(node => node.getName()));
    if (!check.listMeshes().length || nodeNames.some(n => !names.has(n))) {
      throw new Error('Model validation failed for ' + name);
    }
    const bytes = (await stat(input)).size;
    if (data.length >= bytes) continue;
    const id = createHash('sha256').update(data).digest('hex').slice(0, 12);
    const variant = '/assets/lod/' + name.slice(0, -4) + '-' + id + '.glb';
    await writeFile('public' + variant, data);
    manifest[path] = variant;
    console.log(name, bytes, '->', data.length, 'bytes');
  }
}
const index = 'src/three/optimizedModels.ts';
await writeFile(index + '.tmp', 'export const variants: Record<string, string> = ' + JSON.stringify(manifest, null, 2) + ';\n');
await rename(index + '.tmp', index);
