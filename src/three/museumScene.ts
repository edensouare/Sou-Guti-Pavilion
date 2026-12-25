import { quality } from '../utils/graphics';
import { galleryGPU } from './galleryGPU';
import { clearModelCache } from './models';
import { batchStaticParts } from './staticBatches';
import * as THREE from 'three';
import { assetUrl } from '../utils/assets';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  RoomId,
  ArtifactVariant,
  ExhibitItem,
  INITIAL_EXHIBITS,
  LightingPreset,
  MediaPlayerState,
  MediaScreenStatus,
} from '../types/museum';
import {
  createArtifactModel,
  createCeilingProjector,
  createGalleryBench,
  createGardenBedPlant,
  createGlassVitrineGroup,
  createGothicLanternPost,
  createGothicRoseBush,
  createGothicUrnPlanter,
  createIndoorPlant,
  createMediaScreenGroup,
  createOutdoorTree,
  createPerimeterTreeTemplates,
  createPlinthGroup,
  createVelvetLoungeBench,
  createWallArtworkGroup,
  GardenBedSpecies,
  MediaScreenHandle,
  SharedModelAssets,
  WallArtworkHandle,
} from './models';
import {
  createContactShadowTexture,
  createPlaceholderPaintingTexture,
  loadCustomImageTexture,
} from './textures';

export interface AABBCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  obb?: {
    cx: number;
    cz: number;
    halfW: number;
    halfD: number;
    cosY: number;
    sinY: number;
  };
}

export interface ExhibitSceneHandle {
  group: THREE.Group;
  exhibit: ExhibitItem;
  hitProxy: THREE.Mesh;
  artworkHandle?: WallArtworkHandle;
  mediaScreenHandle?: MediaScreenHandle;
  screenGlowLight?: THREE.PointLight;
  headphoneWorldPos?: THREE.Vector3;
  artifactHolder?: THREE.Group;
  plinthHeight: number;
}

export interface MuseumWorld {
  scene: THREE.Scene;
  exhibitsMap: Map<string, ExhibitSceneHandle>;
  clickables: THREE.Object3D[];
  occluders: THREE.Object3D[];
  colliders: AABBCollider[];
  rotatingArtifacts: THREE.Object3D[];
  waterUniforms: { uTime: { value: number } };
  setBalancedGlass: (balanced: boolean) => void;
  updatePaintingLights: (camera: THREE.Camera) => void;
  setMediaNearby: (nearby: boolean) => void;
  setLightingPreset: (preset: LightingPreset) => void;
  updateArtworkImage: (id: string, imageUrl?: string) => Promise<void>;
  swapArtifactVariant: (id: string, variant: ArtifactVariant) => void;
  setHoveredExhibit: (id: string | null) => void;
  toggleHeadphones: (exhibitId: string, camX: number, camZ: number) => void;
  deselectHeadphones: () => void;
  loadMediaVideo: (
    url: string,
    fileName?: string | null,
    autoPlay?: boolean,
    exhibitId?: string
  ) => void;
  clearMediaVideo: (exhibitId?: string) => void;
  toggleMediaPlay: (exhibitId?: string) => Promise<void>;
  setMediaMuted: (muted: boolean, exhibitId?: string, camX?: number, camZ?: number) => void;
  setMediaVolume: (volume: number, exhibitId?: string) => void;
  setMediaLoop: (loop: boolean, exhibitId?: string) => void;
  seekMedia: (timeSec: number, exhibitId?: string) => void;
  loadNearbyModels: (x: number, z: number, next?: ExhibitItem, ahead?: THREE.Vector3) => boolean;
  videoFrame: () => number;
  updateDetail: (camera: THREE.Camera, now: number) => void;
  showRooms: (visible: Set<RoomId>) => void;
  updateSpatialAudio: (camX: number, camZ: number) => void;
  getMediaState: () => MediaPlayerState;
  subscribeMediaState: (listener: (state: MediaPlayerState) => void) => () => void;
  dispose: () => void;
}

export function groundHeightAt(x: number, z: number): number {
  if (Math.abs(x) < 6.4 && Math.abs(z + 24.4) < 6.4) {
    return -0.75;
  }
  if (x >= -15 && x <= 15 && z >= -33 && z <= 9) {
    return -0.05;
  }
  if (x >= -23 && x <= 21 && z >= -9 && z <= 9) {
    return -0.05;
  }
  if (x >= 20.5 && x <= 36 && z >= -10 && z <= 10) {
    return -0.16;
  }
  const distFromCourtyard = Math.max(0, Math.hypot(x * 0.65, z + 15) - 18);
  const blend = Math.min(1, distFromCourtyard / 18);
  const undulation =
    Math.sin(x * 0.08) * Math.cos(z * 0.07) * 1.4 +
    Math.sin(x * 0.03 + 1.2) * 0.9;
  return -0.05 + blend * Math.max(-0.2, undulation + 0.5);
}

