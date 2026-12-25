import * as THREE from 'three';
import type { RoomId } from '../types/museum';

// Door bounds include a margin for the trim and fast camera motion.
// Only hide contents, never the building, light sources or collision geometry.
function door(a: RoomId, b: RoomId, x: number, z: number, dx: number, dz: number) {
  return { a, b, bounds: new THREE.Box3(
    new THREE.Vector3(x - dx, -1, z - dz), new THREE.Vector3(x + dx, 5.3, z + dz)
  ) };
}
const doors = [
  door('rotunda', 'west_vault', -7, 0, 0.6, 2.5),
  door('rotunda', 'east_salon', 7, 0, 0.6, 2.5),
  door('east_salon', 'media_room', 21, 0, 0.6, 1.9),
  door('rotunda', 'courtyard', 0, -7, 3.9, 0.7),
];

export class PortalView {
  private view = new THREE.Frustum();
  private matrix = new THREE.Matrix4();
  private corner = new THREE.Vector4();
  private openings = new Map<RoomId, THREE.Box2>();
  private screen = new THREE.Box2(new THREE.Vector2(-1,-1), new THREE.Vector2(1,1));
  private point = new THREE.Vector2();
  private clip(bounds: THREE.Box3, aperture: THREE.Box2, target: THREE.Box2) {
    target.makeEmpty();
    for (let i=0; i<8; i++) {
      const v = this.corner.set(
        (i&1 ? bounds.max : bounds.min).x,
        (i&2 ? bounds.max : bounds.min).y,
        (i&4 ? bounds.max : bounds.min).z, 1
      ).applyMatrix4(this.matrix);
      // A doorway crossing the near plane must not close while walking through.
      if (v.w <= 0.1) return target.copy(aperture);
      target.expandByPoint(this.point.set(v.x/v.w,v.y/v.w));
    }
    return target.expandByScalar(0.04).intersect(aperture);
  }
  readonly visible = new Set<RoomId>();
  update(camera: THREE.Camera, room: RoomId) {
    camera.updateMatrixWorld();
    this.view.setFromProjectionMatrix(this.matrix.multiplyMatrices(
      camera.projectionMatrix, camera.matrixWorldInverse
    ));
    this.visible.clear();
    this.visible.add(room);
    // Walk connectivity in both directions, including views across several rooms.
    for (const from of this.visible) {
      for (const { a, b, bounds } of doors) {
        if (a !== from && b !== from) continue;
        const to = a === from ? b : a;
        if (this.visible.has(to) || !this.view.intersectsBox(bounds)) continue;
        const aperture = from === room ? this.screen : this.openings.get(from)!;
        const projected = this.openings.get(to) ?? new THREE.Box2();
        this.openings.set(to, projected);
        if (!this.clip(bounds, aperture, projected).isEmpty()) this.visible.add(to);
      }
    }
    return this.visible;
  }
}
