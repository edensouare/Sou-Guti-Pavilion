import {encodeToKTX2} from 'ktx2-encoder';
import sharp from 'sharp';
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';

const source = 'public/assets/gallery';
const destination = 'public/assets/compact';
await mkdir(destination, {recursive:true});
for (const name of await readdir(source)) {
  // Keep the initial rotunda independent of the transcoder.
  if (!name.endsWith('.webp') || name.startsWith('rotunda-')) continue;
  const input = await readFile(source + '/' + name);
  const {width, height} = await sharp(input).metadata();
  const scale = Math.min(1, 768 / Math.max(width, height));
  const block = n => Math.max(4, Math.round(n * scale / 4) * 4);
  const data = await encodeToKTX2(input, {
    isUASTC:false, qualityLevel:210, generateMipmap:true,
    isPerceptual:true, isSetKTX2SRGBTransferFunc:true, isYFlip:false,
    imageDecoder:async bytes => {
      // Compressed images cannot use WebGL's UNPACK_FLIP_Y.
      const {data,info} = await sharp(bytes).resize(block(width),block(height),{fit:'fill'})
        .flip().ensureAlpha().raw().toBuffer({resolveWithObject:true});
      return {data:new Uint8Array(data), width:info.width, height:info.height};
    }
  });
  if (data[0] !== 0xab || data[5] !== 0x32) throw new Error('Invalid KTX2 for '+name);
  await writeFile(destination + '/' + name.replace(/webp$/, 'ktx2'), data);
  console.log(name,data.length);
}
