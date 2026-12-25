import type { WebGLRenderer, Texture } from 'three';
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { quality } from '../utils/graphics';
import { assetUrl } from '../utils/assets';

export function galleryGPU(renderer: WebGLRenderer, compact: boolean) {
  let worker: Promise<KTX2Loader> | undefined;
  let disposed = false;
  const extensions = renderer.extensions;
  const supported = ['WEBGL_compressed_texture_astc','WEBGL_compressed_texture_etc',
    'WEBGL_compressed_texture_s3tc','EXT_texture_compression_bptc'].some(name => extensions.has(name));
  async function load(path: string): Promise<Texture | null> {
    if (disposed || !supported || quality === 'High' || (!compact && quality !== 'Performance') ||
        !path.startsWith('/assets/gallery/') || path.includes('/rotunda-')) return null;
    try {
      worker ??= import('three/addons/loaders/KTX2Loader.js').then(({KTX2Loader}) =>
        new KTX2Loader().setWorkerLimit(1).detectSupport(renderer));
      const loader = await worker;
      if (disposed) return null;
      return await loader.loadAsync(assetUrl(path.replace('/gallery/', '/compact/').replace(/\.webp$/,'.ktx2')));
    } catch {
      return null;
    }
  }
  return {load, dispose() {
    disposed = true;
    void worker?.then(loader => loader.dispose()).catch(() => {});
  }};
}