export function buildMuseumWorld(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  compact = false,
  mobile = false
): MuseumWorld {
  const scene = new THREE.Scene();
  const pendingModels = new Set<{ x: number; z: number; load: () => void }>();
  function deferAt(x: number, z: number) {
    return (load: () => void) => { pendingModels.add({ x, z, load }); };
  }
  const gardenDetails = new THREE.Group();
  scene.add(gardenDetails);
  const proxies = new Map<THREE.Object3D, RoomId>();
  const furniture = new Map<THREE.Object3D, RoomId>();
  function showRooms(visible: Set<RoomId>) {
    for (const [object, room] of furniture) object.visible = visible.has(room);
    gardenDetails.visible = visible.has('courtyard');
    for (const entry of exhibitsMap.values()) {
      // Avoid changing the number of lights and recompiling materials at doors.
      const detail = entry.artifactHolder ?? entry.artworkHandle?.group ?? entry.mediaScreenHandle?.group;
      if (detail) detail.visible = visible.has(entry.exhibit.roomId);
    }
    clickables.length = 0;
    for (const [proxy, room] of proxies) if (visible.has(room)) clickables.push(proxy);
  }
  function loadNearbyModels(x: number, z: number, next?: ExhibitItem, ahead?: THREE.Vector3) {
    let nearest: { x: number; z: number; load: () => void } | undefined;
    let bestDistance = Infinity;
    for (const model of pendingModels) {
      let distance = (x - model.x) ** 2 + (z - model.z) ** 2;
      if (ahead) distance = Math.min(distance, 4 + (ahead.x-model.x)**2 + (ahead.z-model.z)**2);
      // From inside the courtyard, fill the far garden after the nearest displays.
      const inGarden = z < -7 && model.z < -7;
      if (!inGarden && distance > 14 * 14) {
        if (!next || Math.hypot(next.position[0] - model.x, next.position[2] - model.z) > 0.3) continue;
        distance = 36;
      }
      if (distance > bestDistance) continue;
      nearest = model;
      bestDistance = distance;
    }
    if (nearest) {
      pendingModels.delete(nearest);
      nearest.load();
      return true;
    }
    return false;
  }

  // Studio environment reflections (RoomEnvironment) for refractive glass & dark metals
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.55;
  pmremGenerator.dispose();

  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), mobile ? 4 : compact ? 2 : 8);
  const textureLoader = new THREE.TextureLoader();
  function surface(name: string, repeatX: number, repeatY: number, color = true) {
    const texture = textureLoader.load(assetUrl(`/assets/surfaces/${name}.webp`));
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = maxAnisotropy;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    return texture;
  }
  const stoneBump = surface('walls-bumpMap', 3, 2, false);
  function stone(name: string) {
    return { map: surface(`${name}-map`, 3, 2), bumpMap: stoneBump };
  }

  const contactShadowTex = createContactShadowTexture();
  const gpu = galleryGPU(renderer, compact);
  const assets: SharedModelAssets = {
    // Prefer the sharper WebP previews on mobile outside Performance mode.
    gallery: path => mobile && quality !== 'Performance' ? Promise.resolve(null) : gpu.load(path),
    contactShadowTex,
    maxAnisotropy,
    isSoftwareGl,
  };

  // Moody dark Gothic sky & matching horizon fog
  const skyColor = new THREE.Color(0x161c26);
  scene.background = skyColor;
  scene.fog = new THREE.FogExp2(0x161c26, 0.015);

  // Dark Ambient & Moonlight Key Rig (1 shadow caster total for crisp performance)
  const hemiLight = new THREE.HemisphereLight(0x4b5e7c, 0x181513, 0.36);
  hemiLight.position.set(0, 30, 0);
  scene.add(hemiLight);

  const moonKeyLight = new THREE.DirectionalLight(0x9cb8e3, 1.05);
  moonKeyLight.position.set(18, 26, -24);
  moonKeyLight.target.position.set(0, 0, -8);
  scene.add(moonKeyLight.target);
  if (!isSoftwareGl) {
    moonKeyLight.castShadow = true;
    moonKeyLight.shadow.mapSize.setScalar(compact ? 512 : 1024);
    moonKeyLight.shadow.camera.near = 2;
    moonKeyLight.shadow.camera.far = 80;
    const d = 28;
    moonKeyLight.shadow.camera.left = -d;
    moonKeyLight.shadow.camera.right = d;
    moonKeyLight.shadow.camera.top = d;
    moonKeyLight.shadow.camera.bottom = -d;
    moonKeyLight.shadow.bias = -0.0005;
    moonKeyLight.shadow.normalBias = 0.02;
  }
  scene.add(moonKeyLight);

  // Subtle warm atmospheric room pool lights (dark ambient core, spotlight drama)
  const rotundaCoreLight = new THREE.PointLight(0xffd79e, 11, 16, 1.7);
  rotundaCoreLight.position.set(0, 5.2, 0);
  scene.add(rotundaCoreLight);

  const eastSalonCoreLight = new THREE.PointLight(0xffcfa0, 9.5, 16, 1.7);
  eastSalonCoreLight.position.set(14, 4.7, 0);
  scene.add(eastSalonCoreLight);

  const westVaultCoreLight = new THREE.PointLight(0xffc988, 8.5, 16, 1.7);
  westVaultCoreLight.position.set(-14, 4.5, 0);
  scene.add(westVaultCoreLight);

  const mediaCoreLight = new THREE.PointLight(0xffd7b0, 0.22, 9.5, 2.0);
  mediaCoreLight.position.set(23.4, 3.8, 0.3);
  scene.add(mediaCoreLight);

  const mediaRearCoreLight = new THREE.PointLight(0xffcfa0, 0.18, 9.5, 2.0);
  mediaRearCoreLight.position.set(28.4, 3.8, 0);
  scene.add(mediaRearCoreLight);

  const colliders: AABBCollider[] = [];
  const occluders: THREE.Object3D[] = [];

  // ================= 1. FLOORS =================
  const travertine = {
    map: surface('travertine-map', 4, 4),
    bumpMap: surface('travertine-bumpMap', 4, 4, false),
  };
  const rotundaFloorMat = new THREE.MeshStandardMaterial({
    map: travertine.map,
    bumpMap: travertine.bumpMap,
    bumpScale: 0.014,
    roughness: 0.34,
    metalness: 0.06,
  });
  const rotundaFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    rotundaFloorMat
  );
  rotundaFloor.rotation.x = -Math.PI / 2;
  rotundaFloor.receiveShadow = true;
  scene.add(rotundaFloor);

  const oak = {
    map: surface('oak-map', 5, 5),
    roughnessMap: surface('oak-roughnessMap', 5, 5, false),
  };
  const eastFloorMat = new THREE.MeshStandardMaterial({
    map: oak.map,
    roughnessMap: oak.roughnessMap,
    roughness: 0.42,
    metalness: 0.06,
  });
  const eastFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), eastFloorMat);
  eastFloor.rotation.x = -Math.PI / 2;
  eastFloor.position.set(14, 0, 0);
  eastFloor.receiveShadow = true;
  scene.add(eastFloor);

  const slate = {
    map: surface('slate-map', 4, 4),
    bumpMap: surface('slate-bumpMap', 4, 4, false),
  };
  const westFloorMat = new THREE.MeshStandardMaterial({
    map: slate.map,
    bumpMap: slate.bumpMap,
    bumpScale: 0.015,
    roughness: 0.38,
    metalness: 0.1,
  });
  const westFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), westFloorMat);
  westFloor.rotation.x = -Math.PI / 2;
  westFloor.position.set(-14, 0, 0);
  westFloor.receiveShadow = true;
  scene.add(westFloor);

  const mediaFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(10.4, 9.2),
    westFloorMat
  );
  mediaFloor.rotation.x = -Math.PI / 2;
  mediaFloor.position.set(26.0, 0.004, 0);
  mediaFloor.receiveShadow = true;
  scene.add(mediaFloor);

  const mediaRugTex = surface('rug-map', 1, 1);
  const mediaRugMat = new THREE.MeshStandardMaterial({
    map: mediaRugTex,
    roughness: 0.96,
    metalness: 0.01,
  });
  const mediaRugGeo = new THREE.PlaneGeometry(2.5, 2.7);
  mediaRugGeo.rotateX(-Math.PI / 2);
  const mediaRug = new THREE.Mesh(mediaRugGeo, mediaRugMat);
  mediaRug.position.set(23.03, 0.008, -0.58);
  mediaRug.rotation.y = 0.28;
  mediaRug.receiveShadow = true;
  scene.add(mediaRug);

  const mediaRearRug = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 5.2),
    mediaRugMat
  );
  mediaRearRug.rotation.x = -Math.PI / 2;
  mediaRearRug.position.set(28.15, 0.008, 0);
  mediaRearRug.receiveShadow = true;
  scene.add(mediaRearRug);

  // ================= 2. GOTHIC WALLS & ARCHITECTURAL SHELL =================
  const rotundaStone = stone('rotunda');
  const rotundaWallMat = new THREE.MeshStandardMaterial({
    map: rotundaStone.map,
    bumpMap: rotundaStone.bumpMap,
    bumpScale: 0.02,
    roughness: 0.86,
    metalness: 0.04,
  });

  const crimsonStone = stone('crimson');
  const crimsonWallMat = new THREE.MeshStandardMaterial({
    map: crimsonStone.map,
    bumpMap: crimsonStone.bumpMap,
    bumpScale: 0.018,
    roughness: 0.84,
    metalness: 0.04,
  });

  const vaultStone = stone('vault');
  const vaultWallMat = new THREE.MeshStandardMaterial({
    map: vaultStone.map,
    bumpMap: vaultStone.bumpMap,
    bumpScale: 0.022,
    roughness: 0.86,
    metalness: 0.05,
  });

  const exteriorStone = stone('exterior');
  const exteriorStoneMat = new THREE.MeshStandardMaterial({
    map: exteriorStone.map,
    bumpMap: exteriorStone.bumpMap,
    bumpScale: 0.024,
    roughness: 0.88,
    metalness: 0.04,
  });

  const wroughtIronMat = new THREE.MeshStandardMaterial({
    color: 0x1d1b1a,
    metalness: 0.86,
    roughness: 0.34,
  });

  const agedBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x5c492c,
    metalness: 0.84,
    roughness: 0.3,
  });

  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: 0x221913,
    roughness: 0.74,
    metalness: 0.04,
  });

  function addWallBox(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    addCollider = true
  ) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    occluders.push(mesh);
    if (addCollider) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return mesh;
  }

  const wallT = 0.36;
  // South continuous wall across all 3 main rooms
  addWallBox(0, 3.1, 7.02, 14.2, 6.2, wallT, rotundaWallMat);
  addWallBox(14, 2.7, 7.02, 14.2, 5.4, wallT, crimsonWallMat);
  addWallBox(-14, 2.6, 7.02, 14.2, 5.2, wallT, vaultWallMat);

  // Far West outer wall & Crimson Salon <-> Dark Media Gallery arched portal (x = +21.02)
  addWallBox(-21.02, 2.6, 0, wallT, 5.2, 14.4, vaultWallMat);
  addWallBox(21.02, 2.7, -4.25, wallT, 5.4, 5.9, crimsonWallMat);
  addWallBox(21.02, 2.7, 4.25, wallT, 5.4, 5.9, crimsonWallMat);
  addWallBox(21.02, 4.45, 0, wallT, 1.9, 2.6, crimsonWallMat, false);
  addWallBox(21.02, 1.75, -1.3, 0.44, 3.5, 0.12, wroughtIronMat, false);
  addWallBox(21.02, 1.75, 1.3, 0.44, 3.5, 0.12, wroughtIronMat, false);
  addWallBox(21.02, 3.5, 0, 0.44, 0.12, 2.72, wroughtIronMat, false);

  // Dark museum media gallery (x: 21.2 .. 30.8, z: -4.4 .. +4.4, ceiling: 4.6m)
  // Built with a freestanding middle partition wall (walkable all around) + rear gallery bay & back wall
  const mediaStone = stone('media');
  const mediaWallMat = new THREE.MeshStandardMaterial({
    map: mediaStone.map,
    bumpMap: mediaStone.bumpMap,
    bumpScale: 0.018,
    roughness: 0.92,
    metalness: 0.02,
  });
  const mediaCeilingMat = new THREE.MeshStandardMaterial({
    color: 0x050506,
    roughness: 0.96,
    metalness: 0.03,
  });
  const mediaBlackTimberMat = new THREE.MeshStandardMaterial({
    color: 0x0b0b0d,
    roughness: 0.78,
    metalness: 0.04,
  });
  const mediaBlackIronMat = new THREE.MeshStandardMaterial({
    color: 0x111114,
    metalness: 0.82,
    roughness: 0.36,
  });

  // Back wall (x = 30.8, inner face 30.62) & North/South side walls (z = ±4.4) + high dark ceiling (y = 4.65)
  addWallBox(30.8, 2.3, 0, wallT, 4.6, 9.16, mediaWallMat);
  addWallBox(26.0, 2.3, -4.4, 9.8, 4.6, wallT, mediaWallMat);
  addWallBox(26.0, 2.3, 4.4, 9.8, 4.6, wallT, mediaWallMat);
  addWallBox(26.0, 4.65, 0, 10.0, 0.25, 9.16, mediaCeilingMat, false);

  // Dark Gothic inner wall cladding along West entrance wall so interior matches the dark room
  addWallBox(21.22, 2.3, -2.8, 0.05, 4.6, 3.0, mediaWallMat, false);
  addWallBox(21.22, 2.3, 2.8, 0.05, 4.6, 3.0, mediaWallMat, false);
  addWallBox(21.22, 4.05, 0, 0.05, 1.1, 2.6, mediaWallMat, false);

  // Freestanding angled middle partition wall shifted left (center x = 25.0, z = -1.15, angle = +0.28 rad)
  // Front face holds Projection I; wide right aisle (+Z) & rear bay expose Back Wall screens II & III
  const midCx = 25.0;
  const midCz = -1.15;
  const midAngle = 0.28;
  const midCos = Math.cos(midAngle);
  const midSin = Math.sin(midAngle);

  function addAngledMiddlePart(
    localX: number,
    y: number,
    localZ: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    addCollider = false
  ) {
    const wx = midCx + localX * midCos + localZ * midSin;
    const wz = midCz - localX * midSin + localZ * midCos;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(wx, y, wz);
    mesh.rotation.y = midAngle;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    occluders.push(mesh);
    if (addCollider) {
      colliders.push({
        minX: 0,
        maxX: 0,
        minZ: 0,
        maxZ: 0,
        obb: {
          cx: wx,
          cz: wz,
          halfW: w * 0.5,
          halfD: d * 0.5,
          cosY: midCos,
          sinY: midSin,
        },
      });
    }
    return mesh;
  }

  addAngledMiddlePart(0, 1.725, 0, 0.36, 3.45, 3.5, mediaWallMat, true);
  addAngledMiddlePart(0, 3.48, 0, 0.4, 0.06, 3.54, mediaBlackTimberMat, false);
  addAngledMiddlePart(0, 3.52, 0, 0.42, 0.035, 3.56, mediaBlackIronMat, false);
  addAngledMiddlePart(0, 0.06, 0, 0.4, 0.12, 3.54, mediaBlackIronMat, false);
  [-1.73, 1.73].forEach((mz) => {
    addAngledMiddlePart(0, 1.725, mz, 0.39, 3.45, 0.07, mediaBlackIronMat, false);
  });

  // Exposed matte black timber & blackened iron ceiling rafters
  for (let bx = 22.3; bx <= 29.9; bx += 1.9) {
    addWallBox(bx, 4.42, 0, 0.18, 0.22, 8.44, mediaBlackTimberMat, false);
  }
  [-2.2, 2.2].forEach((bz) => {
    addWallBox(26.0, 4.44, bz, 9.4, 0.18, 0.16, mediaBlackTimberMat, false);
  });

  // Subtle dark overhead track lighting housings along rafters
  [-2.2, 0, 2.2].forEach((tz) => {
    addWallBox(26.0, 4.29, tz, 8.8, 0.04, 0.05, mediaBlackIronMat, false);
  });
  [
    [22.9, -2.2],
    [24.2, 0],
    [22.9, 2.2],
    [27.8, -2.2],
    [29.1, 0],
    [27.8, 2.2],
  ].forEach(([cx, cz]) => {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.052, 0.14, 10),
      mediaBlackIronMat
    );
    can.position.set(cx, 4.21, cz);
    scene.add(can);
  });

  // Blackened corner pilasters, black timber wainscoting & dark dado rails along outer perimeter
  [23.2, 25.45, 27.9].forEach((wx) => {
    addWallBox(wx, 2.25, -4.2, 0.14, 4.5, 0.09, mediaBlackIronMat, false);
    addWallBox(wx, 2.25, 4.2, 0.14, 4.5, 0.09, mediaBlackIronMat, false);
  });
  [
    [21.32, -4.18],
    [21.32, 4.18],
    [30.58, -4.18],
    [30.58, 4.18],
  ].forEach(([px, pz]) => {
    addWallBox(px, 2.25, pz, 0.24, 4.5, 0.24, mediaBlackIronMat, false);
  });
  addWallBox(26.0, 0.34, -4.21, 9.2, 0.68, 0.04, mediaBlackTimberMat, false);
  addWallBox(26.0, 0.34, 4.21, 9.2, 0.68, 0.04, mediaBlackTimberMat, false);
  addWallBox(26.0, 0.69, -4.19, 9.2, 0.05, 0.06, mediaBlackIronMat, false);
  addWallBox(26.0, 0.69, 4.19, 9.2, 0.05, 0.06, mediaBlackIronMat, false);
  addWallBox(26.0, 0.07, -4.18, 9.2, 0.14, 0.06, mediaBlackIronMat, false);
  addWallBox(26.0, 0.07, 4.18, 9.2, 0.14, 0.06, mediaBlackIronMat, false);

  // Very dim wall sconces along outer walls so the chamber stays dark and videos dominate
  const sconceGlowMat = new THREE.MeshBasicMaterial({ color: 0x2e2a26 });
  [
    [23.6, -4.14, 1],
    [28.2, -4.14, 1],
    [23.6, 4.14, -1],
    [28.2, 4.14, -1],
  ].forEach(([sx, sz, dir]) => {
    const bracket = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.2, 0.11),
      mediaBlackIronMat
    );
    bracket.position.set(sx, 2.02, sz + dir * 0.04);
    scene.add(bracket);

    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.04, 0.16, 8),
      sconceGlowMat
    );
    lantern.position.set(sx, 2.14, sz + dir * 0.09);
    scene.add(lantern);

    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.072, 0.09, 8),
      mediaBlackIronMat
    );
    cap.position.set(sx, 2.25, sz + dir * 0.09);
    scene.add(cap);

    const sconceLight = new THREE.PointLight(0xffd9b0, 0.12, 3.6, 2.1);
    sconceLight.position.set(sx, 2.18, sz + dir * 0.18);
    scene.add(sconceLight);
  });

  // Ceiling-mounted digital cinema projector & black velvet benches (angled front + rear bay)
  const projectorUnit = createCeilingProjector();
  projectorUnit.position.set(22.55, 3.82, -0.45);
  projectorUnit.rotation.y = midAngle;
  scene.add(projectorUnit);
  furniture.set(projectorUnit, 'media_room');

  const mediaBenchX = midCx - 2.05 * midCos;
  const mediaBenchZ = midCz + 2.05 * midSin;
  const mediaBench = createVelvetLoungeBench(assets, 'black');
  mediaBench.position.set(mediaBenchX, 0, mediaBenchZ);
  mediaBench.rotation.y = Math.PI / 2 + midAngle;
  scene.add(mediaBench);
  furniture.set(mediaBench, 'media_room');
  colliders.push({
    minX: 0,
    maxX: 0,
    minZ: 0,
    maxZ: 0,
    obb: {
      cx: mediaBenchX,
      cz: mediaBenchZ,
      halfW: 0.38,
      halfD: 0.88,
      cosY: midCos,
      sinY: midSin,
    },
  });

  const mediaRearBench = createVelvetLoungeBench(assets, 'black');
  mediaRearBench.position.set(28.15, 0, 0);
  mediaRearBench.rotation.y = Math.PI / 2;
  scene.add(mediaRearBench);
  furniture.set(mediaRearBench, 'media_room');
  colliders.push({ minX: 27.77, maxX: 28.53, minZ: -0.88, maxZ: 0.88 });

  // North facade walls with central 6.4m Gothic portico
  addWallBox(-14.0, 2.6, -7.02, 14.2, 5.2, wallT, vaultWallMat);
  addWallBox(-5.1, 3.1, -7.02, 3.8, 6.2, wallT, rotundaWallMat);
  addWallBox(5.1, 3.1, -7.02, 3.8, 6.2, wallT, rotundaWallMat);
  addWallBox(0, 5.35, -7.02, 6.4, 1.7, wallT, rotundaWallMat, false);
  addWallBox(14.0, 2.7, -7.02, 14.2, 5.4, wallT, crimsonWallMat);

  // Exterior Gothic stone facade cladding on North Courtyard wall
  addWallBox(-12.1, 2.6, -7.22, 18.0, 5.2, 0.08, exteriorStoneMat, false);
  addWallBox(12.1, 2.7, -7.22, 18.0, 5.4, 0.08, exteriorStoneMat, false);

  // Gothic stone pilasters along Rotunda corners
  [
    [-6.6, -6.6],
    [6.6, -6.6],
    [-6.6, 6.6],
    [6.6, 6.6],
  ].forEach(([px, pz]) => {
    addWallBox(px, 3.1, pz, 0.48, 6.2, 0.48, exteriorStoneMat, false);
  });

  // North Portico Gothic stone & wrought-iron columns + pointed arch ribs
  [-3.2, 3.2].forEach((cx) => {
    const colBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.34, 0.58),
      exteriorStoneMat
    );
    colBase.position.set(cx, 0.17, -7.02);
    scene.add(colBase);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.26, 4.2, 12),
      exteriorStoneMat
    );
    shaft.position.set(cx, 2.25, -7.02);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    scene.add(shaft);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.24, 0.6),
      wroughtIronMat
    );
    cap.position.set(cx, 4.4, -7.02);
    scene.add(cap);
    occluders.push(colBase, shaft, cap);
  });

  // Interior Partition Walls with Gothic archway trim
  // Rotunda <-> Crimson Salon (x = +7.0)
  addWallBox(7.0, 2.9, -4.45, 0.34, 5.8, 5.1, rotundaWallMat);
  addWallBox(7.0, 2.9, 4.45, 0.34, 5.8, 5.1, rotundaWallMat);
  addWallBox(7.0, 5.0, 0, 0.34, 1.6, 3.8, rotundaWallMat, false);
  addWallBox(7.0, 2.1, -1.9, 0.42, 4.2, 0.1, wroughtIronMat, false);
  addWallBox(7.0, 2.1, 1.9, 0.42, 4.2, 0.1, wroughtIronMat, false);
  addWallBox(7.0, 4.2, 0, 0.42, 0.12, 3.9, wroughtIronMat, false);

  // Rotunda <-> Obsidian Vault (x = -7.0)
  addWallBox(-7.0, 2.9, -4.45, 0.34, 5.8, 5.1, vaultWallMat);
  addWallBox(-7.0, 2.9, 4.45, 0.34, 5.8, 5.1, vaultWallMat);
  addWallBox(-7.0, 5.0, 0, 0.34, 1.6, 3.8, vaultWallMat, false);
  addWallBox(-7.0, 2.1, -1.9, 0.42, 4.2, 0.1, wroughtIronMat, false);
  addWallBox(-7.0, 2.1, 1.9, 0.42, 4.2, 0.1, wroughtIronMat, false);
  addWallBox(-7.0, 4.2, 0, 0.42, 0.12, 3.9, wroughtIronMat, false);

  // ================= 3. CEILINGS & STAINED-GLASS SKYLIGHT =================
  addWallBox(0, 6.2, -4.65, 14.4, 0.3, 4.7, rotundaWallMat, false);
  addWallBox(0, 6.2, 4.65, 14.4, 0.3, 4.7, rotundaWallMat, false);
  addWallBox(-4.65, 6.2, 0, 4.7, 0.3, 4.6, rotundaWallMat, false);
  addWallBox(4.65, 6.2, 0, 4.7, 0.3, 4.6, rotundaWallMat, false);

  // Wrought-iron gothic skylight grid + moody slate/amber stained glass
  for (let i = -1; i <= 1; i++) {
    addWallBox(i * 1.5, 6.25, 0, 0.08, 0.14, 4.6, wroughtIronMat, false);
    addWallBox(0, 6.25, i * 1.5, 4.6, 0.14, 0.08, wroughtIronMat, false);
  }
  const skylightGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4d68,
    transparent: true,
    opacity: 0.42,
    roughness: 0.15,
    depthWrite: false,
  });
  const oculusGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 4.6),
    skylightGlassMat
  );
  oculusGlass.rotation.x = Math.PI / 2;
  oculusGlass.position.set(0, 6.32, 0);
  scene.add(oculusGlass);

  // Crimson Salon ceiling + dark iron track rails
  addWallBox(14, 5.4, 0, 14.4, 0.25, 14.4, crimsonWallMat, false);
  [-3.8, 3.8].forEach((offset) => {
    addWallBox(14, 5.22, offset, 9.5, 0.06, 0.06, wroughtIronMat, false);
    addWallBox(14 + offset, 5.22, 0, 0.06, 0.06, 9.5, wroughtIronMat, false);
  });

  // Obsidian Vault coffered dark timber ceiling
  addWallBox(-14, 5.2, 0, 14.4, 0.25, 14.4, vaultWallMat, false);
  for (let bx = -19; bx <= -9; bx += 2.5) {
    addWallBox(bx, 5.02, 0, 0.22, 0.22, 13.6, darkTimberMat, false);
  }
  for (let bz = -5; bz <= 5; bz += 5) {
    addWallBox(-14, 5.02, bz, 13.6, 0.22, 0.22, darkTimberMat, false);
  }

  // Dark oak gallery benches
  const eastBench = createGalleryBench(assets);
  eastBench.position.set(14, 0, 3.8);
  scene.add(eastBench);
  furniture.set(eastBench, 'east_salon');
  colliders.push({ minX: 12.8, maxX: 15.2, minZ: 3.3, maxZ: 4.3 });

  const westBench = createGalleryBench(assets);
  westBench.position.set(-14, 0, 4.0);
  scene.add(westBench);
  furniture.set(westBench, 'west_vault');
  colliders.push({ minX: -15.2, maxX: -12.8, minZ: 3.5, maxZ: 4.5 });

  // ================= 4. OUTDOOR GOTHIC CLOISTER & TERRAIN =================
  const flagstone = {
    map: surface('flagstone-map', 5, 4),
    bumpMap: surface('flagstone-bumpMap', 5, 4, false),
  };
  const terraceMat = new THREE.MeshStandardMaterial({
    map: flagstone.map,
    bumpMap: flagstone.bumpMap,
    bumpScale: 0.022,
    roughness: 0.8,
    metalness: 0.04,
  });

  // Split courtyard terrace slabs around the 7.20m x 7.20m sunken chess pit (center [0, -24.4])
  const addTerraceSlab = (w: number, d: number, x: number, z: number) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), terraceMat);
    slab.position.set(x, -0.07, z);
    slab.receiveShadow = true;
    scene.add(slab);
  };
  addTerraceSlab(27.0, 13.8, 0, -13.9);    // South terrace (z: -20.8 .. -7.0)
  addTerraceSlab(9.9, 7.2, -8.55, -24.4);  // West flank beside pit (x: -13.5 .. -3.6)
  addTerraceSlab(9.9, 7.2, 8.55, -24.4);   // East flank beside pit (x: 3.6 .. 13.5)
  addTerraceSlab(9.8, 3.4, 0, -29.7);      // North apse terrace behind pit (z: -31.4 .. -28.0)

  // Sunken Chess Court pit floor (bottom at y = -0.60)
  const chessPitCenterZ = -24.4;
  const pitHalf = 3.6;
  const pitFloorY = -0.6;
  const pitFloor = new THREE.Mesh(
    new THREE.BoxGeometry(7.24, 0.14, 7.24),
    terraceMat
  );
  pitFloor.position.set(0, pitFloorY - 0.07, chessPitCenterZ);
  pitFloor.receiveShadow = true;
  scene.add(pitFloor);

  // Stone retaining walls lining the 4 sides of the sunken chess pit
  const pitWallConfigs: Array<[number, number, number, number]> = [
    [0, chessPitCenterZ + pitHalf + 0.11, 7.42, 0.22], // South wall
    [0, chessPitCenterZ - pitHalf - 0.11, 7.42, 0.22], // North wall
    [-pitHalf - 0.11, chessPitCenterZ, 0.22, 7.2],     // West wall
    [pitHalf + 0.11, chessPitCenterZ, 0.22, 7.2],      // East wall
  ];
  pitWallConfigs.forEach(([wx, wz, ww, wd]) => {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(ww, 0.6, wd),
      exteriorStoneMat
    );
    wall.position.set(wx, -0.32, wz);
    wall.receiveShadow = true;
    wall.castShadow = true;
    scene.add(wall);
    occluders.push(wall);
  });

  // Low carved stone coping curbs along the middle of each pit side (leaving all 4 corners open for stairs)
  const pitCopingMat = new THREE.MeshStandardMaterial({
    color: 0x4b4844,
    roughness: 0.78,
  });
  const pitCurbSpecs: Array<[number, number, number, number]> = [
    [0, chessPitCenterZ + pitHalf + 0.15, 4.32, 0.24],
    [0, chessPitCenterZ - pitHalf - 0.15, 4.32, 0.24],
    [-pitHalf - 0.15, chessPitCenterZ, 0.24, 4.32],
    [pitHalf + 0.15, chessPitCenterZ, 0.24, 4.32],
  ];
  pitCurbSpecs.forEach(([cx, cz, cw, cd]) => {
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(cw, 0.18, cd),
      pitCopingMat
    );
    curb.position.set(cx, 0.06, cz);
    curb.castShadow = true;
    curb.receiveShadow = true;
    scene.add(curb);
    colliders.push({
      minX: cx - cw * 0.5,
      maxX: cx + cw * 0.5,
      minZ: cz - cd * 0.5,
      maxZ: cz + cd * 0.5,
    });
  });

  // 4 Corner 3-step stone staircases descending from courtyard terrace (-0.02) to pit floor (-0.60)
  const cornerSigns: Array<[number, number]> = [
    [-1, -1], // NW corner
    [1, -1],  // NE corner
    [-1, 1],  // SW corner
    [1, 1],   // SE corner
  ];
  const stepSpecs = [
    { inset: 0.48, topY: -0.165 },
    { inset: 0.96, topY: -0.31 },
    { inset: 1.44, topY: -0.455 },
  ];
  cornerSigns.forEach(([sx, sz]) => {
    stepSpecs.forEach(({ inset, topY }) => {
      const bodyHeight = topY - pitFloorY - 0.02;
      const shape = new THREE.Shape();
      // Shape (x, y) rotates around X by -PI/2 -> world (x, z, -y)
      const ax = sx * pitHalf;
      const ay = -sz * pitHalf;
      const bx = sx * (pitHalf - inset);
      const by = -sz * pitHalf;
      const cxPt = sx * pitHalf;
      const cyPt = -sz * (pitHalf - inset);

      shape.moveTo(ax, ay);
      if (sx * sz < 0) {
        shape.lineTo(bx, by);
        shape.lineTo(cxPt, cyPt);
      } else {
        shape.lineTo(cxPt, cyPt);
        shape.lineTo(bx, by);
      }
      shape.closePath();

      const riserGeo = new THREE.ExtrudeGeometry(shape, {
        depth: bodyHeight,
        bevelEnabled: false,
      });
      riserGeo.rotateX(-Math.PI / 2);
      const riser = new THREE.Mesh(riserGeo, exteriorStoneMat);
      riser.position.set(0, pitFloorY, chessPitCenterZ);
      riser.castShadow = true;
      riser.receiveShadow = true;
      scene.add(riser);

      const treadGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.008,
        bevelSegments: 1,
      });
      treadGeo.rotateX(-Math.PI / 2);
      const tread = new THREE.Mesh(treadGeo, pitCopingMat);
      tread.position.set(0, topY - 0.022, chessPitCenterZ);
      tread.castShadow = true;
      tread.receiveShadow = true;
      scene.add(tread);
    });
  });

  // Rolling gothic meadow extending into horizon fog
  const meadowGeo = new THREE.PlaneGeometry(180, 180, 72, 72);
  meadowGeo.rotateX(-Math.PI / 2);
  const posAttr = meadowGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i) - 20;
    posAttr.setZ(i, vz);
    posAttr.setY(i, groundHeightAt(vx, vz));
  }
  meadowGeo.computeVertexNormals();

  const meadowMat = new THREE.MeshStandardMaterial({
    map: surface('meadow-map', 18, 18),
    roughness: 0.94,
    metalness: 0.0,
  });
  const meadow = new THREE.Mesh(meadowGeo, meadowMat);
  meadow.receiveShadow = true;
  scene.add(meadow);

  // Low weathered stone terrace parapet + chess apse parapet
  addWallBox(-13.4, 0.25, -17.5, 0.45, 0.55, 21, exteriorStoneMat);
  addWallBox(13.4, 0.25, -17.5, 0.45, 0.55, 21, exteriorStoneMat);
  addWallBox(-9.15, 0.25, -28.0, 8.7, 0.55, 0.45, exteriorStoneMat);
  addWallBox(9.15, 0.25, -28.0, 8.7, 0.55, 0.45, exteriorStoneMat);
  addWallBox(0, 0.25, -31.2, 10.2, 0.55, 0.45, exteriorStoneMat);
  addWallBox(-4.9, 0.25, -29.6, 0.45, 0.55, 3.4, exteriorStoneMat);
  addWallBox(4.9, 0.25, -29.6, 0.45, 0.55, 3.4, exteriorStoneMat);

  // Wrought-iron gothic railings along the terrace edges
  [-13.4, 13.4].forEach((rx) => {
    addWallBox(rx, 0.92, -17.5, 0.05, 0.05, 20.6, wroughtIronMat, false);
    const rails = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.015, 0.018, 0.48, 6), wroughtIronMat, 17
    );
    for (let i = 0; i < rails.count; i++) {
      rails.setMatrixAt(i, new THREE.Matrix4().makeTranslation(rx, 0.72, -27.2 + i * 1.2));
    }
    gardenDetails.add(rails);
  });

  // Obsidian Reflecting Pool
  const poolBasin = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 0.14, 5.6),
    new THREE.MeshStandardMaterial({ color: 0x101316, roughness: 0.35 })
  );
  poolBasin.position.set(0, -0.1, -16.5);
  poolBasin.receiveShadow = true;
  scene.add(poolBasin);

  const copingMat = new THREE.MeshStandardMaterial({
    color: 0x4b4844,
    roughness: 0.78,
  });
  const copingN = new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.16, 0.35), copingMat);
  copingN.position.set(0, 0.02, -19.45);
  scene.add(copingN);
  const copingS = new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.16, 0.35), copingMat);
  copingS.position.set(0, 0.02, -13.55);
  scene.add(copingS);
  const copingW = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 5.6), copingMat);
  copingW.position.set(-4.38, 0.02, -16.5);
  scene.add(copingW);
  const copingE = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 5.6), copingMat);
  copingE.position.set(4.38, 0.02, -16.5);
  scene.add(copingE);
  colliders.push({ minX: -4.6, maxX: 4.6, minZ: -19.6, maxZ: -13.4 });

  // Animated dark reflective water surface via onBeforeCompile
  const waterUniforms = { uTime: { value: 0 } };
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2c36,
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.88,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uTime;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float wave = sin(position.x * 2.2 + uTime * 1.4) * 0.012 + cos(position.y * 2.6 - uTime * 1.1) * 0.01;
      transformed.z += wave;`
    );
  };
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 5.4, 32, 24),
    waterMat
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, 0.01, -16.5);
  scene.add(waterMesh);

  // ================= 5. INDOOR & PRETTY GOTHIC OUTDOOR PLANTS =================
  const indoorPlantSpecs: Array<{
    variant: 'fiddle' | 'palm' | 'sansevieria';
    pos: [number, number, number];
  }> = [
    { variant: 'fiddle', pos: [-4.8, 0, -5.2] },
    { variant: 'fiddle', pos: [4.8, 0, -5.2] },
    { variant: 'sansevieria', pos: [19.4, 0, -5.5] },
    { variant: 'palm', pos: [8.8, 0, 5.5] },
    { variant: 'palm', pos: [-9.0, 0, -5.4] },
    { variant: 'sansevieria', pos: [-19.4, 0, 5.4] },
  ];
  indoorPlantSpecs.forEach((spec) => {
    const plant = createIndoorPlant(spec.variant, assets);
    plant.position.set(...spec.pos);
    scene.add(plant);
    colliders.push({
      minX: spec.pos[0] - 0.5,
      maxX: spec.pos[0] + 0.5,
      minZ: spec.pos[2] - 0.5,
      maxZ: spec.pos[2] + 0.5,
    });
  });

  // Hero Courtyard Weeping Willows, Twisted Gothic Oaks & Black Cypresses
  const courtyardTrees: Array<{
    species: 'willow' | 'cypress' | 'gothic_oak';
    pos: [number, number, number];
    scale: number;
  }> = [
    { species: 'willow', pos: [-8.2, 0, -21.2], scale: 1.05 },
    { species: 'willow', pos: [8.2, 0, -21.2], scale: 0.98 },
    { species: 'gothic_oak', pos: [-11.4, 0, -17.5], scale: 0.95 },
    { species: 'gothic_oak', pos: [11.4, 0, -17.5], scale: 0.95 },
    { species: 'cypress', pos: [-11.8, 0, -10.8], scale: 1.04 },
    { species: 'cypress', pos: [11.8, 0, -10.8], scale: 1.08 },
    { species: 'cypress', pos: [-10.5, 0, -25.8], scale: 0.96 },
    { species: 'cypress', pos: [10.5, 0, -25.8], scale: 0.98 },
  ];
  courtyardTrees.forEach((t, idx) => {
    deferAt(t.pos[0], t.pos[2])(() => {
      const tree = createOutdoorTree(t.species, assets);
      tree.position.set(t.pos[0], t.pos[1], t.pos[2]);
      tree.scale.setScalar(t.scale);
      tree.rotation.y = (idx * 1.37 + (t.pos[0] > 0 ? 2.4 : 0.35)) % (Math.PI * 2);
      batchStaticParts(tree);
      gardenDetails.add(tree);
    });
    colliders.push({
      minX: t.pos[0] - 0.75,
      maxX: t.pos[0] + 0.75,
      minZ: t.pos[2] - 0.75,
      maxZ: t.pos[2] + 0.75,
    });
  });

  // Pretty & Gothic Rose Bushes + Wrought-Iron Obelisks framing garden beds
  const roseSpecs: Array<{
    tone: 'crimson' | 'blush_ivory';
    obelisk: boolean;
    pos: [number, number, number];
  }> = [
    { tone: 'crimson', obelisk: true, pos: [-9.6, 0.11, -13.2] },
    { tone: 'blush_ivory', obelisk: false, pos: [-10.8, 0.11, -14.8] },
    { tone: 'crimson', obelisk: false, pos: [-9.4, 0.11, -16.6] },
    { tone: 'crimson', obelisk: true, pos: [-10.8, 0.11, -23.5] },
    { tone: 'crimson', obelisk: true, pos: [9.6, 0.11, -13.2] },
    { tone: 'blush_ivory', obelisk: false, pos: [10.8, 0.11, -14.8] },
    { tone: 'crimson', obelisk: false, pos: [9.4, 0.11, -16.6] },
    { tone: 'blush_ivory', obelisk: true, pos: [10.8, 0.11, -23.5] },
  ];
  roseSpecs.forEach((r) => {
    deferAt(r.pos[0], r.pos[2])(() => {
      const bush = createGothicRoseBush(r.tone, r.obelisk, assets);
      bush.position.set(...r.pos);
      batchStaticParts(bush);
      gardenDetails.add(bush);
    });
  });

  // Fluted Gothic Stone Urns (Crimson Lilies, Silver Ferns, Trailing Ivy)
  const urnSpecs: Array<{
    variant: 'crimson_lily' | 'silver_fern' | 'ivy_urn';
    pos: [number, number, number];
  }> = [
    { variant: 'crimson_lily', pos: [-4.1, 0, -8.5] },
    { variant: 'crimson_lily', pos: [4.1, 0, -8.5] },
    { variant: 'ivy_urn', pos: [-4.9, 0, -13.3] },
    { variant: 'ivy_urn', pos: [4.9, 0, -13.3] },
    { variant: 'silver_fern', pos: [-4.9, 0, -19.7] },
    { variant: 'silver_fern', pos: [4.9, 0, -19.7] },
  ];
  urnSpecs.forEach((u) => {
    deferAt(u.pos[0], u.pos[2])(() => {
      const urn = createGothicUrnPlanter(u.variant, assets);
      urn.position.set(...u.pos);
      gardenDetails.add(urn);
    });
    colliders.push({
      minX: u.pos[0] - 0.42,
      maxX: u.pos[0] + 0.42,
      minZ: u.pos[2] - 0.42,
      maxZ: u.pos[2] + 0.42,
    });
  });

  // Gothic Garden Stone Lantern Posts with warm glowing amber PointLights
  const lanternLights: THREE.PointLight[] = [];
  const lanternCoords: Array<[number, number, number]> = [
    [-4.9, 0, -11.6],
    [4.9, 0, -11.6],
    [-4.9, 0, -21.4],
    [4.9, 0, -21.4],
    [-4.35, 0, -28.4],
    [4.35, 0, -28.4],
  ];
  lanternCoords.forEach(([lx, ly, lz]) => {
    const lantern = createGothicLanternPost(assets);
    lantern.position.set(lx, ly, lz);
    scene.add(lantern);
    const lLight = new THREE.PointLight(0xffb563, 4.5, 10, 1.8);
    lLight.position.set(lx, 1.95, lz);
    scene.add(lLight);
    lanternLights.push(lLight);
  });

  // Stone garden beds & InstancedMesh gothic heather, dark ferns & distant pine forest
  const bedMat = new THREE.MeshStandardMaterial({
    color: 0x29231d,
    roughness: 0.95,
  });
  [
    [-10.4, -18.5, 3.6, 12.2],
    [10.4, -18.5, 3.6, 12.2],
  ].forEach(([bx, bz, bw, bd]) => {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.16, bd), bedMat);
    bed.position.set(bx, 0.04, bz);
    bed.receiveShadow = true;
    scene.add(bed);
  });

  // Garden bed plantings: orchid.glb, peace_lilies_spathiphyllum.glb, plant_pack.glb & matching curved-leaf botanicals
  const bedSpeciesCycle: GardenBedSpecies[] = [
    'orchid',
    'peace_lily',
    'pack_06',
    'woodland_fern',
    'pack_07',
    'dark_iris',
    'pack_08',
    'silver_hosta',
    'pack_09',
    'pack_10',
  ];
  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const sideSign = sideIdx === 0 ? -1 : 1;
    for (let i = 0; i < 16; i++) {
      let px = sideSign * (10.35 - ((i % 3) - 1) * 0.9);
      const pz = -12.8 - i * 0.74;
      // Nudge clear of the bed oak trunk at (±11.4, -17.5)
      if (Math.hypot(px - sideSign * 11.4, pz + 17.5) < 0.95) {
        px = sideSign * 9.55;
      }
      const species = bedSpeciesCycle[(i * 3 + sideIdx * 5) % bedSpeciesCycle.length];
      deferAt(px, pz)(() => {
        const plant = createGardenBedPlant(species, assets, sideIdx * 100 + i + 1, deferAt(px, pz));
        plant.position.set(px, 0.11, pz);
        plant.rotation.y = ((i * 1.618 + sideIdx * 2.1) % (Math.PI * 2));
        const scale = 0.86 + ((i * 17 + sideIdx * 7) % 35) / 100;
        plant.scale.setScalar(scale);
        gardenDetails.add(plant);
      });
    }
  }

  const perimeterCount = 46;
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // Distant perimeter woodland inspired by tree_low_poly_lowpoly.glb (tapered mottled trunks + airy folded sprig crowns)
  const perimeterTpl = createPerimeterTreeTemplates(assets);
  const perimeterTrunkInst = new THREE.InstancedMesh(
    perimeterTpl.trunkGeo,
    perimeterTpl.barkMat,
    perimeterCount
  );
  perimeterTrunkInst.castShadow = true;
  perimeterTrunkInst.receiveShadow = true;

  const perimeterCanopyInst = new THREE.InstancedMesh(
    perimeterTpl.canopyGeo,
    perimeterTpl.canopyMat,
    perimeterCount
  );
  perimeterCanopyInst.castShadow = true;
  perimeterCanopyInst.receiveShadow = true;

  for (let i = 0; i < perimeterCount; i++) {
    const angle = -Math.PI * 0.96 + (i / (perimeterCount - 1)) * Math.PI * 0.92;
    const radius = 36 + (i % 5) * 7.5;
    const gx = Math.cos(angle) * radius;
    let gz = Math.sin(angle) * radius - 15;
    if (gx > -26.5 && gx < 35.5 && gz > -12.0) {
      gz = -12.5 - (i % 3) * 3.2;
    }
    const gy = groundHeightAt(gx, gz);
    const scaleY = 1.05 + (i % 4) * 0.22;
    const scaleXZ = scaleY * (0.9 + ((i * 7) % 3) * 0.1);
    dummy.position.set(gx, gy - 0.08, gz);
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.rotation.y = i * 1.17;
    dummy.updateMatrix();
    perimeterTrunkInst.setMatrixAt(i, dummy.matrix);
    perimeterCanopyInst.setMatrixAt(i, dummy.matrix);

    tint.setHSL(0.24 + (i % 4) * 0.02, 0.14, 0.78 + (i % 3) * 0.08);
    perimeterCanopyInst.setColorAt(i, tint);
  }
  perimeterTrunkInst.instanceMatrix.needsUpdate = true;
  perimeterTrunkInst.computeBoundingSphere();
  perimeterCanopyInst.instanceMatrix.needsUpdate = true;
  if (perimeterCanopyInst.instanceColor) perimeterCanopyInst.instanceColor.needsUpdate = true;
  perimeterCanopyInst.computeBoundingSphere();
  scene.add(perimeterTrunkInst);
  scene.add(perimeterCanopyInst);

  // Mossy granite boulders around outer meadow
  const boulderGeo = new THREE.DodecahedronGeometry(1.1, 1);
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0x3f3c38,
    roughness: 0.92,
  });
  for (let i = 0; i < 14; i++) {
    const ang = -Math.PI * 0.95 + (i / 13) * Math.PI * 0.9;
    const rad = 22 + (i % 3) * 5;
    const bx = Math.cos(ang) * rad;
    let bz = Math.sin(ang) * rad - 16;
    if (bx > -25.5 && bx < 34.5 && bz > -11.5) {
      bz = -12.5 - (i % 2) * 2.5;
    }
    const boulder = new THREE.Mesh(boulderGeo, boulderMat);
    boulder.position.set(bx, groundHeightAt(bx, bz) + 0.35, bz);
    boulder.scale.set(1.2, 0.65, 0.95);
    boulder.rotation.y = i * 0.9;
    boulder.receiveShadow = true;
    scene.add(boulder);
  }

  // ================= 6. EXHIBITS + DEDICATED WALL ART SPOTLIGHTS =================
  const exhibitsMap = new Map<string, ExhibitSceneHandle>();
  const clickables: THREE.Object3D[] = [];
  const rotatingArtifacts: THREE.Object3D[] = [];
  const paintingLights = Array.from({ length: 4 }, () => {
    const light = new THREE.SpotLight(0xffdfb3, 14, 8.5, Math.PI / 5.2, 0.72, 1.75);
    scene.add(light, light.target);
    return light;
  });
  const wallSpotlights = [...paintingLights];
  const paintings: { lamp: THREE.Vector3; target: THREE.Vector3; color: number; score: number }[] = [];
  const viewDirection = new THREE.Vector3();
  const toPainting = new THREE.Vector3();
  function updatePaintingLights(camera: THREE.Camera) {
    camera.getWorldDirection(viewDirection);
    for (const painting of paintings) {
      toPainting.subVectors(painting.target, camera.position);
      const distance = toPainting.length();
      const facing = toPainting.dot(viewDirection) / Math.max(distance, 0.01);
      painting.score = distance + 8 * (1 - facing);
    }
    paintings.sort((a, b) => a.score - b.score);
    paintingLights.forEach((light, index) => {
      const painting = paintings[index];
      if (!painting) return;
      light.position.copy(painting.lamp);
      light.target.position.copy(painting.target);
      light.color.setHex(painting.color);
    });
  }
  const caseGlass: THREE.MeshPhysicalMaterial[] = [];
  function setBalancedGlass(balanced: boolean) {
    for (const material of caseGlass) {
      const simple = balanced || isSoftwareGl;
      material.transmission = simple ? 0 : 0.94;
      material.opacity = simple ? 0.28 : 1;
    }
  }
  const vitrineLights: THREE.PointLight[] = [];

  INITIAL_EXHIBITS.forEach((item) => {
    const exhibit = { ...item };
    const root = new THREE.Group();
    root.position.set(...exhibit.position);
    root.rotation.y = exhibit.rotationY;
    scene.add(root);

    if (exhibit.kind === 'media_screen') {
      const mediaScreenHandle = createMediaScreenGroup(exhibit, assets);
      root.add(mediaScreenHandle.group);
      clickables.push(mediaScreenHandle.hitProxy);
      clickables.push(mediaScreenHandle.headphoneHitProxy);

      const screenGlowLight = new THREE.PointLight(0xdce4f0, 0.75, 4.6, 2.0);
      screenGlowLight.position.set(0, 0, 0.72);
      root.add(screenGlowLight);

      root.updateMatrixWorld(true);
      const headphoneWorldPos = new THREE.Vector3();
      mediaScreenHandle.headphoneGroup.getWorldPosition(headphoneWorldPos);

      // Oriented floor collider covering low plinth
      const halfSpan = (exhibit.artworkSize?.[0] ?? 1.35) * 0.5 + 0.08;
      const cosR = Math.cos(exhibit.rotationY);
      const sinR = Math.sin(exhibit.rotationY);
      const localOffZ = 0.16;
      const cx = exhibit.position[0] + localOffZ * sinR;
      const cz = exhibit.position[2] + localOffZ * cosR;
      colliders.push({
        minX: 0,
        maxX: 0,
        minZ: 0,
        maxZ: 0,
        obb: {
          cx,
          cz,
          halfW: halfSpan,
          halfD: 0.24,
          cosY: cosR,
          sinY: sinR,
        },
      });

      exhibitsMap.set(exhibit.id, {
        group: root,
        exhibit,
        hitProxy: mediaScreenHandle.hitProxy,
        mediaScreenHandle,
        screenGlowLight,
        headphoneWorldPos,
        plinthHeight: 0,
      });
    } else if (exhibit.kind === 'painting') {
      const artworkHandle = createWallArtworkGroup(
        exhibit, assets, exhibit.roomId === 'rotunda'
          ? (load) => load()
          : deferAt(exhibit.position[0], exhibit.position[2])
      );
      root.add(artworkHandle.group);
      clickables.push(artworkHandle.hitProxy);

      const [artW, artH] = exhibit.artworkSize ?? [2.0, 1.5];
      paintings.push({
        lamp: root.localToWorld(new THREE.Vector3(0, artH * 0.65 + 1.15, exhibit.easelDisplay ? 1.85 : 1.65)),
        target: root.localToWorld(new THREE.Vector3(0, -0.05, 0.04)),
        color: exhibit.easelDisplay ? 0xfff0dc : 0xffdfb3,
        score: 0,
      });

      if (exhibit.easelDisplay) {
        const cosR = Math.abs(Math.cos(exhibit.rotationY));
        const sinR = Math.abs(Math.sin(exhibit.rotationY));
        const baseW = artW * 0.96;
        const baseD = 0.88;
        const halfW = (baseW * cosR + baseD * sinR) * 0.5 + 0.14;
        const halfD = (baseW * sinR + baseD * cosR) * 0.5 + 0.14;
        const cx = exhibit.position[0] - Math.sin(exhibit.rotationY) * -0.14;
        const cz = exhibit.position[2] - Math.cos(exhibit.rotationY) * -0.14;
        colliders.push({
          minX: cx - halfW,
          maxX: cx + halfW,
          minZ: cz - halfD,
          maxZ: cz + halfD,
        });
      }

      exhibitsMap.set(exhibit.id, {
        group: root,
        exhibit,
        hitProxy: artworkHandle.hitProxy,
        artworkHandle,
        plinthHeight: 0,
      });
    } else {
      const [customW, customH, customD] = exhibit.plinthSize ?? [0, 0, 0];
      const plinthH = exhibit.plinthSize
        ? customH
        : exhibit.plinthHeight ?? 1.0;
      const isGlass = exhibit.kind === 'artifact_glass';
      const [vw, vh, vd] = exhibit.vitrineSize ?? [1.0, 1.1, 1.0];
      const plinthW = exhibit.plinthSize
        ? customW
        : isGlass
        ? vw + 0.08
        : exhibit.id === 'art-sundial'
        ? 1.8
        : 0.92;
      const plinthD = exhibit.plinthSize
        ? customD
        : isGlass
        ? vd + 0.08
        : exhibit.id === 'art-sundial'
        ? 1.8
        : 0.92;

      const tone =
        exhibit.roomId === 'east_salon' || exhibit.roomId === 'west_vault'
          ? 'basalt'
          : exhibit.roomId === 'courtyard'
          ? 'limestone'
          : 'travertine';

      const isGroundMonument =
        exhibit.id === 'art-sundial' ||
        exhibit.id === 'art-chessboard' ||
        exhibit.id === 'art-cairn';
      if (!isGroundMonument) {
        const plinth = createPlinthGroup(plinthW, plinthH, plinthD, tone, assets);
        root.add(plinth);
      }

      if (isGlass) {
        const { group: vitrine, glassMaterial } = createGlassVitrineGroup(vw, vh, vd, isSoftwareGl);
        caseGlass.push(glassMaterial);
        vitrine.position.y = plinthH;
        root.add(vitrine);

        // Warm interior reliquary glow (rose-tinted for the orchid mantis bower)
        const isOrchid = exhibit.artifactVariant === 'orchid_mantis';
        const isBagelLump = exhibit.artifactVariant === 'bagel_lump';
        const isStrawberry = exhibit.artifactVariant === 'strawberry_figurine';
        const isPlaque = exhibit.artifactVariant === 'portrait_plaque';
        const isButterfly = exhibit.artifactVariant === 'butterfly_specimen';
        const isChalkStone = exhibit.artifactVariant === 'chalk_heart_stone';
        const vLight = new THREE.PointLight(
          isOrchid
            ? 0xffb3d6
            : isStrawberry || isPlaque || isButterfly || isChalkStone
            ? 0xfff3e0
            : 0xffdca3,
          isOrchid
            ? 4.2
            : isButterfly
            ? 4.9
            : isBagelLump || isStrawberry || isPlaque || isChalkStone
            ? 3.5
            : 2.8,
          isOrchid ? 4.4 : 4.0,
          1.7
        );
        vLight.position.set(
          0,
          plinthH + vh - 0.14,
          isOrchid
            ? 0.12
            : isBagelLump || isStrawberry || isPlaque || isButterfly || isChalkStone
            ? 0.22
            : 0
        );
        root.add(vLight);
        vitrineLights.push(vLight);
      }

      const artifactHolder = new THREE.Group();
      artifactHolder.position.y = isGroundMonument
        ? 0
        : isGlass
        ? plinthH + 0.035
        : plinthH;
      const buildArtifact = () => {
        if (artifactHolder.children.length) return;
        const model = createArtifactModel(
          exhibit.artifactVariant ?? 'guadalajara_cathedral',
          assets,
          deferAt(exhibit.position[0], exhibit.position[2])
        );
        artifactHolder.add(model);
        if (model.userData.rotatesSlowly) rotatingArtifacts.push(model);
      };
      if (exhibit.roomId === 'rotunda') buildArtifact();
      else deferAt(exhibit.position[0], exhibit.position[2])(buildArtifact);
      root.add(artifactHolder);

      // Hero open-air sculpture spotlight
      if (!isGlass && exhibit.roomId !== 'courtyard') {
        const isXenomorph = exhibit.artifactVariant === 'xenomorph';
        const heroSpot = new THREE.SpotLight(
          isXenomorph ? 0xd8e2f0 : 0xffe2b8,
          isXenomorph ? 24 : 18,
          9.5,
          Math.PI / 5.2,
          0.65,
          1.6
        );
        heroSpot.position.set(
          isXenomorph ? 1.65 : 0.8,
          plinthH + (isXenomorph ? 3.55 : 2.8),
          isXenomorph ? 1.85 : 1.4
        );
        heroSpot.target.position.set(
          0,
          plinthH + (isXenomorph ? 1.25 : 0.45),
          0
        );
        root.add(heroSpot);
        root.add(heroSpot.target);
        wallSpotlights.push(heroSpot);

        if (isXenomorph) {
          // Cool steel rim highlight from opposite flank to accentuate ribbed carapace & tail
          const rimSpot = new THREE.SpotLight(
            0xc7d7ea,
            18,
            8.5,
            Math.PI / 4.5,
            0.75,
            1.6
          );
          rimSpot.position.set(-1.6, plinthH + 3.25, -1.4);
          rimSpot.target.position.set(0, plinthH + 1.25, 0);
          root.add(rimSpot);
          root.add(rimSpot.target);
          wallSpotlights.push(rimSpot);
        }
      }

      if (exhibit.id !== 'art-sundial') {
        const margin = exhibit.id === 'art-chessboard' ? 0.02 : 0.14;
        const cosR = Math.abs(Math.cos(exhibit.rotationY));
        const sinR = Math.abs(Math.sin(exhibit.rotationY));
        const halfW = (plinthW * cosR + plinthD * sinR) * 0.5 + margin;
        const halfD = (plinthW * sinR + plinthD * cosR) * 0.5 + margin;
        colliders.push({
          minX: exhibit.position[0] - halfW,
          maxX: exhibit.position[0] + halfW,
          minZ: exhibit.position[2] - halfD,
          maxZ: exhibit.position[2] + halfD,
        });
      }

      const totalH =
        exhibit.id === 'art-sundial'
          ? 3.8
          : exhibit.id === 'art-chessboard'
          ? 1.05
          : exhibit.id === 'art-cairn'
          ? 1.25
          : exhibit.artifactVariant === 'xenomorph'
          ? plinthH + 2.25
          : plinthH + (isGlass ? vh : 1.0);
      const hitProxy = new THREE.Mesh(
        new THREE.BoxGeometry(plinthW + 0.25, totalH, plinthD + 0.25),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitProxy.position.y = totalH / 2;
      hitProxy.userData.exhibitId = exhibit.id;
      hitProxy.layers.enable(1);
      root.add(hitProxy);
      clickables.push(hitProxy);

      exhibitsMap.set(exhibit.id, {
        group: root,
        exhibit,
        hitProxy,
        artifactHolder,
        plinthHeight: isGroundMonument ? 0 : plinthH,
      });
    }
  });

  for (const handle of exhibitsMap.values()) {
    proxies.set(handle.hitProxy, handle.exhibit.roomId);
    if (handle.mediaScreenHandle) proxies.set(handle.mediaScreenHandle.headphoneHitProxy, handle.exhibit.roomId);
  }

  // Subtle floor selection ring indicator
  const hoverRingGeo = new THREE.RingGeometry(0.62, 0.72, 48);
  hoverRingGeo.rotateX(-Math.PI / 2);
  const hoverRingMat = new THREE.MeshBasicMaterial({
    color: 0xd2d8df,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const hoverRing = new THREE.Mesh(hoverRingGeo, hoverRingMat);
  hoverRing.visible = false;
  hoverRing.position.y = 0.025;
  scene.add(hoverRing);

  // ================= 7. DYNAMIC GOTHIC LIGHTING PRESETS =================
  function setLightingPreset(preset: LightingPreset) {
    renderer.shadowMap.needsUpdate = true;
    if (preset === 'twilight') {
      skyColor.setHex(0x161c26);
      scene.background = skyColor;
      (scene.fog as THREE.FogExp2).color.copy(skyColor);
      (scene.fog as THREE.FogExp2).density = 0.015;
      scene.environmentIntensity = 0.55;
      moonKeyLight.color.setHex(0x9cb8e3);
      moonKeyLight.intensity = 1.05;
      moonKeyLight.position.set(18, 26, -24);
      hemiLight.color.setHex(0x4b5e7c);
      hemiLight.groundColor.setHex(0x181513);
      hemiLight.intensity = 0.36;
      rotundaCoreLight.intensity = 11;
      eastSalonCoreLight.intensity = 9.5;
      westVaultCoreLight.intensity = 8.5;
      mediaCoreLight.intensity = 0.22;
      mediaRearCoreLight.intensity = 0.18;
      wallSpotlights.forEach((s) => (s.intensity = 14));
      vitrineLights.forEach((v) => (v.intensity = 2.8));
      lanternLights.forEach((l) => (l.intensity = 4.5));
    } else if (preset === 'candlelit') {
      skyColor.setHex(0x120e12);
      scene.background = skyColor;
      (scene.fog as THREE.FogExp2).color.copy(skyColor);
      (scene.fog as THREE.FogExp2).density = 0.018;
      scene.environmentIntensity = 0.42;
      moonKeyLight.color.setHex(0x7c8cb8);
      moonKeyLight.intensity = 0.55;
      moonKeyLight.position.set(-22, 18, -24);
      hemiLight.color.setHex(0x362a35);
      hemiLight.groundColor.setHex(0x120d0a);
      hemiLight.intensity = 0.24;
      rotundaCoreLight.intensity = 8.5;
      eastSalonCoreLight.intensity = 7.5;
      westVaultCoreLight.intensity = 7;
      mediaCoreLight.intensity = 0.14;
      mediaRearCoreLight.intensity = 0.12;
      wallSpotlights.forEach((s) => (s.intensity = 16.5));
      vitrineLights.forEach((v) => (v.intensity = 3.4));
      lanternLights.forEach((l) => (l.intensity = 6.2));
    } else {
      // Moody Gothic Overcast Dusk
      skyColor.setHex(0x3d4652);
      scene.background = skyColor;
      (scene.fog as THREE.FogExp2).color.copy(skyColor);
      (scene.fog as THREE.FogExp2).density = 0.012;
      scene.environmentIntensity = 0.78;
      moonKeyLight.color.setHex(0xd4dce8);
      moonKeyLight.intensity = 1.45;
      moonKeyLight.position.set(16, 28, -20);
      hemiLight.color.setHex(0x78879a);
      hemiLight.groundColor.setHex(0x2d2925);
      hemiLight.intensity = 0.52;
      rotundaCoreLight.intensity = 13;
      eastSalonCoreLight.intensity = 11.5;
      westVaultCoreLight.intensity = 10;
      mediaCoreLight.intensity = 0.32;
      mediaRearCoreLight.intensity = 0.26;
      wallSpotlights.forEach((s) => (s.intensity = 13));
      vitrineLights.forEach((v) => (v.intensity = 2.6));
      lanternLights.forEach((l) => (l.intensity = 3.2));
    }
  }

  // ================= 8. MULTI-SCREEN & HEADPHONE LISTENING ENGINE =================
  const DEFAULT_HEADPHONE_VOLUME = 0.26;
  const mediaListeners = new Set<(state: MediaPlayerState) => void>();

  interface ScreenRuntime {
    exhibitId: string;
    handle: MediaScreenHandle;
    glowLight: THREE.PointLight;
    headphoneWorldPos: THREE.Vector3;
    videoEl: HTMLVideoElement;
    videoTex: THREE.VideoTexture | null;
    poster: THREE.Texture | null;
    defaultVideo: string | undefined;
    wantsPlayback: boolean;
    userVolume: number;
    status: MediaScreenStatus;
  }

  const screensMap = new Map<string, ScreenRuntime>();
  let activeHeadphoneExhibitId: string | null = null;
  let headphoneSelectDist = 0;

  let mediaNearby = false;
  const primaryScreenId = 'screen-media-main';

  exhibitsMap.forEach((handle, id) => {
    if (handle.exhibit.kind !== 'media_screen' || !handle.mediaScreenHandle) return;
    const screenHandle = handle.mediaScreenHandle;
    const glowLight = handle.screenGlowLight ?? new THREE.PointLight(0xdce4f0, 0.75, 4.6, 2.0);
    const hpWorld = handle.headphoneWorldPos ?? new THREE.Vector3(...handle.exhibit.position);

    const videoEl = document.createElement('video');
    videoEl.playsInline = true;
    videoEl.defaultMuted = true;
    videoEl.preload = 'none';
    videoEl.crossOrigin = 'anonymous';
    videoEl.loop = true;
    videoEl.muted = true; // All videos play silently on repeat until a listener puts on headphones
    videoEl.volume = DEFAULT_HEADPHONE_VOLUME;

    const rt: ScreenRuntime = {
      exhibitId: id,
      handle: screenHandle,
      glowLight,
      headphoneWorldPos: hpWorld,
      videoEl,
      videoTex: null,
      poster: null,
      defaultVideo: handle.exhibit.customVideoUrl,
      wantsPlayback: false,
      userVolume: DEFAULT_HEADPHONE_VOLUME,
      status: {
        exhibitId: id,
        src: null,
        fileName: null,
        isPlaying: false,
        isMuted: true,
        volume: DEFAULT_HEADPHONE_VOLUME,
        loop: true,
        currentTime: 0,
        duration: 0,
        videoWidth: 0,
        videoHeight: 0,
        error: null,
      },
    };
    screensMap.set(id, rt);

    videoEl.addEventListener('loadedmetadata', () => {
      rt.status = {
        ...rt.status,
        duration: Number.isFinite(videoEl.duration) ? videoEl.duration : 0,
        videoWidth: videoEl.videoWidth || 0,
        videoHeight: videoEl.videoHeight || 0,
        error: null,
      };
      fitScreenMeshToVideoAspect(rt, videoEl.videoWidth, videoEl.videoHeight);
      emitMediaState();
    });

    videoEl.addEventListener('loadeddata', () => {
      attachVideoTexture(rt);
      emitMediaState();
    });

    videoEl.addEventListener('playing', () => {
      // Some mobile browsers skip loadeddata while saving data.
      if (!rt.videoTex) attachVideoTexture(rt);
      rt.status = { ...rt.status, isPlaying: true, error: null };
      rt.glowLight.intensity = 1.25;
      emitMediaState();
    });

    videoEl.addEventListener('ended', () => {
      if (videoEl.ended) rt.wantsPlayback = false;
    });

    videoEl.addEventListener('pause', () => {
      rt.status = { ...rt.status, isPlaying: false };
      rt.glowLight.intensity = rt.status.src ? 0.85 : 0.55;
      emitMediaState();
    });

    videoEl.addEventListener('timeupdate', () => {
      rt.status = {
        ...rt.status,
        currentTime: videoEl.currentTime || 0,
        duration: Number.isFinite(videoEl.duration) ? videoEl.duration : rt.status.duration,
      };
      emitMediaState();
    });

    videoEl.addEventListener('volumechange', () => {
      rt.status = {
        ...rt.status,
        isMuted: videoEl.muted,
        volume: rt.userVolume,
      };
      emitMediaState();
    });

    videoEl.addEventListener('error', () => {
      if (!rt.status.src) return;
      rt.status = {
        ...rt.status,
        isPlaying: false,
        error:
          'Could not decode video. Use an MP4/WebM file or a CORS-enabled direct video link.',
      };
      emitMediaState();
    });
  });

  function buildMediaSnapshot(): MediaPlayerState {
    const screens: Record<string, MediaScreenStatus> = {};
    screensMap.forEach((rt, id) => {
      screens[id] = { ...rt.status };
    });
    const focusId = activeHeadphoneExhibitId ?? primaryScreenId;
    const focus = screens[focusId] ?? Object.values(screens)[0] ?? {
      exhibitId: primaryScreenId,
      src: null,
      fileName: null,
      isPlaying: false,
      isMuted: true,
      volume: DEFAULT_HEADPHONE_VOLUME,
      loop: true,
      currentTime: 0,
      duration: 0,
      videoWidth: 0,
      videoHeight: 0,
      error: null,
    };
    return {
      ...focus,
      activeHeadphoneExhibitId,
      screens,
    };
  }

  function emitMediaState() {
    const snapshot = buildMediaSnapshot();
    mediaListeners.forEach((listener) => listener(snapshot));
  }

  function fitScreenMeshToVideoAspect(rt: ScreenRuntime, vw: number, vh: number) {
    if (vw <= 0 || vh <= 0) return;
    const vidAspect = vw / vh;
    const boxAspect = rt.handle.maxW / rt.handle.maxH;
    let targetW = rt.handle.maxW;
    let targetH = rt.handle.maxH;
    if (vidAspect > boxAspect) {
      targetH = targetW / vidAspect;
    } else {
      targetW = targetH * vidAspect;
    }
    rt.handle.surfaceMesh.scale.set(targetW, targetH, 1);
  }

  function applyScreenStandby(rt: ScreenRuntime) {
    rt.handle.surfaceMesh.scale.set(rt.handle.maxW, rt.handle.maxH, 1);
    if (rt.defaultVideo && rt.status.src === rt.defaultVideo && !rt.poster) {
      rt.poster = textureLoader.load(assetUrl(`/assets/screen-posters/${rt.exhibitId}.webp`));
      rt.poster.colorSpace = THREE.SRGBColorSpace;
    }
    const still = (rt.status.src === rt.defaultVideo && rt.poster) || rt.handle.standbyTexture;
    rt.handle.surfaceMat.map = still;
    rt.handle.surfaceMat.emissiveMap = still;
    rt.handle.surfaceMat.emissiveIntensity = 0.72;
    rt.handle.surfaceMat.needsUpdate = true;
    rt.glowLight.intensity = 0.55;
    if (rt.videoTex) {
      rt.videoTex.dispose();
      rt.videoTex = null;
    }
  }

  function attachVideoTexture(rt: ScreenRuntime) {
    if (rt.videoTex) {
      rt.videoTex.dispose();
    }
    const vTex = new THREE.VideoTexture(rt.videoEl);
    vTex.colorSpace = THREE.SRGBColorSpace;
    vTex.minFilter = THREE.LinearFilter;
    vTex.magFilter = THREE.LinearFilter;
    vTex.generateMipmaps = false;
    rt.videoTex = vTex;

    rt.handle.surfaceMat.map = vTex;
    rt.handle.surfaceMat.emissiveMap = vTex;
    rt.handle.surfaceMat.emissiveIntensity = 0.96;
    rt.handle.surfaceMat.needsUpdate = true;
    rt.glowLight.intensity = 1.25;
  }

  function deselectHeadphones() {
    if (!activeHeadphoneExhibitId) return;
    activeHeadphoneExhibitId = null;
    headphoneSelectDist = 0;
    screensMap.forEach((rt) => {
      rt.handle.setHeadphoneActive(false);
      rt.videoEl.muted = true;
      rt.status = { ...rt.status, isMuted: true };
    });
    emitMediaState();
  }

  function selectHeadphones(exhibitId: string, camX = 24.5, camZ = 0) {
    const targetRt = screensMap.get(exhibitId);
    if (!targetRt) return;
    activeHeadphoneExhibitId = exhibitId;
    headphoneSelectDist = Math.hypot(
      camX - targetRt.headphoneWorldPos.x,
      camZ - targetRt.headphoneWorldPos.z
    );
    screensMap.forEach((rt, id) => {
      const isActive = id === exhibitId;
      rt.handle.setHeadphoneActive(isActive);
      rt.videoEl.muted = !isActive;
      if (isActive) rt.videoEl.volume = rt.userVolume;
      rt.status = { ...rt.status, isMuted: !isActive };
    });
    if (targetRt.videoEl.paused) {
      targetRt.wantsPlayback = true;
      void syncPlayback(targetRt);
    }
    emitMediaState();
  }

  function toggleHeadphones(exhibitId: string, camX: number, camZ: number) {
    if (activeHeadphoneExhibitId === exhibitId) {
      deselectHeadphones();
    } else {
      selectHeadphones(exhibitId, camX, camZ);
    }
  }

  function resumeBlockedScreens() {
    if (!mediaNearby) return;
    screensMap.forEach(rt => {
      if (rt.wantsPlayback && rt.videoEl.paused && !rt.videoEl.error) {
        void syncPlayback(rt);
      }
    });
  }
  window.addEventListener('click', resumeBlockedScreens);
  window.addEventListener('keydown', resumeBlockedScreens);

  async function syncPlayback(rt: ScreenRuntime) {
    const { videoEl, status } = rt;
    if (!mediaNearby || !status.src) {
      videoEl.pause();
      return;
    }
    if (!videoEl.hasAttribute('src') || videoEl.error) {
      videoEl.preload = 'auto';
      videoEl.src = assetUrl(status.src);
      videoEl.load();
    }
    if (!rt.wantsPlayback) {
      videoEl.pause();
      return;
    }
    try {
      await videoEl.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      if (!mediaNearby || !rt.wantsPlayback || rt.status.src !== status.src) return;
      const blocked = error instanceof DOMException && error.name === 'NotAllowedError';
      rt.wantsPlayback = blocked;
      rt.status = { ...rt.status, error: blocked
        ? 'Tap the gallery or press a key to start playback.'
        : 'Playback could not start. Select Play to retry.' };
      emitMediaState();
    }
  }

  function setMediaNearby(nearby: boolean) {
    if (mediaNearby === nearby) return;
    mediaNearby = nearby;
    if (!nearby) deselectHeadphones();
    screensMap.forEach((rt) => { void syncPlayback(rt); });
  }

  function loadMediaVideo(
    url: string,
    fileName: string | null = null,
    autoPlay = true,
    exhibitId = primaryScreenId
  ) {
    const rt = screensMap.get(exhibitId);
    const requested = url.trim();
    // Older saved exhibits may refer to a previous bundled media directory.
    const trimmed = rt?.defaultVideo && requested.startsWith('/assets/') &&
      requested.split('/').pop() === rt.defaultVideo.split('/').pop()
      ? rt.defaultVideo : requested;
    if (!rt || !trimmed || rt.status.src === trimmed) return;
    const isListeningThis = activeHeadphoneExhibitId === exhibitId;
    rt.videoEl.pause();
    if (rt.videoEl.hasAttribute('src')) {
      rt.videoEl.removeAttribute('src');
      rt.videoEl.load();
    }
    rt.wantsPlayback = autoPlay;
    rt.videoEl.loop = rt.status.loop;
    rt.videoEl.muted = !isListeningThis;
    rt.videoEl.volume = rt.userVolume;
    rt.status = {
      ...rt.status,
      src: trimmed,
      fileName: fileName ?? trimmed.split('/').pop()?.split('?')[0] ?? 'Custom Video',
      isPlaying: false,
      isMuted: !isListeningThis,
      currentTime: 0,
      duration: 0,
      videoWidth: 0,
      videoHeight: 0,
      error: null,
    };
    applyScreenStandby(rt);
    emitMediaState();
    void syncPlayback(rt);
  }

  function clearMediaVideo(exhibitId = primaryScreenId) {
    const rt = screensMap.get(exhibitId);
    if (!rt) return;
    if (activeHeadphoneExhibitId === exhibitId) {
      deselectHeadphones();
    }
    rt.videoEl.pause();
    rt.videoEl.removeAttribute('src');
    rt.videoEl.load();
    rt.wantsPlayback = false;
    rt.status = {
      ...rt.status,
      src: null,
      fileName: null,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      videoWidth: 0,
      videoHeight: 0,
      error: null,
    };
    applyScreenStandby(rt);
    emitMediaState();
  }

  async function toggleMediaPlay(exhibitId = primaryScreenId) {
    const rt = screensMap.get(exhibitId);
    if (!rt?.status.src || !mediaNearby) return;
    rt.wantsPlayback = rt.videoEl.paused;
    await syncPlayback(rt);
  }

  function setMediaMuted(
    muted: boolean,
    exhibitId = primaryScreenId,
    camX = 24.5,
    camZ = 0
  ) {
    if (muted) {
      if (activeHeadphoneExhibitId === exhibitId) {
        deselectHeadphones();
      } else {
        const rt = screensMap.get(exhibitId);
        if (rt) {
          rt.videoEl.muted = true;
          rt.status = { ...rt.status, isMuted: true };
          emitMediaState();
        }
      }
    } else {
      selectHeadphones(exhibitId, camX, camZ);
    }
  }

  function setMediaVolume(volume: number, exhibitId = primaryScreenId) {
    const rt = screensMap.get(exhibitId);
    if (!rt) return;
    const clamped = Math.max(0, Math.min(1, volume));
    rt.userVolume = clamped;
    rt.videoEl.volume = clamped;
    rt.status = { ...rt.status, volume: clamped };
    emitMediaState();
  }

  function setMediaLoop(loop: boolean, exhibitId = primaryScreenId) {
    const rt = screensMap.get(exhibitId);
    if (!rt) return;
    rt.videoEl.loop = loop;
    rt.status = { ...rt.status, loop };
    emitMediaState();
  }

  function seekMedia(timeSec: number, exhibitId = primaryScreenId) {
    const rt = screensMap.get(exhibitId);
    if (!rt || !rt.status.src || !Number.isFinite(timeSec)) return;
    rt.videoEl.currentTime = Math.max(0, Math.min(rt.status.duration || timeSec, timeSec));
    rt.status = { ...rt.status, currentTime: rt.videoEl.currentTime };
    emitMediaState();
  }

  function updateSpatialAudio(camX: number, camZ: number) {
    if (!activeHeadphoneExhibitId) return;
    const rt = screensMap.get(activeHeadphoneExhibitId);
    if (!rt) {
      deselectHeadphones();
      return;
    }
    const dist = Math.hypot(
      camX - rt.headphoneWorldPos.x,
      camZ - rt.headphoneWorldPos.z
    );
    const maxListenDist = Math.max(4.6, headphoneSelectDist + 1.5);
    if (camX < 20.8 || dist > maxListenDist) {
      deselectHeadphones();
      return;
    }
    // Keep crisp headphone volume near screen, gently fading over the last meter before unselecting
    const fadeStart = maxListenDist - 1.1;
    const gain =
      dist <= fadeStart ? 1.0 : Math.max(0.15, 1 - (dist - fadeStart) / 1.1);
    rt.videoEl.volume = Math.max(0, Math.min(1, rt.userVolume * gain));
  }

  function getMediaState(): MediaPlayerState {
    return buildMediaSnapshot();
  }

  function subscribeMediaState(listener: (state: MediaPlayerState) => void): () => void {
    mediaListeners.add(listener);
    listener(buildMediaSnapshot());
    return () => {
      mediaListeners.delete(listener);
    };
  }

  async function updateArtworkImage(id: string, imageUrl?: string) {
    const handle = exhibitsMap.get(id);
    if (!handle || !handle.artworkHandle) return;
    const { canvasMaterial } = handle.artworkHandle;

    if (imageUrl) {
      if (
        canvasMaterial.userData.loadedImageUrl === imageUrl ||
        canvasMaterial.userData.targetImageUrl === imageUrl
      ) {
        handle.exhibit.customImageUrl = imageUrl;
        handle.exhibit.isPlaceholder = false;
        return;
      }
      canvasMaterial.userData.targetImageUrl = imageUrl;
      const previousMap = canvasMaterial.map;
      canvasMaterial.map = null;
      canvasMaterial.color.set(0x26221f);
      canvasMaterial.needsUpdate = true;
      if (previousMap) previousMap.dispose();
      const tex = await loadCustomImageTexture(imageUrl, maxAnisotropy);
      if (canvasMaterial.userData.targetImageUrl !== imageUrl) {
        tex.dispose();
        return;
      }
      canvasMaterial.map = tex;
      canvasMaterial.color.set(0xffffff);
      canvasMaterial.needsUpdate = true;
      canvasMaterial.userData.loadedImageUrl = imageUrl;
      handle.exhibit.customImageUrl = imageUrl;
      handle.exhibit.isPlaceholder = false;
    } else {
      canvasMaterial.userData.targetImageUrl = '';
      canvasMaterial.userData.loadedImageUrl = '';
      const [w, h] = handle.exhibit.artworkSize ?? [2.0, 1.5];
      const tex = createPlaceholderPaintingTexture(
        handle.exhibit.placeholderMotif ?? 0,
        handle.exhibit.title,
        handle.exhibit.accessionNumber,
        w / h,
        maxAnisotropy
      );
      const oldMap = canvasMaterial.map;
      canvasMaterial.map = tex;
      canvasMaterial.color.set(0xffffff);
      canvasMaterial.needsUpdate = true;
      handle.exhibit.customImageUrl = undefined;
      handle.exhibit.isPlaceholder = true;
      if (oldMap && oldMap !== tex) {
        oldMap.dispose();
      }
    }
  }

  function swapArtifactVariant(id: string, variant: ArtifactVariant) {
    const handle = exhibitsMap.get(id);
    if (!handle || !handle.artifactHolder) return;

    while (handle.artifactHolder.children.length > 0) {
      const child = handle.artifactHolder.children[0];
      child.userData.disposed = true;
      const rotIdx = rotatingArtifacts.indexOf(child);
      if (rotIdx !== -1) rotatingArtifacts.splice(rotIdx, 1);
      handle.artifactHolder.remove(child);
    }

    const [x, , z] = handle.exhibit.position;
    const nextModel = createArtifactModel(variant, assets, deferAt(x, z));
    handle.artifactHolder.add(nextModel);
    handle.exhibit.artifactVariant = variant;
    if (nextModel.userData.rotatesSlowly) {
      rotatingArtifacts.push(nextModel);
    }
  }

  function setHoveredExhibit(id: string | null) {
    if (!id) {
      hoverRing.visible = false;
      return;
    }
    const handle = exhibitsMap.get(id);
    if (
      !handle ||
      handle.exhibit.kind === 'painting' ||
      handle.exhibit.kind === 'media_screen'
    ) {
      hoverRing.visible = false;
      return;
    }
    hoverRing.position.set(
      handle.exhibit.position[0],
      handle.exhibit.position[1] + 0.025,
      handle.exhibit.position[2]
    );
    const scale =
      handle.exhibit.id === 'art-sundial'
        ? 1.85
        : handle.exhibit.id === 'art-chessboard'
        ? 3.65
        : handle.exhibit.id === 'art-cairn'
        ? 1.88
        : handle.exhibit.plinthSize
        ? Math.max(
            handle.exhibit.plinthSize[0],
            handle.exhibit.plinthSize[2]
          ) * 0.72
        : 1.0;
    hoverRing.scale.setScalar(scale);
    hoverRing.visible = true;
  }

  function videoFrame() {
    let stamp = 0;
    for (const rt of screensMap.values()) {
      if (rt.videoTex) stamp += typeof rt.videoEl.requestVideoFrameCallback === 'function'
        ? rt.videoTex.version : Math.floor(rt.videoEl.currentTime * 30);
    }
    return stamp;
  }

  // Release offscreen GPU allocations while keeping decoded images for a return trip.
  const lastSeen = new WeakMap<THREE.Texture, number>();
  function updateDetail(camera: THREE.Camera, now: number) {
    for (const entry of exhibitsMap.values()) {
      const art = entry.artworkHandle;
      const texture = art?.canvasMaterial.map;
      if (!art || !texture) continue;
      const [x,,z] = entry.exhibit.position;
      if (art.group.visible || Math.hypot(camera.position.x-x, camera.position.z-z) < 10) {
        lastSeen.set(texture, now);
      } else {
        const seen = lastSeen.get(texture);
        if (seen === undefined) lastSeen.set(texture, now);
        else if (now - seen > 20000) {
          texture.dispose();
          lastSeen.set(texture, Infinity);
        }
      }
    }
  }

  function dispose() {
    gpu.dispose();
    clearModelCache();
    mediaNearby = false;
    window.removeEventListener('click', resumeBlockedScreens);
    window.removeEventListener('keydown', resumeBlockedScreens);
    pendingModels.clear();
    scene.traverse(obj => { obj.userData.disposed = true; });
    screensMap.forEach((rt) => {
      rt.videoEl.pause();
      rt.videoEl.removeAttribute('src');
      rt.videoEl.load();
      if (rt.videoTex) {
        rt.videoTex.dispose();
        rt.videoTex = null;
      }
    });
    screensMap.forEach((rt) => {
      rt.poster?.dispose();
      rt.handle.standbyTexture.dispose();
    });
    screensMap.clear();
    mediaListeners.clear();
    envTex.dispose();
    contactShadowTex.dispose();
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        mats.forEach((m) => {
          if (!m) return;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.emissiveMap?.dispose();
          std.bumpMap?.dispose();
          std.roughnessMap?.dispose();
          m.dispose();
        });
      }
    });
  }

  return {
    scene,
    exhibitsMap,
    clickables,
    occluders,
    colliders,
    rotatingArtifacts,
    waterUniforms,
    setBalancedGlass,
    updatePaintingLights,
    setMediaNearby,
    setLightingPreset,
    updateArtworkImage,
    swapArtifactVariant,
    setHoveredExhibit,
    toggleHeadphones,
    deselectHeadphones,
    loadMediaVideo,
    clearMediaVideo,
    toggleMediaPlay,
    setMediaMuted,
    setMediaVolume,
    setMediaLoop,
    seekMedia,
    loadNearbyModels,
    showRooms,
    videoFrame,
    updateDetail,
    updateSpatialAudio,
    getMediaState,
    subscribeMediaState,
    dispose,
  };
}
