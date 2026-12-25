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
        if (bounds.containsPoint(camera.position) || this.view.intersectsBox(bounds)) {
          this.visible.add(a === from ? b : a);
        }
      }
    }
    return this.visible;
  }
}
