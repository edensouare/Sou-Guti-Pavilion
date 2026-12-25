import * as THREE from 'three';

// Keep a fixed shader light count as exhibits enter and leave view.
// The original objects still receive preset, video and interaction updates.
export function lightingBudget(scene: THREE.Scene, compact: boolean) {
  const sources: { light: THREE.PointLight; position: THREE.Vector3; score: number }[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse(object => {
    if (object instanceof THREE.PointLight && object.visible && object.layers.isEnabled(0)) {
      sources.push({light: object, position: new THREE.Vector3(), score: 0});
    }
  });
  const slots = Array.from({length: Math.min(compact ? 6 : 10, sources.length)}, () => {
    const light = new THREE.PointLight(0xffffff, 0);
    scene.add(light);
    return light;
  });
  const direction = new THREE.Vector3();
  const offset = new THREE.Vector3();
  let full: boolean | undefined;
  return (camera: THREE.Camera, high: boolean) => {
    if (high !== full) {
      for (const {light} of sources) light.visible = high;
      for (const light of slots) light.visible = !high;
      full = high;
    }
    if (high) return;
    camera.getWorldDirection(direction);
    for (const source of sources) {
      source.light.getWorldPosition(source.position);
      offset.subVectors(source.position, camera.position);
      const distance = offset.length();
      const facing = offset.dot(direction) / Math.max(0.01, distance);
      source.score = source.light.intensity * (1 + 0.35 * facing) / (1 + distance * distance);
    }
    sources.sort((a,b) => b.score - a.score);
    slots.forEach((slot, index) => {
      const {light, position} = sources[index];
      slot.position.copy(position);
      slot.color.copy(light.color);
      slot.intensity = light.intensity;
      slot.distance = light.distance;
      slot.decay = light.decay;
    });
  };
}
