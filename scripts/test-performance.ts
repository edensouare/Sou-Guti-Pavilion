import { wallIndex } from '../src/three/wallIndex';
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
const phone = new Resolution(true, true);
const area = 844 * 390;
assert.equal(phone.ratio(3,true,area), 1.35);
for (let i=0; i<150; i++) phone.sample(60);
assert.equal(phone.ratio(3,true,area), 1.1);
assert.equal(phone.ratio(3,false,area), 2);
assert.equal(phone.ratio(1,false,area), 1);
assert(phone.ratio(3,false,1024*768) ** 2 * 1024 * 768 <= 1600001);
chooseQuality('Balanced');
assert.equal(phone.ratio(3,false,area), 1.65);
assert.equal(new Resolution(false).ratio(3,false,area), 1.1);
chooseQuality('High');
assert.equal(phone.ratio(3,false,area), 2.5);
chooseQuality('Performance');
assert.equal(resolution.ratio(2,true), 1);
assert.equal(resolution.ratio(3,false,844*390), 1.5);
assert.equal(resolution.ratio(1,false,844*390), 1);
assert.equal(resolution.ratio(2,false,1920*1080), 1);
assert.equal(new Resolution(false).ratio(2,false,800*600), 1.25);

const walls = Array.from({length: 32}, (_, i) => {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 3, 1));
  wall.position.set(i % 8 - 4, 0, -2 - 2 * Math.floor(i / 8));
  return wall;
});
const nearestWall = wallIndex(walls);
for (const far of [1, 4, 20]) {
  for (let i = -24; i <= 24; i++) {
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(i, 0, -8).normalize(), 0, far);
    assert.equal(nearestWall(ray), ray.intersectObjects(walls, false)[0]?.distance ?? Infinity);
  }
}
console.log('Pavilion performance checks passed');
