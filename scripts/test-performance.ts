import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PortalView } from '../src/three/portals';
import { batchStaticParts } from '../src/three/staticBatches';
import { lightingBudget } from '../src/three/lightingBudget';
import { Resolution, chooseQuality } from '../src/utils/graphics';

const camera = new THREE.PerspectiveCamera(52, 1.8, 0.1, 200);
camera.position.set(0, 1.7, 0);
const portals = new PortalView();
camera.lookAt(20, 1.7, 0);
assert.deepEqual([...portals.update(camera, 'rotunda')], ['rotunda', 'east_salon', 'media_room']);
camera.lookAt(0, 1.7, -10);
assert.deepEqual([...portals.update(camera, 'rotunda')], ['rotunda', 'courtyard']);
camera.lookAt(0, 1.7, 10);
assert.deepEqual([...portals.update(camera, 'rotunda')], ['rotunda']);

const group = new THREE.Group();
const mat = new THREE.MeshStandardMaterial();
for (let i=0; i<10; i++) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), mat);
  mesh.position.x = i;
  group.add(mesh);
}
const bounds = new THREE.Box3().setFromObject(group);
batchStaticParts(group);
assert.equal(group.children.length, 1);
assert(bounds.equals(new THREE.Box3().setFromObject(group)));

const scene = new THREE.Scene();
for (let i=0; i<15; i++) scene.add(new THREE.PointLight(0xffffff, i));
const budget = lightingBudget(scene, true);
budget(camera, false);
assert.equal(scene.children.filter(light => light.visible).length, 6);
budget(camera, true);
assert.equal(scene.children.filter(light => light.visible).length, 15);

chooseQuality('Auto');
const resolution = new Resolution(true);
for (let i=0; i<100; i++) resolution.sample(54);
assert.equal(resolution.ratio(2,true), 0.7);
for (let i=0; i<1100; i++) resolution.sample(16);
assert(resolution.ratio(2,true) > 1);
chooseQuality('Performance');
assert.equal(resolution.ratio(2,true), 0.8);
console.log('Pavilion performance checks passed');
