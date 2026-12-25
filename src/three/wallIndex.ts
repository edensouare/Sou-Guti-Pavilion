import * as THREE from 'three';

type Cell = { bounds: THREE.Box3; walls?: THREE.Object3D[]; children?: Cell[] };

// Static world-space BVH. Use the original meshes for the final exact test.
export function wallIndex(walls: THREE.Object3D[]) {
  const entries = walls.map(object => ({object, box: new THREE.Box3().setFromObject(object)}));
  function split(items: typeof entries): Cell {
    const bounds = new THREE.Box3();
    for (const item of items) bounds.union(item.box);
    if (items.length <= 5) return {bounds, walls:items.map(item => item.object)};
    const size = bounds.getSize(new THREE.Vector3());
    const axis = size.x >= size.z ? 'x' : 'z';
    items.sort((a,b) => a.box.min[axis]+a.box.max[axis]-b.box.min[axis]-b.box.max[axis]);
    const mid = items.length >> 1;
    return {bounds, children:[split(items.slice(0,mid)),split(items.slice(mid))]};
  }
  const root = split(entries);
  const candidates: THREE.Object3D[] = [];
  const point = new THREE.Vector3();
  function collect(cell: Cell, ray: THREE.Ray, far: number) {
    if (!cell.bounds.containsPoint(ray.origin) &&
      (!ray.intersectBox(cell.bounds,point) || ray.origin.distanceToSquared(point) > far*far)) return;
    if (cell.walls) candidates.push(...cell.walls);
    else cell.children?.forEach(child => collect(child,ray,far));
  }
  return (caster: THREE.Raycaster) => {
    candidates.length = 0;
    collect(root,caster.ray,caster.far);
    return caster.intersectObjects(candidates,false)[0]?.distance ?? Infinity;
  };
}
