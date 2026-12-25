import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Only use on rigid decorative models without individually interactive parts.
export function batchStaticParts(root: THREE.Group) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const buckets = new Map<string, THREE.Mesh[]>();
  root.traverseVisible(part => {
    if (!(part instanceof THREE.Mesh) || part.type !== 'Mesh' || part.children.length ||
        Array.isArray(part.material) || part.material.transparent || !part.material.visible ||
        part.matrixWorld.determinant() <= 0 || part.morphTargetInfluences ||
        part.geometry.drawRange.count !== Infinity) return;
    const key = [part.material.uuid, part.castShadow, part.receiveShadow, part.renderOrder,
      part.layers.mask, !!part.geometry.index, ...Object.keys(part.geometry.attributes).sort()].join(':');
    const bucket = buckets.get(key) ?? [];
    bucket.push(part);
    buckets.set(key, bucket);
  });
  for (const parts of buckets.values()) {
    if (parts.length < 4) continue;
    const first = parts[0];
    const local = parts.map(part => part.geometry.clone().applyMatrix4(
      new THREE.Matrix4().multiplyMatrices(inverse, part.matrixWorld)
    ));
    const geometry = mergeGeometries(local, false);
    for (const copy of local) copy.dispose();
    if (!geometry) continue;
    const combined = new THREE.Mesh(geometry, first.material);
    combined.castShadow = first.castShadow;
    combined.receiveShadow = first.receiveShadow;
    combined.layers.mask = first.layers.mask;
    combined.renderOrder = first.renderOrder;
    for (const part of parts) part.removeFromParent();
    root.add(combined);
  }
}
