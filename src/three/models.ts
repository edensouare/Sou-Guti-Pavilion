import { batchStaticParts } from './staticBatches';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { quality } from '../utils/graphics';
import { variants } from './optimizedModels';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ArtifactVariant, ExhibitItem } from '../types/museum';
import { assetUrl } from '../utils/assets';
import {
  createBagelLumpFurBumpTexture,
  createBagelLumpFurTexture,
  createBagelLumpPlacardTexture,
  createBrassDialTexture,
  createButterflyWingTexture,
  createCanteraStoneBumpTexture,
  createCanteraStoneTexture,
  createCathedralSpireTileTexture,
  createChalkHeartStoneTextures,
  createChessboardTexture,
  createFrogGlazeTexture,
  createMediaScreenStandbyTexture,
  createMottledTreeBarkTextures,
  createOrchidPetalTexture,
  createPaintedWoodTexture,
  createPlaceholderPaintingTexture,
  createPlaidRibbonTexture,
  createRibbedSockTexture,
  createSteleReliefTexture,
  createTreeLeafSprigTexture,
  loadCustomImageTexture,
  TreeSprigTone,
} from './textures';

export interface SharedModelAssets {
  gallery?: (path: string) => Promise<THREE.Texture | null>;
  contactShadowTex: THREE.CanvasTexture;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
}

// Serialize heavy decodes; independent garden species can appear as soon as ready.
export let activeModelLoads = 0;
let modelQueue: Promise<void> = Promise.resolve();
function loadModel(path: string) {
  activeModelLoads++;
  const task = modelQueue.then(async () => {
    const loader = new GLTFLoader();
    const variant = variants[path];
    if (variant && quality !== 'High') {
      try {
        const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
        loader.setMeshoptDecoder(MeshoptDecoder);
        return await loader.loadAsync(assetUrl(variant));
      } catch (error) {
        console.warn('Using original model', path, error);
      }
    }
    return loader.loadAsync(assetUrl(path));
  });
  modelQueue = task.then(() => undefined, () => undefined);
  return task.finally(() => { activeModelLoads--; });
}

const XENOMORPH_GLB_URL = '/assets/vault/alien_vs_predator_2004_-_alien_drone_model.glb';
let xenomorphTemplatePromise: Promise<THREE.Group> | null = null;

function prepareLoadedGltfMaterials(root: THREE.Object3D, maxAnisotropy: number, envMapIntensity = 0.85) {
  const maxAniso = Math.min(8, Math.max(1, maxAnisotropy));
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = !(mesh as THREE.SkinnedMesh).isSkinnedMesh;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat) => {
        if (!mat) return;
        const pbr = mat as THREE.MeshPhysicalMaterial;
        if ('envMapIntensity' in pbr) {
          pbr.envMapIntensity = envMapIntensity;
        }
        const texKeys = [
          'map',
          'normalMap',
          'roughnessMap',
          'metalnessMap',
          'aoMap',
          'specularIntensityMap',
          'specularColorMap',
        ] as const;
        texKeys.forEach((key) => {
          const tex = pbr[key] as THREE.Texture | null | undefined;
          if (tex) {
            tex.anisotropy = maxAniso;
            tex.needsUpdate = true;
          }
        });
        mat.needsUpdate = true;
      });
    }
  });
}

function loadXenomorphDroneTemplate(maxAnisotropy: number): Promise<THREE.Group> {
  if (!xenomorphTemplatePromise) {
    xenomorphTemplatePromise = loadModel(XENOMORPH_GLB_URL).then((gltf) => {
      const root = gltf.scene;
      prepareLoadedGltfMaterials(root, maxAnisotropy, 1.25);
      return root;
    });
  }
  return xenomorphTemplatePromise;
}

const ORCHID_GLB_URL = '/assets/garden/orchid.glb';
const PEACE_LILIES_GLB_URL = '/assets/garden/peace_lilies_spathiphyllum.glb';
const PLANT_PACK_GLB_URL = '/assets/garden/plant_pack.glb';

export type GardenBedSpecies =
  | 'orchid'
  | 'peace_lily'
  | 'pack_06'
  | 'pack_07'
  | 'pack_08'
  | 'pack_09'
  | 'pack_10'
  | 'woodland_fern'
  | 'dark_iris'
  | 'silver_hosta';

interface GardenPlantCatalog {
  orchid: THREE.Group;
  peace_lily: THREE.Group;
  pack_06: THREE.Group;
  pack_07: THREE.Group;
  pack_08: THREE.Group;
  pack_09: THREE.Group;
  pack_10: THREE.Group;
}

const plants = new Map<string, Promise<Partial<GardenPlantCatalog>>>();

function normalizeGroundedPlantTemplate(source: THREE.Object3D, targetHeight: number): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.add(source);
  wrapper.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(wrapper);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const scale = rawSize.y > 0.0001 ? targetHeight / rawSize.y : 1;
  source.scale.multiplyScalar(scale);

  wrapper.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(wrapper);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  source.position.x -= center.x;
  source.position.z -= center.z;
  source.position.y -= scaledBox.min.y;
  wrapper.updateMatrixWorld(true);
  return wrapper;
}

function loadGardenPlantCatalog(species: keyof GardenPlantCatalog, maxAnisotropy: number) {
  const url = species === 'orchid' ? ORCHID_GLB_URL :
    species === 'peace_lily' ? PEACE_LILIES_GLB_URL : PLANT_PACK_GLB_URL;
  const cached = plants.get(url);
  if (cached) return cached;
  const pending = loadModel(url).then((gltf): Partial<GardenPlantCatalog> => {
    if (species === 'orchid') {
      const orchidRaw = gltf.scene;
      prepareLoadedGltfMaterials(orchidRaw, maxAnisotropy, 0.72);
      const orchid = normalizeGroundedPlantTemplate(orchidRaw, 0.92);

      return { orchid };
    }
    if (species === 'peace_lily') {
      // 2. Peace Lilies template (strip ceramic Vase_0 so lilies root straight in the soil bed)
      const peaceRaw = gltf.scene;
      const toRemovePeace: THREE.Object3D[] = [];
      peaceRaw.traverse((obj) => {
        if (/vase/i.test(obj.name)) {
          toRemovePeace.push(obj);
        } else if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          if (mats.some((m) => m && (/^vase$/i.test(m.name) || /^ground$/i.test(m.name)))) {
            toRemovePeace.push(obj);
          }
        }
      });
      toRemovePeace.forEach((obj) => obj.parent?.remove(obj));
      prepareLoadedGltfMaterials(peaceRaw, maxAnisotropy, 0.7);
      const peace_lily = normalizeGroundedPlantTemplate(peaceRaw, 0.88);

      return { peace_lily };
    }
    // 3. Plant Pack (extract plant_06..plant_10 without tin pots)
    const packRoot = gltf.scene;
    prepareLoadedGltfMaterials(packRoot, maxAnisotropy, 0.72);
    const extractPackPlant = (plantName: string, height: number): THREE.Group => {
      const found = packRoot.getObjectByName(plantName);
      if (!found) {
        return new THREE.Group();
      }
      const cloned = found.clone(true);
      return normalizeGroundedPlantTemplate(cloned, height);
    };

    return {
      pack_06: extractPackPlant('plant_06', 0.78),
      pack_07: extractPackPlant('plant_07', 0.86),
      pack_08: extractPackPlant('plant_08', 0.82),
      pack_09: extractPackPlant('plant_09', 0.96),
      pack_10: extractPackPlant('plant_10', 0.9),
    };
  });
  plants.set(url, pending);
  pending.catch(() => plants.delete(url));
  return pending;
}

function buildCurvedLeafBladeGeometry(
  length: number,
  width: number,
  archDrop: number,
  vFold = 0.018
): THREE.BufferGeometry {
  const segs = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t * length;
    const y = Math.sin(t * Math.PI * 0.72) * (length * 0.34) - t * t * archDrop;
    const w = width * Math.sin(Math.pow(t, 0.58) * Math.PI * 0.92);
    const fold = vFold * (1 - t * 0.65);

    positions.push(-w * 0.5, y + fold, z);
    positions.push(0, y, z);
    positions.push(w * 0.5, y + fold, z);

    uvs.push(0, t);
    uvs.push(0.5, t);
    uvs.push(1, t);
  }

  for (let i = 0; i < segs; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    indices.push(row + 0, next + 0, row + 1);
    indices.push(row + 1, next + 0, next + 1);
    indices.push(row + 1, next + 1, row + 2);
    indices.push(row + 2, next + 1, next + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function addContactShadow(
  parent: THREE.Object3D,
  tex: THREE.CanvasTexture,
  radiusX: number,
  radiusZ: number,
  yOffset = 0.012
) {
  const geo = new THREE.PlaneGeometry(radiusX * 2.2, radiusZ * 2.2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(geo, mat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = yOffset;
  shadow.renderOrder = 1;
  parent.add(shadow);
}

export function createPlinthGroup(
  width: number,
  height: number,
  depth: number,
  tone: 'travertine' | 'basalt' | 'limestone',
  assets: SharedModelAssets
): THREE.Group {
  const group = new THREE.Group();

  const stoneColors = {
    travertine: 0x4b4640,
    basalt: 0x1e1d1c,
    limestone: 0x54504a,
  };

  const mainMat = new THREE.MeshStandardMaterial({
    color: stoneColors[tone],
    roughness: tone === 'basalt' ? 0.48 : 0.78,
    metalness: 0.06,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xc4cbd4,
    roughness: 0.22,
    metalness: 0.94,
  });

  const revealMat = new THREE.MeshStandardMaterial({
    color: 0x121110,
    roughness: 0.88,
    metalness: 0.1,
  });

  // 1. Stepped gothic stone base
  const kickH = 0.1;
  const kick = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.06, kickH, depth * 1.06),
    revealMat
  );
  kick.position.y = kickH / 2;
  kick.castShadow = true;
  kick.receiveShadow = true;
  group.add(kick);

  // 2. Main vertical column body
  const capH = 0.08;
  const bodyH = Math.max(0.2, height - kickH - capH);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, bodyH, depth),
    mainMat
  );
  body.position.y = kickH + bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Beveled cornice cap
  const capShape = new THREE.Shape();
  const hw = width * 0.53;
  const hd = depth * 0.53;
  capShape.moveTo(-hw, -hd);
  capShape.lineTo(hw, -hd);
  capShape.lineTo(hw, hd);
  capShape.lineTo(-hw, hd);
  capShape.closePath();

  const capGeo = new THREE.ExtrudeGeometry(capShape, {
    depth: capH * 0.75,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  capGeo.rotateX(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, mainMat);
  cap.position.y = height - 0.016;
  cap.castShadow = true;
  cap.receiveShadow = true;
  group.add(cap);

  // 4. Aged brass museum accession plaque on front face
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(0.28, width * 0.38), 0.095, 0.014),
    trimMat
  );
  plaque.position.set(0, height - 0.2, depth / 2 + 0.008);
  group.add(plaque);

  addContactShadow(group, assets.contactShadowTex, width * 0.82, depth * 0.82);
  return group;
}

export function createGlassVitrineGroup(
  width: number,
  height: number,
  depth: number,
  isSoftwareGl: boolean
) {
  const group = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x24201d,
    metalness: 0.86,
    roughness: 0.34,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd2d8df,
    metalness: 0.94,
    roughness: 0.2,
  });

  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0x331619,
    roughness: 0.94,
    metalness: 0.0,
  });

  // Interior crimson-velvet display pad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.86, 0.036, depth * 0.86),
    velvetMat
  );
  pad.position.y = 0.018;
  pad.receiveShadow = true;
  group.add(pad);

  // 4 corner wrought-iron mullions + gothic spire finials
  const postR = 0.016;
  const corners = [
    [-width / 2 + postR, -depth / 2 + postR],
    [width / 2 - postR, -depth / 2 + postR],
    [-width / 2 + postR, depth / 2 - postR],
    [width / 2 - postR, depth / 2 - postR],
  ];
  const postGeo = new THREE.BoxGeometry(postR * 2, height, postR * 2);
  const finialGeo = new THREE.ConeGeometry(0.022, 0.065, 4);

  corners.forEach(([cx, cz]) => {
    const post = new THREE.Mesh(postGeo, ironMat);
    post.position.set(cx, height / 2, cz);
    post.castShadow = true;
    group.add(post);

    const finial = new THREE.Mesh(finialGeo, brassMat);
    finial.position.set(cx, height + 0.032, cz);
    finial.rotation.y = Math.PI / 4;
    group.add(finial);
  });

  // Top & bottom iron & brass collars
  const collarH = 0.034;
  const collarTop = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.014, collarH, depth + 0.014),
    ironMat
  );
  collarTop.position.y = height - collarH / 2;
  group.add(collarTop);

  const collarBot = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.018, collarH, depth + 0.018),
    ironMat
  );
  collarBot.position.y = collarH / 2;
  group.add(collarBot);

  // Refractive optical museum glass panels (physical IOR, thickness, attenuation & clearcoat)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f0f5,
    metalness: 0.0,
    roughness: 0.03,
    transmission: isSoftwareGl ? 0 : 0.94,
    transparent: true,
    opacity: isSoftwareGl ? 0.28 : 1.0,
    ior: 1.55,
    thickness: 0.28,
    attenuationColor: new THREE.Color(0xcbd5e1),
    attenuationDistance: 1.6,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0xffffff),
    envMapIntensity: 1.75,
    depthWrite: false,
  });

  const glassBox = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.012, height - collarH * 2, depth - 0.012),
    glassMat
  );
  glassBox.position.y = height / 2;
  glassBox.renderOrder = 10;
  group.add(glassBox);

  // Subtle beveled glass edge reflections
  const edgesGeo = new THREE.EdgesGeometry(
    new THREE.BoxGeometry(width - 0.01, height - collarH * 2, depth - 0.01)
  );
  const edgesMat = new THREE.LineBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.42,
  });
  const edges = new THREE.LineSegments(edgesGeo, edgesMat);
  edges.position.y = height / 2;
  edges.renderOrder = 11;
  group.add(edges);

  return { group, glassMaterial: glassMat };
}

export function createArtifactModel(
  variant: ArtifactVariant,
  assets: SharedModelAssets,
  deferLoad: (load: () => void) => void
): THREE.Group {
  const group = new THREE.Group();

  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8edf2,
    metalness: 0.95,
    roughness: 0.16,
    clearcoat: 0.35,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x4c3a29,
    metalness: 0.82,
    roughness: 0.34,
  });

  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xa25638,
    metalness: 0.88,
    roughness: 0.26,
  });

  const obsidianMat = new THREE.MeshPhysicalMaterial({
    color: 0x121114,
    metalness: 0.14,
    roughness: 0.12,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
  });

  const travertineMat = new THREE.MeshStandardMaterial({
    color: 0x998e7e,
    roughness: 0.82,
    metalness: 0.04,
  });

  switch (variant) {
    case 'guadalajara_cathedral': {
      // Architectural scale model of the Cathedral of the Assumption of Our Lady (Guadalajara, Jalisco, Mexico)
      const canteraTex = createCanteraStoneTexture(assets.maxAnisotropy);
      const canteraBumpTex = createCanteraStoneBumpTexture(assets.maxAnisotropy);
      const spireTileTex = createCathedralSpireTileTexture(assets.maxAnisotropy);

      const canteraMat = new THREE.MeshStandardMaterial({
        map: canteraTex,
        bumpMap: canteraBumpTex,
        bumpScale: 0.008,
        color: 0xa88660,
        roughness: 0.88,
        metalness: 0.03,
      });
      const canteraTrimMat = new THREE.MeshStandardMaterial({
        bumpMap: canteraBumpTex,
        bumpScale: 0.005,
        color: 0x8f6f4c,
        roughness: 0.78,
        metalness: 0.05,
      });
      const canteraDarkMat = new THREE.MeshStandardMaterial({
        bumpMap: canteraBumpTex,
        bumpScale: 0.006,
        color: 0x57402c,
        roughness: 0.91,
        metalness: 0.03,
      });
      const spireTileMat = new THREE.MeshPhysicalMaterial({
        map: spireTileTex,
        color: 0xb88940,
        emissive: new THREE.Color(0x52300a),
        emissiveIntensity: 0.08,
        roughness: 0.46,
        metalness: 0.06,
        clearcoat: 0.34,
        clearcoatRoughness: 0.38,
      });
      const terracottaDomeMat = new THREE.MeshStandardMaterial({
        map: spireTileTex,
        color: 0x8a5e2d,
        roughness: 0.66,
        metalness: 0.05,
      });
      const darkRecessMat = new THREE.MeshStandardMaterial({
        color: 0x17100b,
        roughness: 0.94,
        metalness: 0.02,
      });
      const warmInteriorMat = new THREE.MeshStandardMaterial({
        color: 0xc97e2c,
        emissive: new THREE.Color(0xb85f10),
        emissiveIntensity: 0.68,
        roughness: 0.55,
      });
      const carvedDoorMat = new THREE.MeshStandardMaterial({
        color: 0x2b180d,
        roughness: 0.74,
        metalness: 0.06,
      });
      const wroughtIronMat = new THREE.MeshStandardMaterial({
        color: 0x25201c,
        metalness: 0.76,
        roughness: 0.42,
      });

      // Shared lathe profile for turned balustrade urns/finials and suspended bronze bells
      const urnPoints = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.0065, 0),
        new THREE.Vector2(0.005, 0.006),
        new THREE.Vector2(0.0085, 0.015),
        new THREE.Vector2(0.0042, 0.024),
        new THREE.Vector2(0.0055, 0.028),
        new THREE.Vector2(0.0012, 0.036),
        new THREE.Vector2(0, 0.038),
      ];
      const urnGeo = new THREE.LatheGeometry(urnPoints, 10);

      const bellPoints = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.0095, 0),
        new THREE.Vector2(0.0072, 0.005),
        new THREE.Vector2(0.0062, 0.016),
        new THREE.Vector2(0.0046, 0.022),
        new THREE.Vector2(0.0022, 0.024),
        new THREE.Vector2(0, 0.0245),
      ];
      const bellGeo = new THREE.LatheGeometry(bellPoints, 12);

      // 1. Plaza plinth, stone terrace, stepped atrium & wrought-iron courtyard railing (y = 0..0.056)
      const plazaBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, 0.032, 0.88),
        obsidianMat
      );
      plazaBase.position.y = 0.016;
      plazaBase.receiveShadow = true;
      plazaBase.castShadow = true;
      group.add(plazaBase);

      const terraceDeck = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.018, 0.82),
        canteraDarkMat
      );
      terraceDeck.position.set(0, 0.041, -0.01);
      terraceDeck.receiveShadow = true;
      group.add(terraceDeck);

      const terraceRim = new THREE.Mesh(
        new THREE.BoxGeometry(0.93, 0.008, 0.83),
        canteraTrimMat
      );
      terraceRim.position.set(0, 0.036, -0.01);
      group.add(terraceRim);

      // Stepped stone atrium stairs leading to the three portals
      for (let s = 0; s < 4; s++) {
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(0.4 + s * 0.045, 0.01, 0.038),
          canteraTrimMat
        );
        step.position.set(0, 0.048 - s * 0.006, 0.275 + s * 0.032);
        step.receiveShadow = true;
        group.add(step);
      }

      // Flanking stone cheek walls & low atrium iron fence rails
      [-1, 1].forEach((side) => {
        const cheek = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.026, 0.14),
          canteraTrimMat
        );
        cheek.position.set(side * 0.215, 0.049, 0.315);
        group.add(cheek);

        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.21, 0.004, 0.004),
          wroughtIronMat
        );
        rail.position.set(side * 0.335, 0.068, 0.375);
        group.add(rail);

        for (let p = 0; p < 3; p++) {
          const post = new THREE.Mesh(
            new THREE.BoxGeometry(0.01, 0.026, 0.01),
            canteraTrimMat
          );
          post.position.set(side * (0.245 + p * 0.092), 0.058, 0.375);
          group.add(post);
        }
      });

      // 2. Central Nave, Side Aisles, Sloped Roofs, Buttresses & Polygonal Rear Apse (z = -0.36..+0.19)
      const nave = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.265, 0.48),
        canteraMat
      );
      nave.position.set(0, 0.182, -0.055);
      nave.castShadow = true;
      nave.receiveShadow = true;
      group.add(nave);

      // Pitched slate/stone gable roof over the nave
      const naveRoofShape = new THREE.Shape();
      naveRoofShape.moveTo(-0.185, 0);
      naveRoofShape.lineTo(0, 0.042);
      naveRoofShape.lineTo(0.185, 0);
      naveRoofShape.closePath();
      const naveRoofGeo = new THREE.ExtrudeGeometry(naveRoofShape, {
        depth: 0.47,
        bevelEnabled: false,
      });
      naveRoofGeo.translate(0, 0, -0.235);
      const naveRoof = new THREE.Mesh(naveRoofGeo, canteraDarkMat);
      naveRoof.position.set(0, 0.314, -0.055);
      naveRoof.castShadow = true;
      group.add(naveRoof);

      const sideAisles = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.182, 0.43),
        canteraMat
      );
      sideAisles.position.set(0, 0.141, -0.075);
      sideAisles.castShadow = true;
      sideAisles.receiveShadow = true;
      group.add(sideAisles);

      // Side aisle cornice parapets
      [-1, 1].forEach((side) => {
        const aisleParapet = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.014, 0.44),
          canteraTrimMat
        );
        aisleParapet.position.set(side * 0.245, 0.236, -0.075);
        group.add(aisleParapet);
      });

      const transept = new THREE.Mesh(
        new THREE.BoxGeometry(0.71, 0.245, 0.175),
        canteraMat
      );
      transept.position.set(0, 0.172, -0.135);
      transept.castShadow = true;
      transept.receiveShadow = true;
      group.add(transept);

      const transeptCornice = new THREE.Mesh(
        new THREE.BoxGeometry(0.728, 0.016, 0.19),
        canteraTrimMat
      );
      transeptCornice.position.set(0, 0.296, -0.135);
      group.add(transeptCornice);

      // Transept end gables & arched rose windows
      [-1, 1].forEach((side) => {
        const roseRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.032, 0.006, 8, 18),
          canteraTrimMat
        );
        roseRing.rotation.y = Math.PI / 2;
        roseRing.position.set(side * 0.356, 0.228, -0.135);
        group.add(roseRing);

        const rosePane = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, 0.008, 14),
          warmInteriorMat
        );
        rosePane.rotation.z = Math.PI / 2;
        rosePane.position.set(side * 0.353, 0.228, -0.135);
        group.add(rosePane);
      });

      // Side aisle buttresses with sloped stone caps & recessed arched clerestory windows
      [-1, 1].forEach((side) => {
        for (let b = 0; b < 4; b++) {
          const bz = 0.085 - b * 0.12;
          const buttress = new THREE.Mesh(
            new THREE.BoxGeometry(0.038, 0.195, 0.036),
            canteraTrimMat
          );
          buttress.position.set(side * 0.326, 0.148, bz);
          buttress.castShadow = true;
          group.add(buttress);

          const cap = new THREE.Mesh(
            new THREE.ConeGeometry(0.024, 0.028, 4),
            canteraDarkMat
          );
          cap.position.set(side * 0.326, 0.258, bz);
          cap.rotation.y = Math.PI / 4;
          group.add(cap);

          const clerestoryFrame = new THREE.Mesh(
            new THREE.BoxGeometry(0.014, 0.05, 0.034),
            canteraTrimMat
          );
          clerestoryFrame.position.set(side * 0.181, 0.268, bz);
          group.add(clerestoryFrame);

          const clerestoryPane = new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.038, 0.022),
            warmInteriorMat
          );
          clerestoryPane.position.set(side * 0.182, 0.268, bz);
          group.add(clerestoryPane);
        }
      });

      // Polygonal Rear Apse behind the crossing
      const apse = new THREE.Mesh(
        new THREE.CylinderGeometry(0.148, 0.156, 0.23, 6),
        canteraMat
      );
      apse.position.set(0, 0.165, -0.315);
      apse.castShadow = true;
      apse.receiveShadow = true;
      group.add(apse);

      const apseRoof = new THREE.Mesh(
        new THREE.ConeGeometry(0.158, 0.068, 6),
        canteraDarkMat
      );
      apseRoof.position.set(0, 0.314, -0.315);
      group.add(apseRoof);

      // 3. Central Renaissance Facade, Deep Portals, Colonnettes & Sculpted Pediment (z = +0.20)
      const facadeWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.41, 0.275, 0.068),
        canteraMat
      );
      facadeWall.position.set(0, 0.188, 0.204);
      facadeWall.castShadow = true;
      facadeWall.receiveShadow = true;
      group.add(facadeWall);

      // Molded base plinth across the front facade
      const facadePlinth = new THREE.Mesh(
        new THREE.BoxGeometry(0.425, 0.022, 0.08),
        canteraDarkMat
      );
      facadePlinth.position.set(0, 0.06, 0.208);
      group.add(facadePlinth);

      // Entablature cornice beam & dentil blocks spanning between the twin towers
      const corniceBeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.432, 0.022, 0.088),
        canteraTrimMat
      );
      corniceBeam.position.set(0, 0.326, 0.21);
      corniceBeam.castShadow = true;
      group.add(corniceBeam);

      for (let d = -8; d <= 8; d++) {
        const dentil = new THREE.Mesh(
          new THREE.BoxGeometry(0.01, 0.008, 0.014),
          canteraDarkMat
        );
        dentil.position.set(d * 0.023, 0.312, 0.248);
        group.add(dentil);
      }

      // Pierced stone balustrade gallery along the upper facade entablature
      const balustradeRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.39, 0.007, 0.014),
        canteraTrimMat
      );
      balustradeRail.position.set(0, 0.354, 0.244);
      group.add(balustradeRail);
      for (let b = -9; b <= 9; b++) {
        const baluster = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0032, 0.0042, 0.018, 6),
          canteraTrimMat
        );
        baluster.position.set(b * 0.0195, 0.343, 0.244);
        group.add(baluster);
      }

      // Vertical facade pilasters with stepped bases & capitals
      [-0.178, -0.064, 0.064, 0.178].forEach((px) => {
        const pilaster = new THREE.Mesh(
          new THREE.BoxGeometry(0.024, 0.255, 0.022),
          canteraTrimMat
        );
        pilaster.position.set(px, 0.188, 0.238);
        pilaster.castShadow = true;
        group.add(pilaster);

        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, 0.014, 0.028),
          canteraTrimMat
        );
        cap.position.set(px, 0.31, 0.24);
        group.add(cap);
      });

      // Three deeply recessed arched portals with coupled columns, carved wooden doors & stone archivolts
      [-0.12, 0, 0.12].forEach((dx, idx) => {
        const isCenter = idx === 1;
        const doorW = isCenter ? 0.06 : 0.044;
        const doorH = isCenter ? 0.102 : 0.084;

        // Deep dark recessed arch bay
        const recess = new THREE.Mesh(
          new THREE.BoxGeometry(doorW, doorH, 0.018),
          darkRecessMat
        );
        recess.position.set(dx, 0.056 + doorH * 0.5, 0.235);
        group.add(recess);

        const recessArch = new THREE.Mesh(
          new THREE.CylinderGeometry(
            doorW * 0.5,
            doorW * 0.5,
            0.018,
            16,
            1,
            false,
            Math.PI * 0.5,
            Math.PI
          ),
          darkRecessMat
        );
        recessArch.rotation.x = Math.PI / 2;
        recessArch.position.set(dx, 0.056 + doorH, 0.235);
        group.add(recessArch);

        // Carved dark wooden double doors + subtle warm threshold spill
        const woodDoor = new THREE.Mesh(
          new THREE.BoxGeometry(doorW * 0.86, doorH * 0.92, 0.012),
          carvedDoorMat
        );
        woodDoor.position.set(dx, 0.054 + doorH * 0.46, 0.238);
        group.add(woodDoor);

        const thresholdLight = new THREE.Mesh(
          new THREE.BoxGeometry(doorW * 0.65, 0.012, 0.013),
          warmInteriorMat
        );
        thresholdLight.position.set(dx, 0.06, 0.239);
        group.add(thresholdLight);

        // Sculpted stone archivolt ring & keystone
        const archivolt = new THREE.Mesh(
          new THREE.TorusGeometry(doorW * 0.54, 0.0065, 8, 16, Math.PI),
          canteraTrimMat
        );
        archivolt.position.set(dx, 0.056 + doorH, 0.244);
        group.add(archivolt);

        const keystone = new THREE.Mesh(
          new THREE.BoxGeometry(0.012, 0.018, 0.014),
          canteraTrimMat
        );
        keystone.position.set(dx, 0.056 + doorH + doorW * 0.56, 0.246);
        group.add(keystone);

        // Flanking round stone colonnettes with capitals
        [-1, 1].forEach((cSide) => {
          const cx = dx + cSide * (doorW * 0.64);
          const col = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0055, 0.0062, doorH + 0.012, 10),
            canteraTrimMat
          );
          col.position.set(cx, 0.056 + (doorH + 0.012) * 0.5, 0.247);
          group.add(col);

          const colCap = new THREE.Mesh(
            new THREE.BoxGeometry(0.015, 0.01, 0.015),
            canteraTrimMat
          );
          colCap.position.set(cx, 0.056 + doorH + 0.012, 0.247);
          group.add(colCap);
        });
      });

      // Second-tier facade: central arched choir window & flanking carved stone medallions
      const choirFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, 0.066, 0.016),
        canteraTrimMat
      );
      choirFrame.position.set(0, 0.258, 0.239);
      group.add(choirFrame);

      const choirPane = new THREE.Mesh(
        new THREE.BoxGeometry(0.048, 0.048, 0.018),
        warmInteriorMat
      );
      choirPane.position.set(0, 0.256, 0.24);
      group.add(choirPane);

      const choirMullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.006, 0.05, 0.02),
        canteraTrimMat
      );
      choirMullion.position.set(0, 0.256, 0.241);
      group.add(choirMullion);

      const choirCap = new THREE.Mesh(
        new THREE.TorusGeometry(0.028, 0.006, 8, 14, Math.PI),
        canteraTrimMat
      );
      choirCap.position.set(0, 0.285, 0.244);
      group.add(choirCap);

      [-0.12, 0.12].forEach((mx) => {
        const wreath = new THREE.Mesh(
          new THREE.TorusGeometry(0.022, 0.0048, 8, 18),
          canteraTrimMat
        );
        wreath.position.set(mx, 0.258, 0.243);
        group.add(wreath);

        const shield = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, 0.01, 14),
          canteraDarkMat
        );
        shield.rotation.x = Math.PI / 2;
        shield.position.set(mx, 0.258, 0.24);
        group.add(shield);

        const boss = new THREE.Mesh(
          new THREE.SphereGeometry(0.007, 10, 10),
          brassMat
        );
        boss.position.set(mx, 0.258, 0.246);
        group.add(boss);
      });

      // Signature semicircular arched pediment ("frontón semicircular") with concentric stone archivolt & sculpted relief
      const pedOuterShape = new THREE.Shape();
      pedOuterShape.absarc(0, 0, 0.205, 0, Math.PI, false);
      pedOuterShape.closePath();
      const pedOuterGeo = new THREE.ExtrudeGeometry(pedOuterShape, {
        depth: 0.056,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2,
        curveSegments: 32,
      });
      pedOuterGeo.translate(0, 0, -0.028);
      const pediment = new THREE.Mesh(pedOuterGeo, canteraTrimMat);
      pediment.position.set(0, 0.334, 0.206);
      pediment.castShadow = true;
      group.add(pediment);

      // Stepped carved stone outer archivolt ring
      const pedArchRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.194, 0.012, 10, 28, Math.PI),
        canteraMat
      );
      pedArchRing.position.set(0, 0.334, 0.241);
      group.add(pedArchRing);

      // Recessed darker stone tympanum with warm sculpted Assumption relief medallion
      const tympanumShape = new THREE.Shape();
      tympanumShape.absarc(0, 0, 0.168, 0.04, Math.PI - 0.04, false);
      tympanumShape.closePath();
      const tympanum = new THREE.Mesh(
        new THREE.ShapeGeometry(tympanumShape, 24),
        canteraDarkMat
      );
      tympanum.position.set(0, 0.338, 0.242);
      group.add(tympanum);

      // Carved central Assumption relief figure & flanking sculpted angel clouds
      const reliefHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.058, 0.0055, 8, 22),
        spireTileMat
      );
      reliefHalo.position.set(0, 0.408, 0.246);
      group.add(reliefHalo);

      const reliefFigure = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.022, 0.072, 10),
        brassMat
      );
      reliefFigure.position.set(0, 0.404, 0.247);
      group.add(reliefFigure);

      const reliefHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.01, 10, 10),
        brassMat
      );
      reliefHead.position.set(0, 0.448, 0.247);
      group.add(reliefHead);

      [-0.088, 0.088].forEach((rx) => {
        const sideRelief = new THREE.Mesh(
          new THREE.SphereGeometry(0.022, 10, 8),
          canteraTrimMat
        );
        sideRelief.scale.set(1.25, 0.85, 0.45);
        sideRelief.position.set(rx, 0.382, 0.246);
        group.add(sideRelief);
      });

      // 11 turned stone urn finials curving over the pediment rim
      for (let f = 0; f < 11; f++) {
        const ang = 0.14 + (f / 10) * (Math.PI - 0.28);
        const fx = Math.cos(ang) * 0.214;
        const fy = 0.334 + Math.sin(ang) * 0.214;
        const finial = new THREE.Mesh(urnGeo, canteraTrimMat);
        finial.position.set(fx, fy - 0.004, 0.216);
        group.add(finial);
      }

      // Pediment apex pedestal & ornate wrought-iron/brass cross
      const pedApexBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.026, 0.026),
        canteraTrimMat
      );
      pedApexBase.position.set(0, 0.556, 0.214);
      group.add(pedApexBase);

      const pedCrossV = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 0.054, 0.008),
        brassMat
      );
      pedCrossV.position.set(0, 0.594, 0.214);
      group.add(pedCrossV);
      const pedCrossH = new THREE.Mesh(
        new THREE.BoxGeometry(0.034, 0.007, 0.008),
        brassMat
      );
      pedCrossH.position.set(0, 0.605, 0.214);
      group.add(pedCrossH);

      // 4. Twin Neo-Gothic Bell Towers & Glazed-Tile Pyramidal Spires ("Las Torres")
      [-1, 1].forEach((side) => {
        const tower = new THREE.Group();
        tower.position.set(side * 0.268, 0.05, 0.2);

        // Stepped masonry plinth & lower shaft (y = 0..0.29)
        const towerBasePlinth = new THREE.Mesh(
          new THREE.BoxGeometry(0.162, 0.032, 0.162),
          canteraDarkMat
        );
        towerBasePlinth.position.y = 0.016;
        tower.add(towerBasePlinth);

        const shaft = new THREE.Mesh(
          new THREE.BoxGeometry(0.144, 0.292, 0.144),
          canteraMat
        );
        shaft.position.y = 0.146;
        shaft.castShadow = true;
        shaft.receiveShadow = true;
        tower.add(shaft);

        // Corner stone quoins / vertical pilasters & recessed shaft blind panels
        [
          [-0.068, -0.068],
          [0.068, -0.068],
          [-0.068, 0.068],
          [0.068, 0.068],
        ].forEach(([qx, qz]) => {
          const quoin = new THREE.Mesh(
            new THREE.BoxGeometry(0.022, 0.295, 0.022),
            canteraTrimMat
          );
          quoin.position.set(qx, 0.148, qz);
          tower.add(quoin);
        });

        for (let face = 0; face < 4; face++) {
          const sFace = new THREE.Group();
          sFace.rotation.y = (face * Math.PI) / 2;

          // Recessed blind masonry panel & small dark arched window on lower shaft
          const lowerPanel = new THREE.Mesh(
            new THREE.BoxGeometry(0.088, 0.095, 0.008),
            canteraDarkMat
          );
          lowerPanel.position.set(0, 0.082, 0.071);
          sFace.add(lowerPanel);

          const midWindow = new THREE.Mesh(
            new THREE.BoxGeometry(0.03, 0.062, 0.01),
            darkRecessMat
          );
          midWindow.position.set(0, 0.214, 0.072);
          sFace.add(midWindow);

          const midWinArch = new THREE.Mesh(
            new THREE.TorusGeometry(0.016, 0.0045, 6, 12, Math.PI),
            canteraTrimMat
          );
          midWinArch.position.set(0, 0.244, 0.075);
          sFace.add(midWinArch);

          tower.add(sFace);
        }

        // Stepped stone cornice collars at mid-shaft, belfry sill & belfry crown
        [0.142, 0.292, 0.484].forEach((cy, idx) => {
          const w = idx === 2 ? 0.168 : 0.162;
          const collar = new THREE.Mesh(
            new THREE.BoxGeometry(w, 0.018, w),
            canteraTrimMat
          );
          collar.position.y = cy;
          collar.castShadow = true;
          tower.add(collar);
        });

        // Open Belfry Chamber (y = 0.292..0.484): dark interior core + warm inner glow + 4 corner piers
        const belfryInnerGlow = new THREE.Mesh(
          new THREE.BoxGeometry(0.096, 0.158, 0.096),
          warmInteriorMat
        );
        belfryInnerGlow.position.y = 0.386;
        tower.add(belfryInnerGlow);

        const belfryCoreFloor = new THREE.Mesh(
          new THREE.BoxGeometry(0.136, 0.016, 0.136),
          darkRecessMat
        );
        belfryCoreFloor.position.y = 0.304;
        tower.add(belfryCoreFloor);

        // Four corner belfry piers framing real open archways
        [
          [-0.062, -0.062],
          [0.062, -0.062],
          [-0.062, 0.062],
          [0.062, 0.062],
        ].forEach(([px, pz]) => {
          const pier = new THREE.Mesh(
            new THREE.BoxGeometry(0.028, 0.19, 0.028),
            canteraMat
          );
          pier.position.set(px, 0.388, pz);
          pier.castShadow = true;
          tower.add(pier);
        });

        // Upper belfry frieze band above the twin arches
        const belfryFrieze = new THREE.Mesh(
          new THREE.BoxGeometry(0.146, 0.036, 0.146),
          canteraMat
        );
        belfryFrieze.position.y = 0.462;
        tower.add(belfryFrieze);

        // Twin arched belfry openings, stone center mullion, hanging bronze bells & upper oculi on all 4 faces
        for (let face = 0; face < 4; face++) {
          const faceGroup = new THREE.Group();
          faceGroup.rotation.y = (face * Math.PI) / 2;

          // Central stone mullion column dividing the twin belfry bays
          const mullion = new THREE.Mesh(
            new THREE.CylinderGeometry(0.006, 0.007, 0.136, 8),
            canteraTrimMat
          );
          mullion.position.set(0, 0.376, 0.068);
          faceGroup.add(mullion);

          [-0.027, 0.027].forEach((wx) => {
            // Curved stone archivolt over each twin arch
            const archRing = new THREE.Mesh(
              new THREE.TorusGeometry(0.021, 0.0055, 6, 12, Math.PI),
              canteraTrimMat
            );
            archRing.position.set(wx, 0.422, 0.069);
            faceGroup.add(archRing);

            // Signature oval/circular upper belfry oculus frame
            const oculusFrame = new THREE.Mesh(
              new THREE.TorusGeometry(0.012, 0.0038, 6, 14),
              canteraTrimMat
            );
            oculusFrame.position.set(wx, 0.462, 0.074);
            faceGroup.add(oculusFrame);

            const oculusPane = new THREE.Mesh(
              new THREE.CylinderGeometry(0.01, 0.01, 0.006, 12),
              warmInteriorMat
            );
            oculusPane.rotation.x = Math.PI / 2;
            oculusPane.position.set(wx, 0.462, 0.072);
            faceGroup.add(oculusPane);

            // Suspended lathed bronze bell inside each belfry arch
            const bell = new THREE.Mesh(bellGeo, bronzeMat);
            bell.position.set(wx, 0.374, 0.056);
            faceGroup.add(bell);

            const clapper = new THREE.Mesh(
              new THREE.SphereGeometry(0.0032, 6, 6),
              wroughtIronMat
            );
            clapper.position.set(wx, 0.372, 0.056);
            faceGroup.add(clapper);
          });

          tower.add(faceGroup);
        }

        // Spire base parapet balustrade + 4 corner crocketed pinnacles + 4 mid-edge pinnacles
        const spireGallery = new THREE.Mesh(
          new THREE.BoxGeometry(0.158, 0.018, 0.158),
          canteraTrimMat
        );
        spireGallery.position.y = 0.496;
        tower.add(spireGallery);

        [
          [-0.072, -0.072],
          [0.072, -0.072],
          [-0.072, 0.072],
          [0.072, 0.072],
        ].forEach(([px, pz]) => {
          const pinBase = new THREE.Mesh(
            new THREE.BoxGeometry(0.022, 0.028, 0.022),
            canteraTrimMat
          );
          pinBase.position.set(px, 0.514, pz);
          tower.add(pinBase);

          const pinnacle = new THREE.Mesh(
            new THREE.ConeGeometry(0.013, 0.092, 4),
            spireTileMat
          );
          pinnacle.position.set(px, 0.574, pz);
          pinnacle.rotation.y = Math.PI / 4;
          tower.add(pinnacle);
        });

        [
          [0, 0.074],
          [0, -0.074],
          [0.074, 0],
          [-0.074, 0],
        ].forEach(([px, pz]) => {
          const midPin = new THREE.Mesh(urnGeo, canteraTrimMat);
          midPin.position.set(px, 0.504, pz);
          tower.add(midPin);
        });

        // Tall faceted octagonal pyramidal tiled spire (y = 0.50..0.945)
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(0.086, 0.445, 8),
          spireTileMat
        );
        spire.position.y = 0.722;
        spire.rotation.y = Math.PI / 8;
        spire.castShadow = true;
        tower.add(spire);

        // 8 ribbed stone corner arrises with Gothic crocket nibs climbing the pyramid
        for (let r = 0; r < 8; r++) {
          const ang = (r * Math.PI) / 4 + Math.PI / 8;
          const ribGroup = new THREE.Group();
          ribGroup.rotation.y = ang;

          const rib = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0028, 0.0058, 0.453, 5),
            canteraTrimMat
          );
          rib.position.set(0, 0.722, 0.043);
          rib.rotation.x = -0.191;
          ribGroup.add(rib);

          // Gothic crockets stepping along every rib edge
          for (let c = 0; c < 5; c++) {
            const frac = 0.16 + c * 0.165;
            const cy = 0.5 + frac * 0.445;
            const cz = (1 - frac) * 0.086 + 0.003;
            const crocket = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.0055 - c * 0.0006, 0),
              canteraTrimMat
            );
            crocket.position.set(0, cy, cz);
            ribGroup.add(crocket);
          }

          tower.add(ribGroup);
        }

        // Gabled dormer lucarnes & upper circular oculus slits on the 4 cardinal spire faces
        for (let f = 0; f < 4; f++) {
          const ang = (f * Math.PI) / 2;
          const lucarne = new THREE.Group();
          lucarne.rotation.order = 'YXZ';
          lucarne.position.set(Math.sin(ang) * 0.062, 0.59, Math.cos(ang) * 0.062);
          lucarne.rotation.y = ang;
          lucarne.rotation.x = -0.175;

          const gableBody = new THREE.Mesh(
            new THREE.BoxGeometry(0.024, 0.056, 0.014),
            canteraTrimMat
          );
          lucarne.add(gableBody);

          const gableCap = new THREE.Mesh(
            new THREE.ConeGeometry(0.016, 0.028, 4),
            canteraTrimMat
          );
          gableCap.position.y = 0.04;
          gableCap.rotation.y = Math.PI / 4;
          lucarne.add(gableCap);

          const lancetSlit = new THREE.Mesh(
            new THREE.BoxGeometry(0.011, 0.042, 0.016),
            darkRecessMat
          );
          lancetSlit.position.z = 0.001;
          lucarne.add(lancetSlit);

          const slitGlow = new THREE.Mesh(
            new THREE.BoxGeometry(0.006, 0.032, 0.017),
            warmInteriorMat
          );
          slitGlow.position.z = 0.0015;
          lucarne.add(slitGlow);

          tower.add(lucarne);

          // Upper circular spire vent
          const upperVent = new THREE.Mesh(
            new THREE.TorusGeometry(0.0085, 0.0026, 6, 12),
            canteraTrimMat
          );
          upperVent.rotation.order = 'YXZ';
          upperVent.position.set(
            Math.sin(ang) * 0.038,
            0.745,
            Math.cos(ang) * 0.038
          );
          upperVent.rotation.y = ang;
          upperVent.rotation.x = -0.175;
          tower.add(upperVent);
        }

        // Wrought-iron spire tie bands, apex orb & gilt-bronze cathedral cross
        [0.68, 0.82].forEach((by, bIdx) => {
          const br = bIdx === 0 ? 0.052 : 0.027;
          const band = new THREE.Mesh(
            new THREE.CylinderGeometry(br, br + 0.003, 0.005, 8),
            wroughtIronMat
          );
          band.position.y = by;
          band.rotation.y = Math.PI / 8;
          tower.add(band);
        });

        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.014, 12, 12),
          brassMat
        );
        orb.position.y = 0.948;
        tower.add(orb);

        const crossV = new THREE.Mesh(
          new THREE.BoxGeometry(0.008, 0.064, 0.008),
          brassMat
        );
        crossV.position.y = 0.99;
        tower.add(crossV);

        const crossH = new THREE.Mesh(
          new THREE.BoxGeometry(0.038, 0.007, 0.008),
          brassMat
        );
        crossH.position.y = 1.0;
        tower.add(crossH);

        group.add(tower);
      });

      // 5. Rear Crossing Octagonal Drum, 16-Ribbed Terracotta Dome & Open Columned Lantern Cupola (z = -0.135)
      const domeGroup = new THREE.Group();
      domeGroup.position.set(0, 0.315, -0.135);

      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.132, 0.142, 0.112, 8),
        canteraMat
      );
      drum.position.y = 0.056;
      drum.castShadow = true;
      drum.receiveShadow = true;
      domeGroup.add(drum);

      const drumCornice = new THREE.Mesh(
        new THREE.CylinderGeometry(0.144, 0.138, 0.016, 8),
        canteraTrimMat
      );
      drumCornice.position.y = 0.114;
      domeGroup.add(drumCornice);

      // 8 drum corner pilasters & recessed arched stained-glass windows
      for (let w = 0; w < 8; w++) {
        const ang = (w / 8) * Math.PI * 2;
        const pAng = ang + Math.PI / 8;

        const pilaster = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.11, 0.018),
          canteraTrimMat
        );
        pilaster.position.set(
          Math.sin(pAng) * 0.134,
          0.056,
          Math.cos(pAng) * 0.134
        );
        pilaster.rotation.y = pAng;
        domeGroup.add(pilaster);

        const dWinFrame = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, 0.058, 0.014),
          canteraTrimMat
        );
        dWinFrame.position.set(Math.sin(ang) * 0.128, 0.056, Math.cos(ang) * 0.128);
        dWinFrame.rotation.y = ang;
        domeGroup.add(dWinFrame);

        const dWinPane = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.044, 0.016),
          warmInteriorMat
        );
        dWinPane.position.set(Math.sin(ang) * 0.129, 0.056, Math.cos(ang) * 0.129);
        dWinPane.rotation.y = ang;
        domeGroup.add(dWinPane);
      }

      // Main tiled/terracotta dome shell + 16 stone ribs
      const domeCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.128, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        terracottaDomeMat
      );
      domeCap.scale.set(1, 1.15, 1);
      domeCap.position.y = 0.118;
      domeCap.castShadow = true;
      domeGroup.add(domeCap);

      for (let r = 0; r < 8; r++) {
        const rib = new THREE.Mesh(
          new THREE.TorusGeometry(0.129, 0.0045, 6, 22, Math.PI),
          canteraTrimMat
        );
        rib.scale.set(1, 1.15, 1);
        rib.position.y = 0.118;
        rib.rotation.y = (r * Math.PI) / 8;
        domeGroup.add(rib);
      }

      // Open 8-columned lantern cupola atop the dome
      const lanternBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.046, 0.014, 8),
        canteraTrimMat
      );
      lanternBase.position.y = 0.264;
      domeGroup.add(lanternBase);

      const lanternGlowCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.052, 8),
        warmInteriorMat
      );
      lanternGlowCore.position.y = 0.296;
      domeGroup.add(lanternGlowCore);

      for (let lc = 0; lc < 8; lc++) {
        const ang = (lc / 8) * Math.PI * 2;
        const lCol = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0038, 0.0044, 0.056, 6),
          canteraTrimMat
        );
        lCol.position.set(Math.sin(ang) * 0.034, 0.296, Math.cos(ang) * 0.034);
        domeGroup.add(lCol);
      }

      const lanternCap = new THREE.Mesh(
        new THREE.ConeGeometry(0.042, 0.05, 8),
        spireTileMat
      );
      lanternCap.position.y = 0.348;
      domeGroup.add(lanternCap);

      const domeCrossV = new THREE.Mesh(
        new THREE.BoxGeometry(0.006, 0.042, 0.006),
        brassMat
      );
      domeCrossV.position.y = 0.388;
      domeGroup.add(domeCrossV);

      const domeCrossH = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.005, 0.006),
        brassMat
      );
      domeCrossH.position.y = 0.396;
      domeGroup.add(domeCrossH);

      group.add(domeGroup);

      // Secondary side chapel dome (right rear, echoing the photograph silhouette)
      const sideChapelGroup = new THREE.Group();
      sideChapelGroup.position.set(0.215, 0.228, -0.255);

      const sideDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.072, 0.042, 8),
        canteraMat
      );
      sideDrum.position.y = 0.021;
      sideChapelGroup.add(sideDrum);

      const sideDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.066, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        terracottaDomeMat
      );
      sideDome.position.y = 0.042;
      sideDome.castShadow = true;
      sideChapelGroup.add(sideDome);

      const sideLantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.018, 0.028, 8),
        canteraTrimMat
      );
      sideLantern.position.y = 0.114;
      sideChapelGroup.add(sideLantern);

      const sideLanternCap = new THREE.Mesh(
        new THREE.ConeGeometry(0.02, 0.024, 8),
        spireTileMat
      );
      sideLanternCap.position.y = 0.138;
      sideChapelGroup.add(sideLanternCap);

      group.add(sideChapelGroup);

      // Subtle warm nocturnal architectural up-lights tucked at the facade base
      [-0.2, 0.2].forEach((lx) => {
        const uplight = new THREE.PointLight(0xffa63d, 0.72, 1.75, 1.9);
        uplight.position.set(lx, 0.22, 0.38);
        group.add(uplight);
      });

      const domeUplight = new THREE.PointLight(0xffb44d, 0.45, 1.4, 2.0);
      domeUplight.position.set(0, 0.56, 0.05);
      group.add(domeUplight);
      batchStaticParts(group);

      break;
    }

    case 'orchid_mantis': {
      // Pink Orchid Mantis (Hymenopus coronatus) surrounded by glowing pink Phalaenopsis orchids
      const petalTex = createOrchidPetalTexture(assets.maxAnisotropy);
      const petalMat = new THREE.MeshPhysicalMaterial({
        map: petalTex,
        color: 0xffd9e9,
        roughness: 0.4,
        metalness: 0.0,
        sheen: 0.78,
        sheenRoughness: 0.52,
        sheenColor: new THREE.Color(0xffcce6),
        emissive: new THREE.Color(0x4a1632),
        emissiveIntensity: 0.34,
        side: THREE.DoubleSide,
      });
      const sepalMat = new THREE.MeshPhysicalMaterial({
        map: petalTex,
        color: 0xf4b6d2,
        roughness: 0.44,
        sheen: 0.65,
        sheenColor: new THREE.Color(0xffb8db),
        emissive: new THREE.Color(0x3b1026),
        emissiveIntensity: 0.28,
        side: THREE.DoubleSide,
      });
      const lipMat = new THREE.MeshPhysicalMaterial({
        color: 0x9b2458,
        roughness: 0.35,
        clearcoat: 0.25,
        emissive: new THREE.Color(0x3a0820),
        emissiveIntensity: 0.3,
        side: THREE.DoubleSide,
      });
      const columnMat = new THREE.MeshStandardMaterial({
        color: 0xfbe5d6,
        roughness: 0.45,
        emissive: new THREE.Color(0x3b222a),
        emissiveIntensity: 0.2,
      });
      const stemMat = new THREE.MeshStandardMaterial({
        color: 0x2c4a2b,
        roughness: 0.68,
      });
      const leafMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e4021,
        roughness: 0.34,
        clearcoat: 0.38,
        side: THREE.DoubleSide,
      });
      const mossMat = new THREE.MeshStandardMaterial({
        color: 0x22331b,
        roughness: 0.94,
      });
      const barkMat = new THREE.MeshStandardMaterial({
        color: 0x2b1f1a,
        roughness: 0.88,
      });

      const mantisPinkMat = new THREE.MeshPhysicalMaterial({
        color: 0xf7cddb,
        roughness: 0.25,
        metalness: 0.02,
        clearcoat: 0.6,
        clearcoatRoughness: 0.18,
        sheen: 0.75,
        sheenColor: new THREE.Color(0xffc2e2),
        emissive: new THREE.Color(0x3e162a),
        emissiveIntensity: 0.26,
      });
      const mantisRoseMat = new THREE.MeshPhysicalMaterial({
        color: 0xe38cb2,
        roughness: 0.28,
        clearcoat: 0.5,
        emissive: new THREE.Color(0x380c22),
        emissiveIntensity: 0.24,
      });
      const mantisSpineMat = new THREE.MeshStandardMaterial({
        color: 0xfff0f6,
        roughness: 0.22,
        emissive: new THREE.Color(0x2a1420),
        emissiveIntensity: 0.18,
      });
      const mantisEyeMat = new THREE.MeshPhysicalMaterial({
        color: 0xb85e8e,
        roughness: 0.12,
        clearcoat: 1.0,
        emissive: new THREE.Color(0x2d0a1f),
        emissiveIntensity: 0.25,
      });

      // Mossy bark & orchid root mound base inside the vitrine
      const barkBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.41, 0.46, 0.09, 28),
        barkMat
      );
      barkBase.position.y = 0.045;
      barkBase.receiveShadow = true;
      group.add(barkBase);

      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const tuft = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.11 + (i % 3) * 0.025, 1),
          mossMat
        );
        tuft.scale.set(1.3, 0.45, 1.1);
        tuft.position.set(
          Math.cos(ang) * (0.16 + (i % 2) * 0.14),
          0.085,
          Math.sin(ang) * (0.16 + (i % 2) * 0.14)
        );
        group.add(tuft);
      }

      // Broad glossy Phalaenopsis basal leaves arching outward
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2 + 0.3;
        const leafGeo = new THREE.PlaneGeometry(0.16, 0.42, 6, 10);
        const lPos = leafGeo.attributes.position;
        for (let k = 0; k < lPos.count; k++) {
          const lx = lPos.getX(k);
          const ly = lPos.getY(k) + 0.21; // 0..0.42
          const t = ly / 0.42;
          const taper = Math.sin(t * Math.PI * 0.92 + 0.12);
          lPos.setX(k, lx * (0.3 + taper * 0.85));
          lPos.setY(k, ly * 0.88);
          lPos.setZ(k, -Math.pow(t, 1.8) * 0.16 + (lx * lx) * 1.4);
        }
        leafGeo.computeVertexNormals();
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.set(Math.cos(ang) * 0.1, 0.09, Math.sin(ang) * 0.1);
        leaf.rotation.y = -ang + Math.PI / 2;
        leaf.rotation.x = 0.85;
        leaf.castShadow = true;
        group.add(leaf);
      }

      // Curved sculpted Phalaenopsis lateral petal & sepal geometries (preserving UVs from throat v=0 to tip v=1)
      const createCurvedOrchidPetalGeo = (
        width: number,
        height: number,
        roundness: number,
        cupDepth: number
      ) => {
        const geo = new THREE.PlaneGeometry(1, 1, 14, 14);
        const pos = geo.attributes.position;
        const uvs = geo.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
          const u = uvs.getX(i); // 0..1
          const v = uvs.getY(i); // 0 (throat) .. 1 (outer edge)
          const sx = (u - 0.5) * 2; // -1..1
          const profile =
            0.14 +
            Math.pow(Math.sin(Math.min(1, v * 0.96) * Math.PI), roundness) *
              0.92;
          const x = sx * (width * 0.5) * profile;
          const notchDip = (1 - sx * sx) * 0.04 * Math.pow(v, 3);
          const y = (v - notchDip) * height;
          const z =
            Math.sin(v * Math.PI) * cupDepth -
            sx * sx * v * cupDepth * 0.85;
          pos.setXYZ(i, x, y, z);
        }
        geo.computeVertexNormals();
        return geo;
      };

      const latPetalGeo = createCurvedOrchidPetalGeo(0.95, 0.88, 0.55, 0.075);
      const sepalGeo = createCurvedOrchidPetalGeo(0.54, 0.82, 0.88, 0.05);

      const createOrchidBlossom = (scale: number) => {
        const flower = new THREE.Group();

        // Two massive rounded moth-orchid lateral petals
        [-1, 1].forEach((side) => {
          const p = new THREE.Mesh(latPetalGeo, petalMat);
          p.rotation.z = -side * 1.18;
          p.rotation.y = -side * 0.22;
          p.rotation.x = 0.08;
          p.position.set(side * 0.03, 0.02, 0.015);
          p.castShadow = true;
          flower.add(p);
        });

        // Dorsal top sepal + two lower lateral sepals
        const dorsal = new THREE.Mesh(sepalGeo, sepalMat);
        dorsal.position.set(0, 0.04, -0.02);
        dorsal.rotation.x = 0.14;
        flower.add(dorsal);

        [-1, 1].forEach((side) => {
          const sep = new THREE.Mesh(sepalGeo, sepalMat);
          sep.scale.set(0.9, 0.88, 1);
          sep.rotation.z = -side * 2.52;
          sep.rotation.x = 0.1;
          sep.position.set(side * 0.025, -0.02, -0.015);
          flower.add(sep);
        });

        // Deep magenta 3-lobed labellum (lip) & pearlescent pollen column
        const lipCenter = new THREE.Mesh(
          new THREE.ConeGeometry(0.11, 0.24, 12),
          lipMat
        );
        lipCenter.rotation.x = Math.PI * 0.65;
        lipCenter.position.set(0, -0.055, 0.12);
        lipCenter.scale.set(1.15, 1, 0.65);
        flower.add(lipCenter);

        [-1, 1].forEach((side) => {
          const lobe = new THREE.Mesh(
            new THREE.SphereGeometry(0.068, 10, 10),
            lipMat
          );
          lobe.scale.set(0.6, 1.15, 0.9);
          lobe.position.set(side * 0.068, 0.005, 0.095);
          lobe.rotation.z = side * 0.35;
          flower.add(lobe);
        });

        const col = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.042, 0.08, 6, 10),
          columnMat
        );
        col.rotation.x = Math.PI * 0.42;
        col.position.set(0, 0.02, 0.095);
        flower.add(col);

        flower.scale.setScalar(scale);
        return flower;
      };

      // Lush canopy of 10 pink orchids forming an enveloping floral bower around the mantis
      const blossomSpecs: Array<{
        pos: [number, number, number];
        rot: [number, number, number];
        scale: number;
        stemStart: [number, number, number];
      }> = [
        { pos: [-0.2, 0.86, -0.14], rot: [0.16, 0.28, 0.12], scale: 0.27, stemStart: [-0.08, 0.09, -0.18] },
        { pos: [0.19, 0.92, -0.15], rot: [0.18, -0.25, -0.1], scale: 0.26, stemStart: [0.06, 0.09, -0.18] },
        { pos: [-0.26, 0.62, -0.04], rot: [0.08, 0.48, 0.15], scale: 0.25, stemStart: [-0.14, 0.09, -0.1] },
        { pos: [0.25, 0.65, -0.02], rot: [0.1, -0.5, -0.14], scale: 0.26, stemStart: [0.14, 0.09, -0.1] },
        { pos: [0.0, 0.72, -0.22], rot: [0.08, 0.0, 0.04], scale: 0.29, stemStart: [0.0, 0.09, -0.24] },
        { pos: [0.01, 0.34, 0.14], rot: [-0.16, 0.02, -0.04], scale: 0.26, stemStart: [0.02, 0.08, 0.02] },
        { pos: [-0.24, 0.36, 0.13], rot: [-0.1, 0.42, 0.08], scale: 0.24, stemStart: [-0.12, 0.08, 0.02] },
        { pos: [0.24, 0.38, 0.14], rot: [-0.12, -0.42, -0.08], scale: 0.24, stemStart: [0.12, 0.08, 0.02] },
        { pos: [-0.11, 1.0, -0.21], rot: [0.24, 0.16, 0.08], scale: 0.21, stemStart: [-0.04, 0.09, -0.21] },
        { pos: [0.14, 0.5, -0.18], rot: [0.05, -0.2, -0.1], scale: 0.23, stemStart: [0.08, 0.09, -0.2] },
      ];

      blossomSpecs.forEach((b) => {
        const flower = createOrchidBlossom(b.scale);
        flower.position.set(...b.pos);
        flower.rotation.set(...b.rot);
        group.add(flower);

        const stemCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(...b.stemStart),
          new THREE.Vector3(
            (b.stemStart[0] + b.pos[0]) * 0.55,
            b.pos[1] * 0.55,
            b.pos[2] - 0.06
          ),
          new THREE.Vector3(b.pos[0], b.pos[1], b.pos[2] - 0.03),
        ]);
        const stem = new THREE.Mesh(
          new THREE.TubeGeometry(stemCurve, 14, 0.009, 8, false),
          stemMat
        );
        group.add(stem);
      });

      // Central Hero Pink Orchid Mantis perched upright inside the floral bower
      const mantis = new THREE.Group();
      mantis.position.set(0, 0.44, 0.08);

      // Broad segmented petal-like abdomen tilted gracefully back & up
      const abdomen = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 20, 16),
        mantisPinkMat
      );
      abdomen.scale.set(0.76, 1.55, 0.36);
      abdomen.position.set(0, 0.08, -0.08);
      abdomen.rotation.x = -0.35;
      abdomen.castShadow = true;
      mantis.add(abdomen);

      // 4 rose-pink dorsal tergite chevron bands across the abdomen
      for (let i = 0; i < 4; i++) {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(0.068 - i * 0.009, 0.009, 8, 20),
          mantisRoseMat
        );
        band.scale.set(1.0, 0.48, 0.45);
        band.position.set(0, 0.01 + i * 0.048, -0.06 - i * 0.014);
        band.rotation.x = Math.PI * 0.42;
        mantis.add(band);
      }

      // Slender elongated prothorax neck rising from thorax to head
      const prothorax = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.024, 0.24, 14),
        mantisPinkMat
      );
      prothorax.position.set(0, 0.26, -0.01);
      prothorax.rotation.x = 0.22;
      prothorax.castShadow = true;
      mantis.add(prothorax);

      // Flared petal collar at upper thorax
      const collar = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 12, 10),
        mantisRoseMat
      );
      collar.scale.set(1.1, 0.65, 0.75);
      collar.position.set(0, 0.35, 0.015);
      mantis.add(collar);

      // Triangular head shield + central pointed crown crest + compound eyes + antennae
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.4, 0.032);
      headGroup.rotation.x = 0.22;
      mantis.add(headGroup);

      const headFace = new THREE.Mesh(
        new THREE.ConeGeometry(0.044, 0.075, 4),
        mantisPinkMat
      );
      headFace.rotation.x = Math.PI;
      headFace.rotation.y = Math.PI / 4;
      headFace.scale.set(1.15, 1.0, 0.7);
      headGroup.add(headFace);

      // Iconic pointed petal-pink cephalic crown horn between the eyes
      const crownHorn = new THREE.Mesh(
        new THREE.ConeGeometry(0.018, 0.065, 8),
        mantisRoseMat
      );
      crownHorn.position.set(0, 0.052, -0.004);
      headGroup.add(crownHorn);

      [-1, 1].forEach((side) => {
        const eye = new THREE.Mesh(
          new THREE.SphereGeometry(0.022, 14, 12),
          mantisEyeMat
        );
        eye.scale.set(0.85, 1.25, 0.9);
        eye.position.set(side * 0.034, 0.025, 0.008);
        eye.rotation.z = -side * 0.25;
        headGroup.add(eye);

        const antCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.014, 0.024, 0.022),
          new THREE.Vector3(side * 0.045, 0.085, 0.045),
          new THREE.Vector3(side * 0.075, 0.14, 0.02),
        ]);
        const antenna = new THREE.Mesh(
          new THREE.TubeGeometry(antCurve, 12, 0.0025, 6, false),
          mantisRoseMat
        );
        headGroup.add(antenna);
      });

      // Dramatic Raised Spiny Raptorial Forelegs (matching IMG_9387 pose)
      [-1, 1].forEach((side) => {
        const pShoulder = new THREE.Vector3(side * 0.024, 0.34, 0.025);
        const pElbow = new THREE.Vector3(side * 0.165, 0.22, 0.075);
        const pWrist = new THREE.Vector3(side * 0.215, 0.45, 0.09);
        const pTip = new THREE.Vector3(side * 0.155, 0.56, 0.135);

        const coxaFemur = new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([pShoulder, pElbow]),
            10,
            0.012,
            8,
            false
          ),
          mantisPinkMat
        );
        coxaFemur.castShadow = true;
        mantis.add(coxaFemur);

        const tibiaCurve = new THREE.CatmullRomCurve3([pElbow, pWrist, pTip]);
        const tibia = new THREE.Mesh(
          new THREE.TubeGeometry(tibiaCurve, 14, 0.013, 8, false),
          mantisPinkMat
        );
        tibia.castShadow = true;
        mantis.add(tibia);

        // Sharp ivory-pink raptorial spines lining the raised forearm
        for (let s = 1; s <= 7; s++) {
          const t = s / 8;
          const pt = tibiaCurve.getPoint(t);
          const spine = new THREE.Mesh(
            new THREE.ConeGeometry(0.0045, 0.044 - t * 0.014, 6),
            mantisSpineMat
          );
          spine.position.copy(pt).add(new THREE.Vector3(-side * 0.016, 0.006, 0.012));
          spine.rotation.z = side * 1.15;
          spine.rotation.x = 0.45;
          mantis.add(spine);
        }

        // Hooked tarsal claw tip
        const claw = new THREE.Mesh(
          new THREE.ConeGeometry(0.006, 0.048, 6),
          mantisRoseMat
        );
        claw.position.copy(pTip).add(new THREE.Vector3(-side * 0.012, -0.01, 0.012));
        claw.rotation.z = side * 2.25;
        claw.rotation.x = 0.4;
        mantis.add(claw);
      });

      // 4 Petal-Lobed Walking Legs gripping the orchid bower below
      const legConfigs = [
        { side: -1, hipZ: 0.0, knee: [-0.14, 0.09, 0.06], foot: [-0.16, -0.1, 0.12] },
        { side: 1, hipZ: 0.0, knee: [0.14, 0.09, 0.06], foot: [0.16, -0.1, 0.12] },
        { side: -1, hipZ: -0.04, knee: [-0.16, 0.05, -0.08], foot: [-0.19, -0.13, -0.04] },
        { side: 1, hipZ: -0.04, knee: [0.16, 0.05, -0.08], foot: [0.19, -0.13, -0.04] },
      ];
      legConfigs.forEach((leg) => {
        const pHip = new THREE.Vector3(leg.side * 0.03, 0.12, leg.hipZ);
        const pKnee = new THREE.Vector3(...leg.knee);
        const pFoot = new THREE.Vector3(...leg.foot);
        const legMesh = new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([pHip, pKnee, pFoot]),
            12,
            0.007,
            8,
            false
          ),
          mantisPinkMat
        );
        mantis.add(legMesh);

        // Signature orchid-petal lobe flange on each walking femur
        const petalLobe = new THREE.Mesh(
          new THREE.SphereGeometry(0.042, 12, 10),
          mantisRoseMat
        );
        petalLobe.scale.set(1.25, 0.25, 0.88);
        petalLobe.position.lerpVectors(pHip, pKnee, 0.55);
        petalLobe.rotation.z = -leg.side * 0.42;
        petalLobe.rotation.y = leg.side * 0.3;
        mantis.add(petalLobe);
      });

      group.add(mantis);
      break;
    }

    case 'strawberry_figurine': {
      // Cheerful scarlet strawberry mascot figurine with tall green stem hat, white shoulder blossoms,
      // yellow teardrop seeds, wide green-irised eyes, bright smile, and dual green peace-sign hands.
      const plushRedMat = new THREE.MeshPhysicalMaterial({
        color: 0xe31218,
        roughness: 0.78,
        metalness: 0.02,
        sheen: 0.55,
        sheenRoughness: 0.65,
        sheenColor: new THREE.Color(0xff7878),
      });
      const plushGreenMat = new THREE.MeshPhysicalMaterial({
        color: 0x26b83a,
        roughness: 0.76,
        metalness: 0.02,
        sheen: 0.45,
        sheenRoughness: 0.65,
        sheenColor: new THREE.Color(0x88f590),
      });
      const stemBrimMat = new THREE.MeshPhysicalMaterial({
        color: 0x1ea331,
        roughness: 0.74,
        sheen: 0.4,
      });
      const seedYellowMat = new THREE.MeshStandardMaterial({
        color: 0xf4dc14,
        roughness: 0.48,
        metalness: 0.04,
      });
      const blossomWhiteMat = new THREE.MeshStandardMaterial({
        color: 0xf7f7f3,
        roughness: 0.68,
      });
      const irisGreenMat = new THREE.MeshStandardMaterial({
        color: 0x35c946,
        roughness: 0.35,
      });
      const darkOutlineMat = new THREE.MeshStandardMaterial({
        color: 0x151515,
        roughness: 0.3,
      });
      const eyeHighlightMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
      });
      const lipWhiteMat = new THREE.MeshStandardMaterial({
        color: 0xfaf7f7,
        roughness: 0.52,
      });
      const tonguePinkMat = new THREE.MeshStandardMaterial({
        color: 0xf28fa6,
        roughness: 0.55,
      });
      const visorMeshMat = new THREE.MeshStandardMaterial({
        color: 0x74080c,
        roughness: 0.88,
      });

      // 1. Subtle obsidian & brass gallery base disc (y = 0..0.024)
      const baseDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.26, 0.024, 32),
        obsidianMat
      );
      baseDisc.position.y = 0.012;
      baseDisc.receiveShadow = true;
      group.add(baseDisc);

      const baseTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.245, 0.008, 8, 36),
        brassMat
      );
      baseTrim.rotation.x = Math.PI / 2;
      baseTrim.position.y = 0.024;
      group.add(baseTrim);

      // 2. Bright green mascot shoes & legs (y = 0.024..0.32)
      [-1, 1].forEach((side) => {
        const shoeGroup = new THREE.Group();
        shoeGroup.position.set(side * 0.078, 0.05, 0.026);
        shoeGroup.rotation.y = side * 0.14;

        const shoeBody = new THREE.Mesh(
          new THREE.SphereGeometry(0.056, 20, 14),
          plushGreenMat
        );
        shoeBody.scale.set(0.95, 0.52, 1.38);
        shoeBody.castShadow = true;
        shoeGroup.add(shoeBody);

        const soleRing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.054, 0.012, 20),
          stemBrimMat
        );
        soleRing.scale.set(0.95, 1, 1.36);
        soleRing.position.y = -0.02;
        shoeGroup.add(soleRing);

        group.add(shoeGroup);

        // Slim green legging with subtle ankle fold
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.042, 0.25, 16),
          plushGreenMat
        );
        leg.position.set(side * 0.074, 0.19, 0.0);
        leg.rotation.z = -side * 0.04;
        leg.castShadow = true;
        group.add(leg);

        const ankleCuff = new THREE.Mesh(
          new THREE.TorusGeometry(0.041, 0.01, 8, 16),
          plushGreenMat
        );
        ankleCuff.rotation.x = Math.PI / 2;
        ankleCuff.position.set(side * 0.076, 0.082, 0.004);
        group.add(ankleCuff);
      });

      // 3. Sculpted plump scarlet strawberry body (centered at y = 0.50)
      const berryCenterY = 0.505;
      const berryR = 0.232;
      const berryProfile = (ny: number) => {
        const clamped = Math.max(-1, Math.min(1, ny));
        const taper =
          clamped >= 0
            ? 1.0 + 0.075 * Math.sin((1 - clamped) * Math.PI * 0.5)
            : 1.0 - 0.25 * Math.pow(-clamped, 1.3);
        const rx = berryR * taper;
        const rz = berryR * taper * 0.86;
        return { rx, rz };
      };

      const berryGeo = new THREE.SphereGeometry(berryR, 40, 32);
      const bPos = berryGeo.attributes.position;
      for (let i = 0; i < bPos.count; i++) {
        const px = bPos.getX(i);
        const py = bPos.getY(i);
        const pz = bPos.getZ(i);
        const ny = py / berryR;
        const { rx, rz } = berryProfile(ny);
        const scaleX = rx / berryR;
        const scaleZ = rz / berryR;
        let outY = py * 1.02;
        // Softly flatten crown for the stem hat
        if (ny > 0.86) {
          outY = berryR * 0.86 + (py - berryR * 0.86) * 0.35;
        }
        bPos.setXYZ(i, px * scaleX, outY, pz * scaleZ);
      }
      berryGeo.computeVertexNormals();

      const berryBody = new THREE.Mesh(berryGeo, plushRedMat);
      berryBody.position.set(0, berryCenterY, 0);
      berryBody.castShadow = true;
      berryBody.receiveShadow = true;
      group.add(berryBody);

      // Helper to place decals/features cleanly flush along the curved front surface
      const placeOnFrontBerry = (
        obj: THREE.Object3D,
        x: number,
        yLocal: number,
        outOffset: number
      ) => {
        const ny = yLocal / berryR;
        const { rx, rz } = berryProfile(ny);
        const inside = Math.max(0.02, 1 - (x / rx) * (x / rx) - ny * ny);
        const zBase = rz * Math.sqrt(inside);
        obj.position.set(x, berryCenterY + yLocal * 1.02, zBase + outOffset);
        const normal = new THREE.Vector3(
          x / (rx * rx),
          ny / (berryR * berryR),
          zBase / (rz * rz)
        ).normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          normal
        );
        obj.quaternion.copy(quat);
      };

      // 4. Tall green cylindrical stem hat + white shoulder blossoms on crown (y = 0.70..0.90)
      const hatGroup = new THREE.Group();
      hatGroup.position.set(0, berryCenterY + 0.2, 0.0);

      const hatBrim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.112, 0.026, 24),
        stemBrimMat
      );
      hatBrim.position.y = 0.012;
      hatGroup.add(hatBrim);

      const hatCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.078, 0.09, 0.175, 24),
        plushGreenMat
      );
      hatCrown.position.y = 0.105;
      hatCrown.castShadow = true;
      hatGroup.add(hatCrown);

      const hatTop = new THREE.Mesh(
        new THREE.SphereGeometry(0.078, 20, 12),
        plushGreenMat
      );
      hatTop.scale.set(1, 0.25, 1);
      hatTop.position.y = 0.19;
      hatGroup.add(hatTop);
      group.add(hatGroup);

      // White scalloped flower petals tucked beside the green stem hat on left & right shoulders
      [-1, 1].forEach((side) => {
        const blossom = new THREE.Group();
        blossom.position.set(side * 0.14, berryCenterY + 0.185, 0.035);
        blossom.rotation.z = -side * 0.38;
        blossom.rotation.y = side * 0.22;

        for (let p = 0; p < 3; p++) {
          const petal = new THREE.Mesh(
            new THREE.SphereGeometry(0.032, 12, 10),
            blossomWhiteMat
          );
          petal.scale.set(1.2, 0.45, 0.85);
          petal.position.set((p - 1) * 0.032, (p === 1 ? 0.012 : 0), 0);
          blossom.add(petal);
        }
        group.add(blossom);
      });

      // 5. Yellow teardrop seeds + forehead dark-red sight window
      const visorSlot = new THREE.Mesh(
        new THREE.BoxGeometry(0.056, 0.026, 0.01),
        visorMeshMat
      );
      placeOnFrontBerry(visorSlot, 0, 0.118, 0.002);
      group.add(visorSlot);

      const seedPositions: Array<[number, number, number]> = [
        [-0.088, 0.132, 0.22],
        [0.088, 0.132, -0.22],
        [-0.038, 0.068, 0.08],
        [0.038, 0.068, -0.08],
        [-0.125, 0.062, 0.32],
        [0.125, 0.062, -0.32],
        [-0.165, 0.002, 0.36],
        [0.165, 0.002, -0.36],
      ];
      seedPositions.forEach(([sx, sy, rot]) => {
        const seedGroup = new THREE.Group();
        const seedGeo = new THREE.ConeGeometry(0.016, 0.044, 12);
        seedGeo.scale(1.0, 1.0, 0.38);
        const seedMesh = new THREE.Mesh(seedGeo, seedYellowMat);
        seedMesh.rotation.z = rot;
        seedGroup.add(seedMesh);
        placeOnFrontBerry(seedGroup, sx, sy, 0.004);
        group.add(seedGroup);
      });

      // 6. Wide green-irised cartoon eyes + eyebrow + bright smile
      [-1, 1].forEach((side) => {
        const eyeGroup = new THREE.Group();

        const sclera = new THREE.Mesh(
          new THREE.SphereGeometry(0.04, 20, 14),
          lipWhiteMat
        );
        sclera.scale.set(0.92, 1.15, 0.25);
        eyeGroup.add(sclera);

        const outline = new THREE.Mesh(
          new THREE.TorusGeometry(0.039, 0.004, 8, 24),
          darkOutlineMat
        );
        outline.scale.set(0.92, 1.15, 0.6);
        outline.position.z = 0.003;
        eyeGroup.add(outline);

        const iris = new THREE.Mesh(
          new THREE.CircleGeometry(0.029, 20),
          irisGreenMat
        );
        iris.scale.set(0.92, 1.08, 1);
        iris.position.set(-side * 0.003, -0.002, 0.011);
        eyeGroup.add(iris);

        const pupil = new THREE.Mesh(
          new THREE.CircleGeometry(0.02, 20),
          darkOutlineMat
        );
        pupil.scale.set(0.92, 1.08, 1);
        pupil.position.set(-side * 0.003, -0.002, 0.012);
        eyeGroup.add(pupil);

        const highlight = new THREE.Mesh(
          new THREE.CircleGeometry(0.0065, 12),
          eyeHighlightMat
        );
        highlight.position.set(-side * 0.003 + 0.007, 0.009, 0.013);
        eyeGroup.add(highlight);

        // Two crisp outer eyelashes
        for (let l = 0; l < 2; l++) {
          const lash = new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.0038, 0.004),
            darkOutlineMat
          );
          lash.position.set(side * 0.034, 0.026 - l * 0.011, 0.008);
          lash.rotation.z = side * (0.45 - l * 0.25);
          eyeGroup.add(lash);
        }

        placeOnFrontBerry(eyeGroup, side * 0.068, -0.015, 0.005);
        group.add(eyeGroup);
      });

      // Cute yellow curved brow over left eye (viewer's left)
      const browCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.022, 0, 0),
        new THREE.Vector3(0, 0.008, 0.004),
        new THREE.Vector3(0.022, 0.002, 0),
      ]);
      const browGroup = new THREE.Group();
      browGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(browCurve, 12, 0.0045, 8, false),
          seedYellowMat
        )
      );
      placeOnFrontBerry(browGroup, -0.068, 0.042, 0.006);
      group.add(browGroup);

      // Wide smiling mouth with white lip outline and pink smile interior
      const mouthGroup = new THREE.Group();
      const lipShape = new THREE.Shape();
      lipShape.moveTo(-0.072, 0.01);
      lipShape.quadraticCurveTo(0, 0.0, 0.072, 0.01);
      lipShape.quadraticCurveTo(0, -0.056, -0.072, 0.01);

      const lipGeo = new THREE.ExtrudeGeometry(lipShape, {
        depth: 0.008,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 3,
      });
      const lipMesh = new THREE.Mesh(lipGeo, lipWhiteMat);
      mouthGroup.add(lipMesh);

      const innerMouthShape = new THREE.Shape();
      innerMouthShape.moveTo(-0.056, 0.005);
      innerMouthShape.quadraticCurveTo(0, -0.003, 0.056, 0.005);
      innerMouthShape.quadraticCurveTo(0, -0.04, -0.056, 0.005);
      const innerMouth = new THREE.Mesh(
        new THREE.ShapeGeometry(innerMouthShape),
        tonguePinkMat
      );
      innerMouth.position.z = 0.013;
      mouthGroup.add(innerMouth);

      placeOnFrontBerry(mouthGroup, 0, -0.095, 0.002);
      group.add(mouthGroup);

      // 7. Bright green plush arms & dual peace-sign gloved hands
      [-1, 1].forEach((side) => {
        const armGroup = new THREE.Group();
        armGroup.position.set(side * 0.225, berryCenterY - 0.01, 0.035);

        const sleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.034, 0.085, 14),
          plushGreenMat
        );
        sleeve.rotation.z = side * 1.15;
        sleeve.position.set(side * 0.032, 0.01, 0.015);
        sleeve.castShadow = true;
        armGroup.add(sleeve);

        const handGroup = new THREE.Group();
        handGroup.position.set(side * 0.078, 0.028, 0.035);
        handGroup.rotation.z = -side * 0.12;
        handGroup.rotation.y = -side * 0.28;

        // Plush green palm
        const palm = new THREE.Mesh(
          new THREE.SphereGeometry(0.03, 14, 12),
          plushGreenMat
        );
        palm.scale.set(0.95, 0.95, 0.65);
        handGroup.add(palm);

        // Two upright V-spread peace-sign fingers
        [-1, 1].forEach((fSide) => {
          const finger = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.0095, 0.04, 6, 10),
            plushGreenMat
          );
          finger.position.set(fSide * 0.016, 0.038, 0);
          finger.rotation.z = -fSide * 0.28;
          finger.castShadow = true;
          handGroup.add(finger);
        });

        // Two curled fingers & tucked thumb
        const curled = new THREE.Mesh(
          new THREE.SphereGeometry(0.018, 10, 8),
          plushGreenMat
        );
        curled.position.set(side * 0.012, -0.008, 0.014);
        handGroup.add(curled);

        armGroup.add(handGroup);
        group.add(armGroup);
      });

      break;
    }

    case 'mobius': {
      const plinthBlock = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.08, 0.48),
        obsidianMat
      );
      plinthBlock.position.y = 0.04;
      group.add(plinthBlock);

      const saddle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.09, 0.18, 20),
        brassMat
      );
      saddle.position.y = 0.17;
      group.add(saddle);

      const knotGeo = new THREE.TorusKnotGeometry(0.28, 0.058, 128, 24, 2, 3);
      const knot = new THREE.Mesh(knotGeo, bronzeMat);
      knot.position.y = 0.62;
      knot.castShadow = true;
      group.add(knot);

      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.21, 0.016, 16, 64),
        copperMat
      );
      innerRing.position.y = 0.62;
      innerRing.rotation.set(0.6, 0.3, 0);
      group.add(innerRing);

      group.userData.rotatesSlowly = true;
      break;
    }

    case 'chalk_heart_stone': {
      // Weathered dark slate stone fragment with a carved oval basin & pink chalk "J + E" heart
      const mountBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.045, 0.44),
        obsidianMat
      );
      mountBase.position.y = 0.0225;
      mountBase.castShadow = true;
      mountBase.receiveShadow = true;
      group.add(mountBase);

      const mountStep = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.032, 0.3),
        bronzeMat
      );
      mountStep.position.set(0, 0.061, -0.02);
      mountStep.castShadow = true;
      group.add(mountStep);

      // Front brass museum specimen tag on the stepped mount
      const specimenTag = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.024, 0.01),
        brassMat
      );
      specimenTag.position.set(0, 0.056, 0.132);
      group.add(specimenTag);

      // Rear inclined bronze easel struts bracing the stone slab
      [-0.14, 0.14].forEach((bx) => {
        const strut = new THREE.Mesh(
          new THREE.BoxGeometry(0.032, 0.32, 0.028),
          brassMat
        );
        strut.position.set(bx, 0.21, -0.1);
        strut.rotation.x = 0.44;
        strut.castShadow = true;
        group.add(strut);
      });

      // Tilted cradle assembly holding the sculpted stone specimen
      const stoneHolder = new THREE.Group();
      stoneHolder.position.set(0, 0.42, 0.01);
      stoneHolder.rotation.x = -0.34;
      group.add(stoneHolder);

      const { map: stoneMap, bumpMap: stoneBump, roughnessMap: stoneRough } =
        createChalkHeartStoneTextures(assets.maxAnisotropy);

      const stoneFrontMat = new THREE.MeshStandardMaterial({
        map: stoneMap,
        bumpMap: stoneBump,
        bumpScale: 0.016,
        roughnessMap: stoneRough,
        roughness: 0.92,
        metalness: 0.04,
      });

      const slateEdgeMat = new THREE.MeshStandardMaterial({
        color: 0x3b4346,
        bumpMap: stoneBump,
        bumpScale: 0.018,
        roughness: 0.94,
        metalness: 0.04,
      });

      const slabW = 0.56;
      const slabH = 0.68;
      const slabD = 0.115;
      const slabGeo = new THREE.BoxGeometry(slabW, slabH, slabD, 56, 72, 6);
      const pos = slabGeo.attributes.position;

      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i);
        let vy = pos.getY(i);
        let vz = pos.getZ(i);

        const u = vx / slabW + 0.5;
        const v = vy / slabH + 0.5;

        // Subtle organic chiseled perimeter bevel so the stone reads as natural split rock
        const edgeX = Math.abs(u - 0.5) * 2;
        const edgeY = Math.abs(v - 0.5) * 2;
        const cornerPull = Math.pow(edgeX, 4) * Math.pow(edgeY, 4) * 0.032;
        const chipNoise =
          Math.sin(vy * 19 + vx * 11) * 0.004 +
          Math.cos(vx * 23 - vy * 15) * 0.0035;

        if (vz > slabD * 0.4) {
          // Sculpted front stone face: real 3D concave oval basin matching texture (u=0.5, v=0.36)
          const ell = Math.hypot((u - 0.5) / 0.43, (v - 0.36) / 0.285);
          if (ell < 1.0) {
            const depth = Math.pow(1 - ell * ell, 0.78) * 0.046;
            vz -= depth;
          }
          // Subtle raised lip ridge around the carved oval rim
          const rimFactor = Math.exp(-Math.pow((ell - 1.0) / 0.055, 2));
          vz += rimFactor * 0.008;

          // Natural rock surface undulation + slight upper hairline crack trough
          vz +=
            Math.sin(vx * 14 + vy * 10) * 0.0035 +
            Math.cos(vx * 22 - vy * 17) * 0.002 -
            cornerPull * 0.55;
        } else if (vz < -slabD * 0.4) {
          // Fractured rough stone back strata
          vz -=
            Math.sin(vx * 13 + vy * 17) * 0.012 +
            Math.cos(vy * 21 - vx * 9) * 0.009;
          vz += cornerPull * 0.65;
        } else {
          // Side fracture faces
          vx += Math.sign(vx) * (chipNoise - cornerPull * 0.35);
          vy += Math.sign(vy) * (chipNoise * 0.8 - cornerPull * 0.35);
        }

        pos.setXYZ(i, vx, vy, vz);
      }
      pos.needsUpdate = true;
      slabGeo.computeVertexNormals();
      slabGeo.computeTangents();

      const stoneSlab = new THREE.Mesh(slabGeo, [
        slateEdgeMat,
        slateEdgeMat,
        slateEdgeMat,
        slateEdgeMat,
        stoneFrontMat,
        slateEdgeMat,
      ]);
      stoneSlab.castShadow = true;
      stoneSlab.receiveShadow = true;
      stoneHolder.add(stoneSlab);

      // Front bottom brass saddle lip + twin rivets cradling the slab
      const bottomCradle = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.026, 0.145),
        bronzeMat
      );
      bottomCradle.position.set(0, -slabH / 2 - 0.008, 0.006);
      bottomCradle.castShadow = true;
      stoneHolder.add(bottomCradle);

      [-0.18, 0.18].forEach((rx) => {
        const frontLip = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, 0.044, 0.022),
          brassMat
        );
        frontLip.position.set(rx, -slabH / 2 + 0.014, 0.072);
        frontLip.castShadow = true;
        stoneHolder.add(frontLip);

        // Side caliper retention brackets gripping the stone slab edges
        const sideJaw = new THREE.Mesh(
          new THREE.BoxGeometry(0.024, 0.078, 0.135),
          brassMat
        );
        sideJaw.position.set(
          rx < 0 ? -slabW / 2 - 0.006 : slabW / 2 + 0.006,
          -0.06,
          0
        );
        sideJaw.castShadow = true;
        stoneHolder.add(sideJaw);
      });

      // Preserved pastel pink chalk stick fragment & loose stone flake resting beside the cradle
      const chalkStickMat = new THREE.MeshStandardMaterial({
        color: 0xefa2c0,
        roughness: 0.96,
        metalness: 0.0,
      });
      const chalkStick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.016, 0.095, 10),
        chalkStickMat
      );
      chalkStick.rotation.set(Math.PI / 2, 0.42, 1.15);
      chalkStick.position.set(0.21, 0.06, 0.155);
      chalkStick.castShadow = true;
      group.add(chalkStick);

      const pebbleChip = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.024, 0),
        slateEdgeMat
      );
      pebbleChip.scale.set(1.25, 0.55, 0.95);
      pebbleChip.position.set(-0.22, 0.056, 0.155);
      pebbleChip.rotation.y = 0.7;
      pebbleChip.castShadow = true;
      group.add(pebbleChip);

      group.scale.setScalar(1.3);

      break;
    }

    case 'butterfly_specimen': {
      // Conservatory butterfly specimen perched on a crimson feeder blossom atop a golden nectar vial
      const wingTex = createButterflyWingTexture(assets.maxAnisotropy);
      const wingMat = new THREE.MeshPhysicalMaterial({
        map: wingTex,
        emissiveMap: wingTex,
        emissive: new THREE.Color(0x523c31),
        emissiveIntensity: 0.42,
        color: 0xffffff,
        roughness: 0.48,
        metalness: 0.04,
        sheen: 0.7,
        sheenRoughness: 0.4,
        sheenColor: new THREE.Color(0xede0c8),
        side: THREE.DoubleSide,
      });

      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x33221a,
        roughness: 0.58,
      });
      const flowerRedMat = new THREE.MeshPhysicalMaterial({
        color: 0xd91824,
        roughness: 0.44,
        sheen: 0.55,
        sheenColor: new THREE.Color(0xff7880),
        side: THREE.DoubleSide,
      });
      const flowerInnerMat = new THREE.MeshStandardMaterial({
        color: 0xa30e18,
        roughness: 0.52,
        side: THREE.DoubleSide,
      });
      // All interior materials are opaque so they refract identically inside the vitrine's transmission pass
      const nectarMat = new THREE.MeshPhysicalMaterial({
        color: 0xeba928,
        emissive: new THREE.Color(0x4a2a04),
        emissiveIntensity: 0.28,
        roughness: 0.14,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.5,
      });
      const clearTubeMat = new THREE.MeshPhysicalMaterial({
        color: 0xe6edf0,
        roughness: 0.08,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.75,
      });
      const stopperMat = new THREE.MeshPhysicalMaterial({
        color: 0xf4f0e8,
        roughness: 0.34,
        clearcoat: 0.3,
      });

      // 1. Stepped obsidian & brass museum base with angled cradle stem
      const standBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.21, 0.042, 32),
        obsidianMat
      );
      standBase.position.y = 0.021;
      standBase.receiveShadow = true;
      standBase.castShadow = true;
      group.add(standBase);

      const brassCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.115, 0.032, 28),
        brassMat
      );
      brassCollar.position.set(0, 0.056, -0.03);
      brassCollar.castShadow = true;
      group.add(brassCollar);

      const frontTag = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.02, 0.008),
        brassMat
      );
      frontTag.position.set(0, 0.021, 0.196);
      group.add(frontTag);

      // Brass riser post supporting the tilted nectar vial socket
      const cradlePost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.024, 0.065, 16),
        brassMat
      );
      cradlePost.position.set(0, 0.086, -0.04);
      cradlePost.castShadow = true;
      group.add(cradlePost);

      // 2. Unified coaxial feeder assembly (tube + stopper + blossom + butterfly locked on one local axis)
      const feederAssembly = new THREE.Group();
      feederAssembly.position.set(0, 0.115, -0.04);
      feederAssembly.rotation.x = 0.22; // Graceful slight forward museum presentation angle
      group.add(feederAssembly);

      // Brass socket cup & three gripping prongs attached directly to feederAssembly axis
      const brassCup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.057, 0.044, 0.052, 24),
        brassMat
      );
      brassCup.position.y = 0.018;
      brassCup.castShadow = true;
      feederAssembly.add(brassCup);

      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
        const prong = new THREE.Mesh(
          new THREE.CylinderGeometry(0.006, 0.0075, 0.115, 10),
          brassMat
        );
        prong.position.set(Math.cos(ang) * 0.052, 0.072, Math.sin(ang) * 0.052);
        prong.castShadow = true;
        feederAssembly.add(prong);
      }

      // Golden sugar-nectar tube column (y = 0.035..0.415)
      const nectarFill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.047, 0.044, 0.38, 28),
        nectarMat
      );
      nectarFill.position.y = 0.225;
      nectarFill.castShadow = true;
      feederAssembly.add(nectarFill);

      // Clear acrylic/glass upper neck collar between golden nectar and white stopper (y = 0.415..0.45)
      const tubeNeck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.047, 0.036, 28),
        clearTubeMat
      );
      tubeNeck.position.y = 0.432;
      feederAssembly.add(tubeNeck);

      // Translucent-white cylindrical feeder stopper & nozzle (y = 0.448..0.506)
      const whiteStopper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.053, 0.044, 28),
        stopperMat
      );
      whiteStopper.position.y = 0.468;
      whiteStopper.castShadow = true;
      feederAssembly.add(whiteStopper);

      const stopperNozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.031, 0.037, 0.018, 24),
        stopperMat
      );
      stopperNozzle.position.y = 0.496;
      feederAssembly.add(stopperNozzle);

      // 3. Ruffled crimson feeder blossom plugged directly into the white stopper (y = 0.506)
      const blossomGroup = new THREE.Group();
      blossomGroup.position.set(0, 0.512, 0);

      const blossomSocket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.014, 0.026, 14),
        flowerInnerMat
      );
      blossomSocket.position.y = -0.008;
      blossomGroup.add(blossomSocket);

      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const petal = new THREE.Mesh(
          new THREE.SphereGeometry(0.056, 14, 10),
          flowerRedMat
        );
        petal.scale.set(0.84, 0.22, 1.18);
        petal.position.set(
          Math.cos(ang) * 0.054,
          0.004 + (i % 2) * 0.007,
          Math.sin(ang) * 0.054
        );
        petal.rotation.y = -ang + Math.PI / 2;
        petal.rotation.x = -0.22 + (i % 2) * 0.12;
        petal.castShadow = true;
        blossomGroup.add(petal);
      }

      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + 0.25;
        const innerPetal = new THREE.Mesh(
          new THREE.SphereGeometry(0.038, 12, 8),
          flowerInnerMat
        );
        innerPetal.scale.set(0.82, 0.26, 1.1);
        innerPetal.position.set(Math.cos(ang) * 0.032, 0.016, Math.sin(ang) * 0.032);
        innerPetal.rotation.y = -ang + Math.PI / 2;
        innerPetal.rotation.x = -0.46;
        blossomGroup.add(innerPetal);
      }

      const stamenCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.021, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xf6ca32, roughness: 0.42 })
      );
      stamenCore.position.y = 0.022;
      blossomGroup.add(stamenCore);
      feederAssembly.add(blossomGroup);

      // 4. Larger, high-contrast perched butterfly centered coaxially atop the blossom (y = 0.548)
      const butterfly = new THREE.Group();
      butterfly.position.set(0, 0.548, 0);
      butterfly.rotation.x = 0.24; // Combined with feeder tilt (~0.46 rad), displays dorsal wings clearly

      // Segmented thorax, tapered abdomen, head, eyes, proboscis, legs & antennae
      const thorax = new THREE.Mesh(
        new THREE.SphereGeometry(0.023, 14, 12),
        bodyMat
      );
      thorax.scale.set(0.9, 1.0, 1.55);
      thorax.castShadow = true;
      butterfly.add(thorax);

      const abdomen = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.015, 0.105, 6, 12),
        bodyMat
      );
      abdomen.rotation.x = Math.PI / 2 + 0.12;
      abdomen.position.set(0, -0.008, -0.078);
      abdomen.castShadow = true;
      butterfly.add(abdomen);

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.017, 12, 10),
        bodyMat
      );
      head.position.set(0, 0.007, 0.04);
      butterfly.add(head);

      [-1, 1].forEach((side) => {
        const eye = new THREE.Mesh(
          new THREE.SphereGeometry(0.008, 10, 8),
          new THREE.MeshPhysicalMaterial({ color: 0x160e0a, roughness: 0.15, clearcoat: 1.0 })
        );
        eye.position.set(side * 0.014, 0.009, 0.044);
        butterfly.add(eye);

        // Slender club-tipped antenna curving upward/outward
        const antCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.007, 0.017, 0.048),
          new THREE.Vector3(side * 0.04, 0.06, 0.098),
          new THREE.Vector3(side * 0.072, 0.098, 0.138),
        ]);
        const ant = new THREE.Mesh(
          new THREE.TubeGeometry(antCurve, 12, 0.0025, 6, false),
          bodyMat
        );
        butterfly.add(ant);

        const antTip = new THREE.Mesh(
          new THREE.SphereGeometry(0.0048, 8, 8),
          bodyMat
        );
        antTip.position.set(side * 0.072, 0.098, 0.138);
        butterfly.add(antTip);

        // Legs gripping the crimson blossom center
        [-0.008, 0.015].forEach((lz) => {
          const legCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.012, -0.009, lz),
            new THREE.Vector3(side * 0.025, -0.022, lz + 0.008),
            new THREE.Vector3(side * 0.017, -0.03, lz + 0.002),
          ]);
          butterfly.add(
            new THREE.Mesh(
              new THREE.TubeGeometry(legCurve, 6, 0.002, 5, false),
              bodyMat
            )
          );
        });
      });

      // Delicate curled proboscis reaching straight down into the golden blossom core
      const probCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.0, 0.048),
        new THREE.Vector3(0, -0.016, 0.046),
        new THREE.Vector3(0, -0.026, 0.016),
      ]);
      butterfly.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(probCurve, 10, 0.002, 6, false),
          bodyMat
        )
      );

      // Broad, prominent sculpted forewing (+Z forward) & scalloped hindwing (-Z backward)
      const buildWingGeometry = (isForewing: boolean) => {
        const shape = new THREE.Shape();
        if (isForewing) {
          shape.moveTo(0, 0);
          shape.bezierCurveTo(0.095, 0.09, 0.225, 0.15, 0.305, 0.115);
          shape.bezierCurveTo(0.32, 0.078, 0.295, 0.008, 0.25, -0.055);
          shape.bezierCurveTo(0.17, -0.078, 0.078, -0.055, 0, -0.014);
        } else {
          shape.moveTo(0, -0.01);
          shape.bezierCurveTo(0.078, -0.006, 0.178, -0.034, 0.205, -0.098);
          shape.bezierCurveTo(0.195, -0.165, 0.125, -0.215, 0.058, -0.198);
          shape.bezierCurveTo(0.018, -0.158, 0.006, -0.088, 0, -0.01);
        }
        shape.closePath();

        const geo = new THREE.ShapeGeometry(shape, 20);
        const pos = geo.attributes.position;
        const uv = geo.attributes.uv;
        const minX = 0;
        const maxX = isForewing ? 0.318 : 0.21;
        const minY = isForewing ? -0.078 : -0.215;
        const maxY = isForewing ? 0.15 : -0.006;

        for (let i = 0; i < pos.count; i++) {
          const px = pos.getX(i);
          const py = pos.getY(i);
          const u = THREE.MathUtils.clamp((px - minX) / (maxX - minX), 0, 1);
          const v = THREE.MathUtils.clamp((py - minY) / (maxY - minY), 0, 1);
          uv.setXY(i, u, v);
          const camber = Math.sin(u * Math.PI) * 0.018;
          pos.setZ(i, -camber);
        }
        uv.needsUpdate = true;
        geo.computeVertexNormals();
        return geo;
      };

      const forewingGeo = buildWingGeometry(true);
      const hindwingGeo = buildWingGeometry(false);

      [-1, 1].forEach((side) => {
        const wingPair = new THREE.Group();
        wingPair.position.set(side * 0.014, 0.014, 0.006);
        wingPair.rotation.z = side * 0.24; // Open, clearly readable wing dihedral

        const fore = new THREE.Mesh(forewingGeo, wingMat);
        fore.rotation.x = Math.PI / 2;
        if (side === -1) {
          fore.scale.x = -1;
        }
        fore.castShadow = true;
        wingPair.add(fore);

        const hind = new THREE.Mesh(hindwingGeo, wingMat);
        hind.rotation.x = Math.PI / 2;
        hind.position.y = -0.004;
        if (side === -1) {
          hind.scale.x = -1;
        }
        hind.castShadow = true;
        wingPair.add(hind);

        butterfly.add(wingPair);
      });

      feederAssembly.add(butterfly);
      break;
    }

    case 'portrait_plaque': {
      // Tabletop bronze & obsidian museum plaque showcasing the JR's Printing Press photobooth print
      const standBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.045, 0.34),
        obsidianMat
      );
      standBase.position.y = 0.0225;
      standBase.castShadow = true;
      standBase.receiveShadow = true;
      group.add(standBase);

      const standStep = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.032, 0.24),
        bronzeMat
      );
      standStep.position.set(0, 0.06, -0.01);
      standStep.castShadow = true;
      group.add(standStep);

      // Rear bronze easel struts supporting the tilted plaque
      [-0.18, 0.18].forEach((bx) => {
        const strut = new THREE.Mesh(
          new THREE.BoxGeometry(0.035, 0.32, 0.03),
          brassMat
        );
        strut.position.set(bx, 0.21, -0.09);
        strut.rotation.x = 0.38;
        strut.castShadow = true;
        group.add(strut);
      });

      // Tilted tabletop plaque assembly
      const plaqueHolder = new THREE.Group();
      plaqueHolder.position.set(0, 0.49, 0.01);
      plaqueHolder.rotation.x = -0.15;
      group.add(plaqueHolder);

      // Heavy beveled dark-bronze & ebony outer slab
      const outerSlab = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.86, 0.042),
        obsidianMat
      );
      outerSlab.castShadow = true;
      outerSlab.receiveShadow = true;
      plaqueHolder.add(outerSlab);

      // Warm brushed-brass inner trim border
      const trimBevel = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.8, 0.016),
        brassMat
      );
      trimBevel.position.z = 0.018;
      plaqueHolder.add(trimBevel);

      // Corner brass rosette pins
      [
        [-0.255, 0.385],
        [0.255, 0.385],
        [-0.255, -0.385],
        [0.255, -0.385],
      ].forEach(([rx, ry]) => {
        const pin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.011, 0.011, 0.012, 12),
          brassMat
        );
        pin.rotation.x = Math.PI / 2;
        pin.position.set(rx, ry, 0.026);
        plaqueHolder.add(pin);
      });

      // Front bottom cradle ledge lip
      const bottomLip = new THREE.Mesh(
        new THREE.BoxGeometry(0.61, 0.024, 0.068),
        bronzeMat
      );
      bottomLip.position.set(0, -0.432, 0.018);
      bottomLip.castShadow = true;
      plaqueHolder.add(bottomLip);

      // Silver-gelatin photographic plaque print surface (2:3 portrait aspect ratio)
      const printMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.36,
        metalness: 0.02,
        clearcoat: 0.55,
        clearcoatRoughness: 0.16,
      });

      const loader = new THREE.TextureLoader();
      loader.load(assetUrl('/assets/images/IMG_1340_1a1d9369.JPG'), (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = assets.maxAnisotropy;
        tex.needsUpdate = true;
        printMat.map = tex;
        printMat.needsUpdate = true;
      });

      const printPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.495, 0.745),
        printMat
      );
      printPlane.position.z = 0.0275;
      plaqueHolder.add(printPlane);

      break;
    }

    case 'stele': {
      const { map, bumpMap } = createSteleReliefTexture(assets.maxAnisotropy);
      const basaltReliefMat = new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: 0.035,
        roughness: 0.85,
        metalness: 0.06,
      });

      const cradle = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.1, 0.34),
        bronzeMat
      );
      cradle.position.y = 0.05;
      group.add(cradle);

      const steleShape = new THREE.Shape();
      steleShape.moveTo(-0.34, 0);
      steleShape.lineTo(0.34, 0);
      steleShape.lineTo(0.32, 0.88);
      steleShape.absarc(0, 0.88, 0.32, 0, Math.PI, false);
      steleShape.closePath();

      const steleGeo = new THREE.ExtrudeGeometry(steleShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        bevelSegments: 3,
      });
      steleGeo.translate(0, 0.08, -0.07);
      const slab = new THREE.Mesh(steleGeo, basaltReliefMat);
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);
      break;
    }

    case 'sundial_spire': {
      const wroughtMat = new THREE.MeshStandardMaterial({
        color: 0x262220,
        roughness: 0.62,
        metalness: 0.72,
      });

      const step1 = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.25, 0.18, 36),
        travertineMat
      );
      step1.position.y = 0.09;
      step1.receiveShadow = true;
      group.add(step1);

      const crescent = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.14, 18, 64, Math.PI * 1.22),
        wroughtMat
      );
      crescent.position.y = 1.95;
      crescent.rotation.z = -Math.PI * 0.15;
      crescent.castShadow = true;
      group.add(crescent);

      const needle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.085, 3.6, 16),
        brassMat
      );
      needle.position.set(0.25, 1.95, 0);
      needle.rotation.z = -0.38;
      needle.castShadow = true;
      group.add(needle);

      const eqRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.88, 0.032, 16, 48),
        brassMat
      );
      eqRing.position.y = 1.95;
      eqRing.rotation.set(Math.PI / 2.4, 0.2, 0);
      eqRing.castShadow = true;
      group.add(eqRing);
      break;
    }

    case 'bagel_lump': {
      // Sculpted fur-carved bear-like clay creature with a circular void head ("The Bagel Lump")
      const furTex = createBagelLumpFurTexture(assets.maxAnisotropy);
      const furBump = createBagelLumpFurBumpTexture(assets.maxAnisotropy);
      const placardTex = createBagelLumpPlacardTexture(assets.maxAnisotropy);

      const clayFurMat = new THREE.MeshStandardMaterial({
        map: furTex,
        bumpMap: furBump,
        bumpScale: 0.022,
        color: 0xffffff,
        roughness: 0.84,
        metalness: 0.02,
      });

      const clayCreviceMat = new THREE.MeshStandardMaterial({
        map: furTex,
        bumpMap: furBump,
        bumpScale: 0.016,
        color: 0x6f4736,
        roughness: 0.9,
        metalness: 0.01,
      });

      const snoutMat = new THREE.MeshStandardMaterial({
        color: 0x5c3626,
        roughness: 0.62,
        metalness: 0.02,
      });

      const darkHollowMat = new THREE.MeshStandardMaterial({
        color: 0x1d0f0a,
        roughness: 0.92,
      });

      const eyePupilMat = new THREE.MeshPhysicalMaterial({
        color: 0x120906,
        roughness: 0.16,
        clearcoat: 0.9,
      });

      const concreteMat = new THREE.MeshStandardMaterial({
        color: 0x5d5e62,
        roughness: 0.94,
        metalness: 0.03,
      });

      const amberResinMat = new THREE.MeshPhysicalMaterial({
        color: 0xb67d1e,
        roughness: 0.25,
        clearcoat: 0.85,
        transmission: assets.isSoftwareGl ? 0 : 0.35,
        transparent: true,
        opacity: 0.92,
      });

      // 1. Concrete gallery mounting slab + amber resin foot ring
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(0.88, 0.048, 0.64),
        concreteMat
      );
      slab.position.set(0, 0.024, 0);
      slab.receiveShadow = true;
      slab.castShadow = true;
      group.add(slab);

      const amberFoot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.188, 0.2, 0.02, 32),
        amberResinMat
      );
      amberFoot.position.set(0, 0.056, 0.02);
      group.add(amberFoot);

      // 2. Warm amber LED rope light curving behind the base (matches photograph)
      const ropeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.42, 0.23, -0.05),
        new THREE.Vector3(-0.28, 0.12, -0.14),
        new THREE.Vector3(0, 0.075, -0.18),
        new THREE.Vector3(0.28, 0.12, -0.14),
        new THREE.Vector3(0.42, 0.23, -0.05),
      ]);
      const ropeTubeMat = new THREE.MeshPhysicalMaterial({
        color: 0xffdf9a,
        roughness: 0.2,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const ropeTube = new THREE.Mesh(
        new THREE.TubeGeometry(ropeCurve, 36, 0.015, 10, false),
        ropeTubeMat
      );
      group.add(ropeTube);

      const ledGeo = new THREE.SphereGeometry(0.008, 8, 8);
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xffd27a,
        emissive: 0xffaa33,
        emissiveIntensity: 2.4,
        roughness: 0.3,
      });
      const ledCount = 18;
      const ledNodes = new THREE.InstancedMesh(ledGeo, ledMat, ledCount);
      const ledDummy = new THREE.Object3D();
      for (let i = 0; i < ledCount; i++) {
        const pt = ropeCurve.getPointAt(i / (ledCount - 1));
        ledDummy.position.copy(pt);
        ledDummy.updateMatrix();
        ledNodes.setMatrixAt(i, ledDummy.matrix);
      }
      ledNodes.instanceMatrix.needsUpdate = true;
      ledNodes.computeBoundingSphere();
      group.add(ledNodes);

      // 3. Plump pear-shaped carved fur belly & torso
      const torsoGeo = new THREE.SphereGeometry(0.228, 36, 28);
      const tPos = torsoGeo.attributes.position;
      for (let i = 0; i < tPos.count; i++) {
        let vx = tPos.getX(i);
        let vy = tPos.getY(i);
        let vz = tPos.getZ(i);

        // Gently flatten bottom and swell lower belly while tapering slightly near shoulders
        const normY = (vy + 0.228) / 0.456; // 0..1
        const bellyBoost = 1.0 + Math.sin(normY * Math.PI) * 0.1 - normY * 0.14;
        vx *= 1.04 * bellyBoost;
        vz *= 0.94 * bellyBoost;
        vy *= 1.02;

        if (vy < -0.175) {
          vy = -0.175 - (vy + 0.175) * 0.18;
        }
        tPos.setXYZ(i, vx, vy, vz);
      }
      torsoGeo.computeVertexNormals();

      const torso = new THREE.Mesh(torsoGeo, clayFurMat);
      torso.position.set(0, 0.25, 0.02);
      torso.castShadow = true;
      torso.receiveShadow = true;
      group.add(torso);

      // Soft furry neck collar transition
      const neckCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.135, 0.165, 0.08, 28),
        clayFurMat
      );
      neckCollar.position.set(0, 0.475, 0.015);
      neckCollar.castShadow = true;
      group.add(neckCollar);

      // 4. Short curved arms & rounded paws resting on the belly
      [-1, 1].forEach((side) => {
        const armCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.165, 0.405, 0.01),
          new THREE.Vector3(side * 0.245, 0.315, 0.07),
          new THREE.Vector3(side * 0.215, 0.245, 0.155),
          new THREE.Vector3(side * 0.135, 0.248, 0.192),
        ]);
        const armMesh = new THREE.Mesh(
          new THREE.TubeGeometry(armCurve, 22, 0.052, 14, false),
          clayFurMat
        );
        armMesh.castShadow = true;
        armMesh.receiveShadow = true;
        group.add(armMesh);

        // Rounded sculpted paw resting against belly
        const paw = new THREE.Mesh(
          new THREE.SphereGeometry(0.054, 18, 14),
          clayFurMat
        );
        paw.scale.set(1.02, 0.88, 0.82);
        paw.position.set(side * 0.125, 0.248, 0.2);
        paw.castShadow = true;
        group.add(paw);

        // Small inward thumb nub
        const thumb = new THREE.Mesh(
          new THREE.SphereGeometry(0.024, 12, 10),
          clayFurMat
        );
        thumb.scale.set(0.85, 1.15, 0.85);
        thumb.position.set(side * 0.095, 0.275, 0.21);
        group.add(thumb);
      });

      // 5. Signature donut/bagel head with clean circular void in the center of the face
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.695, 0.018);

      const headShape = new THREE.Shape();
      // Slight organic cheek fullness with round top & chin
      const outerSteps = 56;
      for (let i = 0; i <= outerSteps; i++) {
        const a = (i / outerSteps) * Math.PI * 2;
        const cheek = 1.0 + 0.055 * Math.cos(2 * a) - 0.025 * Math.sin(a);
        const px = Math.cos(a) * 0.192 * cheek;
        const py = Math.sin(a) * 0.178;
        if (i === 0) headShape.moveTo(px, py);
        else headShape.lineTo(px, py);
      }

      const holePath = new THREE.Path();
      // Circular void slightly raised so jaw & snout sit cleanly below it
      holePath.absarc(0, 0.02, 0.088, 0, Math.PI * 2, true);
      headShape.holes.push(holePath);

      const headGeo = new THREE.ExtrudeGeometry(headShape, {
        depth: 0.085,
        bevelEnabled: true,
        bevelThickness: 0.064,
        bevelSize: 0.044,
        bevelSegments: 10,
        curveSegments: 48,
      });
      headGeo.translate(0, 0, -0.0425);

      // Cylindrical/radial UV projection so fur carving flows cleanly around the bagel contour
      const hPos = headGeo.attributes.position;
      const hUv = headGeo.attributes.uv;
      for (let i = 0; i < hPos.count; i++) {
        const px = hPos.getX(i);
        const py = hPos.getY(i);
        const pz = hPos.getZ(i);
        const angle = Math.atan2(px, pz + 0.001);
        const u = 0.5 + angle / (Math.PI * 2);
        const v = (py + 0.25) * 2.0;
        hUv.setXY(i, u, v);
      }
      hUv.needsUpdate = true;
      headGeo.computeVertexNormals();

      const headMesh = new THREE.Mesh(headGeo, clayFurMat);
      headMesh.castShadow = true;
      headMesh.receiveShadow = true;
      headGroup.add(headMesh);

      // 6. Cupped bear ears at upper left & right corners
      [-1, 1].forEach((side) => {
        const earGroup = new THREE.Group();
        earGroup.position.set(side * 0.168, 0.185, -0.005);
        earGroup.rotation.z = -side * 0.48;

        const outerEar = new THREE.Mesh(
          new THREE.SphereGeometry(0.056, 20, 16),
          clayFurMat
        );
        outerEar.scale.set(1.02, 0.94, 0.58);
        outerEar.castShadow = true;
        earGroup.add(outerEar);

        const innerEar = new THREE.Mesh(
          new THREE.SphereGeometry(0.034, 16, 12),
          clayCreviceMat
        );
        innerEar.scale.set(0.95, 0.88, 0.35);
        innerEar.position.set(0, -0.005, 0.02);
        earGroup.add(innerEar);

        headGroup.add(earGroup);
      });

      // 7. Two hollowed sculpted eyes flanking the upper sides of the bagel hole
      [-1, 1].forEach((side) => {
        const eyeGroup = new THREE.Group();
        eyeGroup.position.set(side * 0.156, 0.044, 0.094);
        eyeGroup.rotation.y = side * 0.36;

        const browRim = new THREE.Mesh(
          new THREE.TorusGeometry(0.025, 0.0085, 10, 20),
          clayFurMat
        );
        browRim.scale.set(1.1, 0.85, 0.85);
        eyeGroup.add(browRim);

        const socket = new THREE.Mesh(
          new THREE.SphereGeometry(0.019, 14, 12),
          darkHollowMat
        );
        socket.scale.set(1.0, 0.85, 0.52);
        socket.position.z = -0.002;
        eyeGroup.add(socket);

        const pupil = new THREE.Mesh(
          new THREE.SphereGeometry(0.009, 12, 10),
          eyePupilMat
        );
        pupil.position.z = 0.006;
        eyeGroup.add(pupil);

        headGroup.add(eyeGroup);
      });

      // 8. Button snout, nostrils & gentle smile directly beneath the bagel hole
      const muzzleGroup = new THREE.Group();
      muzzleGroup.position.set(0, -0.105, 0.102);

      const snoutPad = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 18, 14),
        clayFurMat
      );
      snoutPad.scale.set(1.22, 0.78, 0.72);
      muzzleGroup.add(snoutPad);

      const noseTip = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 16, 12),
        snoutMat
      );
      noseTip.scale.set(1.18, 0.8, 0.78);
      noseTip.position.set(0, 0.015, 0.016);
      muzzleGroup.add(noseTip);

      [-1, 1].forEach((side) => {
        const nostril = new THREE.Mesh(
          new THREE.SphereGeometry(0.0055, 10, 8),
          darkHollowMat
        );
        nostril.position.set(side * 0.0095, 0.014, 0.032);
        muzzleGroup.add(nostril);
      });

      // Carved smiling mouth groove below nose
      const smileCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.044, -0.016, 0.004),
        new THREE.Vector3(-0.02, -0.028, 0.022),
        new THREE.Vector3(0, -0.031, 0.025),
        new THREE.Vector3(0.02, -0.028, 0.022),
        new THREE.Vector3(0.044, -0.016, 0.004),
      ]);
      const smileGroove = new THREE.Mesh(
        new THREE.TubeGeometry(smileCurve, 20, 0.005, 8, false),
        darkHollowMat
      );
      muzzleGroup.add(smileGroove);

      headGroup.add(muzzleGroup);
      group.add(headGroup);

      // 9. Tiny cream-and-black bordered museum card ("The Bagel Lump") on the concrete slab
      const placardMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.185, 0.068, 0.012),
        new THREE.MeshStandardMaterial({
          map: placardTex,
          roughness: 0.72,
        })
      );
      placardMesh.position.set(-0.29, 0.082, 0.145);
      placardMesh.rotation.set(-0.22, 0.22, 0);
      placardMesh.castShadow = true;
      group.add(placardMesh);

      break;
    }

    case 'frog_seats': {
      // Pair of large bright green glossy sculptural frog statues that double as outdoor seats
      const frogTex = createFrogGlazeTexture(assets.maxAnisotropy);
      const frogSkinMat = new THREE.MeshPhysicalMaterial({
        map: frogTex,
        color: 0x4fd420,
        roughness: 0.22,
        metalness: 0.04,
        clearcoat: 0.96,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.32,
      });
      const frogBellyMat = new THREE.MeshPhysicalMaterial({
        map: frogTex,
        color: 0x62dc30,
        roughness: 0.3,
        clearcoat: 0.72,
        clearcoatRoughness: 0.14,
      });
      const frogGrooveMat = new THREE.MeshStandardMaterial({
        color: 0x1e5c0a,
        roughness: 0.38,
      });
      const frogEyePupilMat = new THREE.MeshPhysicalMaterial({
        color: 0x1b450a,
        roughness: 0.14,
        clearcoat: 1.0,
      });
      const turfPadMat = new THREE.MeshStandardMaterial({
        color: 0x2c4a1d,
        roughness: 0.94,
      });
      const padRimMat = new THREE.MeshStandardMaterial({
        color: 0x49453f,
        roughness: 0.85,
      });

      // Individual grounded mossy turf & stone border pads flush on courtyard terrace (y = 0)
      const addTurfIsland = (px: number, pz: number, radius: number) => {
        const rimPad = new THREE.Mesh(
          new THREE.CylinderGeometry(radius, radius + 0.06, 0.032, 32),
          padRimMat
        );
        rimPad.scale.set(0.95, 1, 1.12);
        rimPad.position.set(px, 0.016, pz);
        rimPad.receiveShadow = true;
        group.add(rimPad);

        const turfPad = new THREE.Mesh(
          new THREE.CylinderGeometry(radius - 0.06, radius - 0.03, 0.038, 32),
          turfPadMat
        );
        turfPad.scale.set(0.95, 1, 1.12);
        turfPad.position.set(px, 0.022, pz);
        turfPad.receiveShadow = true;
        group.add(turfPad);
      };
      addTurfIsland(-0.22, 0.85, 0.88);
      addTurfIsland(0.28, -0.88, 0.78);

      const buildFrogSeat = (frogScale: number) => {
        const frog = new THREE.Group();

        // 1. Sculpted frog torso with broad, gently dished saddle back suitable for sitting
        const torsoGeo = new THREE.SphereGeometry(0.46, 32, 24);
        const tPos = torsoGeo.attributes.position;
        for (let i = 0; i < tPos.count; i++) {
          let x = tPos.getX(i);
          let y = tPos.getY(i);
          let z = tPos.getZ(i);

          x *= 1.08;
          z *= 1.38;
          y *= 0.82;

          // Widen hips/belly and flatten bottom so frog sits solidly on the ground
          if (y < -0.18) {
            y = -0.18 + (y + 0.18) * 0.25;
          }
          // Gentle broad saddle contour along top spine (z in -0.25..+0.25) for comfortable seating
          if (y > 0.14 && Math.abs(z) < 0.32) {
            const seatBlend = Math.cos((z / 0.32) * Math.PI * 0.5);
            y -= seatBlend * 0.055;
          }
          // Taper slightly toward snout-neck front and flare hips behind
          if (z > 0.1) {
            x *= 1 - (z - 0.1) * 0.18;
          } else {
            x *= 1 + Math.abs(z) * 0.12;
          }
          tPos.setXYZ(i, x, y, z);
        }
        torsoGeo.computeVertexNormals();
        const torso = new THREE.Mesh(torsoGeo, frogSkinMat);
        torso.position.set(0, 0.38, -0.05);
        torso.rotation.x = 0.18;
        torso.castShadow = true;
        torso.receiveShadow = true;
        frog.add(torso);

        // 2. Broad sculpted frog head & rounded snout
        const headGeo = new THREE.SphereGeometry(0.32, 28, 20);
        const hPos = headGeo.attributes.position;
        for (let i = 0; i < hPos.count; i++) {
          let x = hPos.getX(i);
          let y = hPos.getY(i);
          let z = hPos.getZ(i);

          x *= 1.12;
          y *= 0.72;
          z *= 1.28;
          // Taper snout forward into rounded frog nose
          if (z > 0) {
            const taper = 1 - Math.min(0.45, z * 0.82);
            x *= taper;
            y *= 1 - Math.min(0.32, z * 0.45);
          }
          if (y < -0.06) {
            y *= 0.65;
          }
          hPos.setXYZ(i, x, y, z);
        }
        headGeo.computeVertexNormals();
        const head = new THREE.Mesh(headGeo, frogSkinMat);
        head.position.set(0, 0.68, 0.42);
        head.rotation.x = 0.12;
        head.castShadow = true;
        frog.add(head);

        // Broad throat chin pad underneath jaw
        const chin = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 18, 14),
          frogBellyMat
        );
        chin.scale.set(1.06, 0.55, 1.28);
        chin.position.set(0, 0.55, 0.42);
        frog.add(chin);

        // Carved mouth smile crease wrapping around snout
        const mouthCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.27, 0.62, 0.38),
          new THREE.Vector3(-0.18, 0.59, 0.66),
          new THREE.Vector3(0, 0.58, 0.81),
          new THREE.Vector3(0.18, 0.59, 0.66),
          new THREE.Vector3(0.27, 0.62, 0.38),
        ]);
        const mouth = new THREE.Mesh(
          new THREE.TubeGeometry(mouthCurve, 24, 0.012, 8, false),
          frogGrooveMat
        );
        frog.add(mouth);

        // Raised nostrils, bulbous eyes, eyelid ridges, and concentric tympanum ear disks (IMG_9369)
        [-1, 1].forEach((side) => {
          const nostril = new THREE.Mesh(
            new THREE.SphereGeometry(0.022, 10, 10),
            frogSkinMat
          );
          nostril.position.set(side * 0.055, 0.69, 0.72);
          frog.add(nostril);

          // Bulbous eye dome atop head
          const eyeDome = new THREE.Mesh(
            new THREE.SphereGeometry(0.105, 18, 16),
            frogSkinMat
          );
          eyeDome.scale.set(0.95, 1.05, 1.1);
          eyeDome.position.set(side * 0.17, 0.87, 0.41);
          eyeDome.castShadow = true;
          frog.add(eyeDome);

          // Sculpted eyelid brow ring & subtle dark pupil glint
          const lidRidge = new THREE.Mesh(
            new THREE.TorusGeometry(0.095, 0.018, 10, 20, Math.PI * 1.15),
            frogSkinMat
          );
          lidRidge.position.set(side * 0.175, 0.88, 0.415);
          lidRidge.rotation.set(-0.2, side * 1.2, 0.35);
          frog.add(lidRidge);

          const pupil = new THREE.Mesh(
            new THREE.SphereGeometry(0.042, 12, 10),
            frogEyePupilMat
          );
          pupil.scale.set(0.5, 0.85, 1.05);
          pupil.position.set(side * 0.23, 0.87, 0.44);
          frog.add(pupil);

          // Signature concentric raised ear/tympanum rings behind each eye
          const earGroup = new THREE.Group();
          earGroup.position.set(side * 0.285, 0.71, 0.26);
          earGroup.rotation.y = side * (Math.PI * 0.42);
          earGroup.rotation.x = -0.15;

          const outerRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.098, 0.015, 10, 24),
            frogSkinMat
          );
          earGroup.add(outerRing);

          const innerRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.052, 0.013, 10, 20),
            frogSkinMat
          );
          innerRing.position.z = 0.008;
          earGroup.add(innerRing);

          const centerDot = new THREE.Mesh(
            new THREE.SphereGeometry(0.025, 10, 10),
            frogSkinMat
          );
          centerDot.scale.set(1, 1, 0.65);
          centerDot.position.z = 0.012;
          earGroup.add(centerDot);

          frog.add(earGroup);
        });

        // 3. Muscular Front Legs + Splayed 3-Toed Forefeet
        [-1, 1].forEach((side) => {
          const armCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.26, 0.5, 0.26),
            new THREE.Vector3(side * 0.34, 0.32, 0.44),
            new THREE.Vector3(side * 0.32, 0.09, 0.56),
          ]);
          const arm = new THREE.Mesh(
            new THREE.TubeGeometry(armCurve, 14, 0.088, 14, false),
            frogSkinMat
          );
          arm.castShadow = true;
          frog.add(arm);

          const wristPalm = new THREE.Mesh(
            new THREE.SphereGeometry(0.085, 12, 10),
            frogSkinMat
          );
          wristPalm.scale.set(1.15, 0.45, 1.25);
          wristPalm.position.set(side * 0.32, 0.038, 0.6);
          frog.add(wristPalm);

          [-0.38, 0, 0.38].forEach((angOffset) => {
            const toeAng = side * 0.22 + angOffset;
            const toe = new THREE.Mesh(
              new THREE.CapsuleGeometry(0.026, 0.14, 6, 10),
              frogSkinMat
            );
            toe.rotation.x = Math.PI / 2;
            toe.rotation.z = -toeAng;
            toe.position.set(
              side * 0.32 + Math.sin(toeAng) * 0.11,
              0.028,
              0.61 + Math.cos(toeAng) * 0.11
            );
            toe.castShadow = true;
            frog.add(toe);
          });
        });

        // 4. Huge Folded Hind Thighs (Footrest Ridge!), Calves & Long Webbed Hind Feet
        [-1, 1].forEach((side) => {
          // Folded thigh swept forward along flank (where visitors rest their feet)
          const thighCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.25, 0.24, -0.36),
            new THREE.Vector3(side * 0.44, 0.3, -0.06),
            new THREE.Vector3(side * 0.4, 0.24, 0.18),
          ]);
          const thigh = new THREE.Mesh(
            new THREE.TubeGeometry(thighCurve, 16, 0.135, 16, false),
            frogSkinMat
          );
          thigh.castShadow = true;
          thigh.receiveShadow = true;
          frog.add(thigh);

          const kneeCap = new THREE.Mesh(
            new THREE.SphereGeometry(0.13, 14, 12),
            frogSkinMat
          );
          kneeCap.scale.set(0.95, 0.9, 1.12);
          kneeCap.position.set(side * 0.4, 0.24, 0.18);
          kneeCap.castShadow = true;
          frog.add(kneeCap);

          // Lower shin folded tightly beneath the thigh down to the heel
          const calfCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.4, 0.22, 0.16),
            new THREE.Vector3(side * 0.42, 0.12, -0.14),
            new THREE.Vector3(side * 0.36, 0.055, -0.44),
          ]);
          const calf = new THREE.Mesh(
            new THREE.TubeGeometry(calfCurve, 14, 0.095, 14, false),
            frogSkinMat
          );
          calf.castShadow = true;
          frog.add(calf);

          // Long dramatic splayed webbed hind feet extending forward on the ground
          [-0.22, 0.05, 0.32].forEach((angOff, tIdx) => {
            const tAng = side * 0.25 + angOff;
            const tLen = 0.34 - tIdx * 0.03;
            const toe = new THREE.Mesh(
              new THREE.CapsuleGeometry(0.03, tLen, 6, 10),
              frogSkinMat
            );
            toe.rotation.x = Math.PI / 2;
            toe.rotation.z = -tAng;
            toe.position.set(
              side * 0.37 + Math.sin(tAng) * (tLen * 0.55),
              0.032,
              -0.38 + Math.cos(tAng) * (tLen * 0.55)
            );
            toe.castShadow = true;
            frog.add(toe);
          });

          // Webbing membrane plate uniting the hind toes
          const web = new THREE.Mesh(
            new THREE.CylinderGeometry(0.16, 0.18, 0.02, 3),
            frogBellyMat
          );
          web.scale.set(0.85, 1, 1.45);
          web.position.set(side * 0.42, 0.016, -0.22);
          web.rotation.y = Math.PI + side * 0.24;
          frog.add(web);
        });

        frog.scale.setScalar(frogScale);
        return frog;
      };

      // Hero Large Frog Seat + Companion Frog Seat separated cleanly as an uncrowded pair
      const heroFrog = buildFrogSeat(0.94);
      heroFrog.position.set(-0.22, 0.035, 0.85);
      heroFrog.rotation.y = -0.35;
      group.add(heroFrog);

      const companionFrog = buildFrogSeat(0.82);
      companionFrog.position.set(0.28, 0.035, -0.88);
      companionFrog.rotation.y = -0.78;
      group.add(companionFrog);

      break;
    }

    case 'demie_poupee': {
      // Hans Bellmer's La Demie-Poupée — exact seated articulated pose from exhibition photos
      const woodTex = createPaintedWoodTexture(assets.maxAnisotropy);
      const plaidTex = createPlaidRibbonTexture(assets.maxAnisotropy);
      const sockTex = createRibbedSockTexture(assets.maxAnisotropy);

      const paintedWoodMat = new THREE.MeshPhysicalMaterial({
        map: woodTex,
        color: 0xf2d3c0,
        roughness: 0.34,
        metalness: 0.02,
        clearcoat: 0.42,
        clearcoatRoughness: 0.28,
      });
      const blushWoodMat = new THREE.MeshPhysicalMaterial({
        map: woodTex,
        color: 0xe6b5a2,
        roughness: 0.36,
        metalness: 0.02,
        clearcoat: 0.38,
        clearcoatRoughness: 0.3,
      });
      const jointSeamMat = new THREE.MeshStandardMaterial({
        color: 0x3b261d,
        roughness: 0.85,
      });
      const velvetChokerMat = new THREE.MeshPhysicalMaterial({
        color: 0x161415,
        roughness: 0.92,
        sheen: 0.8,
        sheenColor: new THREE.Color(0x4a4548),
      });
      const plaidFabricMat = new THREE.MeshPhysicalMaterial({
        map: plaidTex,
        roughness: 0.86,
        metalness: 0.0,
        sheen: 0.75,
        sheenRoughness: 0.65,
        sheenColor: new THREE.Color(0xe6c88a),
        side: THREE.DoubleSide,
      });
      const sockFabricMat = new THREE.MeshPhysicalMaterial({
        map: sockTex,
        color: 0xe3dfd6,
        roughness: 0.9,
        metalness: 0.0,
        sheen: 0.75,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0xffffff),
      });
      const patentShoeMat = new THREE.MeshPhysicalMaterial({
        color: 0x111114,
        roughness: 0.12,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.35,
      });
      const steelPinMat = new THREE.MeshStandardMaterial({
        color: 0x363b40,
        metalness: 0.82,
        roughness: 0.35,
      });

      // Helper to create tapered articulated limb segment between two points
      const addLimbSegment = (
        p1: THREE.Vector3,
        p2: THREE.Vector3,
        r1: number,
        r2: number,
        mat: THREE.Material
      ) => {
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const len = dir.length();
        const geo = new THREE.CylinderGeometry(r2, r1, len, 24);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(p1).addScaledVector(dir, 0.5);
        mesh.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          dir.normalize()
        );
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
      };

      // 1. Seated Pelvis & Lower Back resting on plinth
      const pelvisPos = new THREE.Vector3(0, 0.14, -0.32);
      const pelvis = new THREE.Mesh(
        new THREE.SphereGeometry(0.145, 28, 24),
        paintedWoodMat
      );
      pelvis.scale.set(1.06, 0.95, 1.02);
      pelvis.position.copy(pelvisPos);
      pelvis.castShadow = true;
      group.add(pelvis);

      // 2. Torso rising slightly reclined
      const torsoPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.105, 0.0),
        new THREE.Vector2(0.088, 0.10),
        new THREE.Vector2(0.118, 0.22),
        new THREE.Vector2(0.125, 0.30),
        new THREE.Vector2(0.052, 0.36),
        new THREE.Vector2(0.044, 0.40),
        new THREE.Vector2(0.0, 0.40),
      ];
      const torsoGroup = new THREE.Group();
      torsoGroup.position.set(0, 0.18, -0.32);
      torsoGroup.rotation.x = -0.06;

      const torso = new THREE.Mesh(
        new THREE.LatheGeometry(torsoPts, 28),
        paintedWoodMat
      );
      torso.scale.set(1.04, 1.0, 0.78);
      torso.castShadow = true;
      torsoGroup.add(torso);

      // Asymmetric sculpted bust contour
      [-1, 1].forEach((side) => {
        const contour = new THREE.Mesh(
          new THREE.SphereGeometry(0.054, 20, 20),
          paintedWoodMat
        );
        contour.scale.set(0.95, 0.92, 1.05);
        contour.position.set(side * 0.062, 0.255, 0.072);
        contour.castShadow = true;
        torsoGroup.add(contour);
      });
      group.add(torsoGroup);

      // 3. Neck, Black Velvet Choker & Eyeless Elongated Head
      const neckPos = new THREE.Vector3(0, 0.59, -0.33);
      const choker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.048, 0.032, 24),
        velvetChokerMat
      );
      choker.position.copy(neckPos);
      group.add(choker);

      const neckJointRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.044, 0.004, 8, 24),
        jointSeamMat
      );
      neckJointRing.rotation.x = Math.PI / 2;
      neckJointRing.position.set(0, 0.565, -0.33);
      group.add(neckJointRing);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.725, -0.32);
      headGroup.rotation.set(0.06, -0.1, 0.06);

      // Smooth eyeless egg-like wooden cranium
      const cranium = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 32, 32),
        paintedWoodMat
      );
      cranium.scale.set(0.84, 1.24, 0.96);
      cranium.castShadow = true;
      headGroup.add(cranium);

      // Subtle vertical forehead seam & sculpted lips (no eyes)
      const foreheadSeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 0.07, 0.012),
        blushWoodMat
      );
      foreheadSeam.position.set(0, 0.065, 0.078);
      foreheadSeam.rotation.x = -0.35;
      headGroup.add(foreheadSeam);

      const lips = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 14, 12),
        blushWoodMat
      );
      lips.scale.set(1.25, 0.38, 0.65);
      lips.position.set(0, -0.055, 0.082);
      headGroup.add(lips);

      // Twin flared plaid fabric hair ribbons on left & right sides of head
      [-1, 1].forEach((side) => {
        const ribbonGeo = new THREE.CylinderGeometry(0.018, 0.095, 0.17, 16, 1, true);
        // Flatten slightly like folded pleated fabric bow
        ribbonGeo.scale(1.15, 1.0, 0.42);
        const ribbon = new THREE.Mesh(ribbonGeo, plaidFabricMat);
        ribbon.position.set(side * 0.115, -0.02, -0.02);
        ribbon.rotation.z = side * 0.52;
        ribbon.rotation.y = side * 0.25;
        ribbon.castShadow = true;
        headGroup.add(ribbon);
      });
      group.add(headGroup);

      // 4. Single Articulated Right Arm (resting hand flat on plinth)
      const shoulderPos = new THREE.Vector3(-0.145, 0.495, -0.32);
      const elbowPos = new THREE.Vector3(-0.225, 0.23, -0.17);
      const wristPos = new THREE.Vector3(-0.17, 0.048, 0.06);

      const shoulderBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.048, 20, 20),
        paintedWoodMat
      );
      shoulderBall.position.copy(shoulderPos);
      shoulderBall.castShadow = true;
      group.add(shoulderBall);

      addLimbSegment(shoulderPos, elbowPos, 0.044, 0.033, paintedWoodMat);

      const elbowBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.034, 18, 18),
        paintedWoodMat
      );
      elbowBall.position.copy(elbowPos);
      group.add(elbowBall);

      const elbowSeam = new THREE.Mesh(
        new THREE.TorusGeometry(0.034, 0.003, 8, 20),
        jointSeamMat
      );
      elbowSeam.position.copy(elbowPos);
      elbowSeam.rotation.x = Math.PI / 3;
      group.add(elbowSeam);

      addLimbSegment(elbowPos, wristPos, 0.034, 0.024, paintedWoodMat);

      const wristBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.025, 16, 16),
        paintedWoodMat
      );
      wristBall.position.copy(wristPos);
      group.add(wristBall);

      // Articulated Wooden Hand resting on plinth
      const handGroup = new THREE.Group();
      handGroup.position.set(-0.165, 0.022, 0.11);
      handGroup.rotation.y = 0.28;

      const palm = new THREE.Mesh(
        new THREE.BoxGeometry(0.056, 0.022, 0.072),
        paintedWoodMat
      );
      palm.castShadow = true;
      handGroup.add(palm);

      for (let f = 0; f < 4; f++) {
        const fx = -0.02 + f * 0.0135;
        const finger = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0055, 0.007, 0.068 - Math.abs(f - 1.5) * 0.008, 8),
          paintedWoodMat
        );
        finger.rotation.x = Math.PI / 2;
        finger.position.set(fx, -0.002, 0.065);
        handGroup.add(finger);

        const knuckle = new THREE.Mesh(
          new THREE.SphereGeometry(0.007, 8, 8),
          blushWoodMat
        );
        knuckle.position.set(fx, 0.008, 0.034);
        handGroup.add(knuckle);
      }
      const thumb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.0075, 0.048, 8),
        paintedWoodMat
      );
      thumb.rotation.set(Math.PI / 2, 0, -0.55);
      thumb.position.set(0.038, -0.002, 0.026);
      handGroup.add(thumb);
      group.add(handGroup);

      // 5. Single Long Extended Leg + White Ribbed Sock + Sculpted Black Patent Mary Jane Shoe
      const hipPos = new THREE.Vector3(0.03, 0.15, -0.22);
      const kneePos = new THREE.Vector3(0.11, 0.23, 0.10);
      const sockStartPos = new THREE.Vector3(0.175, 0.145, 0.30);

      // Thigh
      addLimbSegment(hipPos, kneePos, 0.095, 0.062, paintedWoodMat);

      // Slender dark steel museum support rod under thigh (as in exhibition photo)
      const thighSupport = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8),
        steelPinMat
      );
      thighSupport.position.set(0.075, 0.08, -0.04);
      group.add(thighSupport);
      const supportFoot = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.006, 0.045),
        steelPinMat
      );
      supportFoot.position.set(0.075, 0.003, -0.04);
      group.add(supportFoot);

      // Knee ball joint with subtle rosy blush
      const kneeBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.062, 22, 22),
        blushWoodMat
      );
      kneeBall.position.copy(kneePos);
      kneeBall.castShadow = true;
      group.add(kneeBall);

      const kneeSeam = new THREE.Mesh(
        new THREE.TorusGeometry(0.061, 0.0035, 8, 24),
        jointSeamMat
      );
      kneeSeam.position.copy(kneePos);
      kneeSeam.rotation.y = 0.25;
      group.add(kneeSeam);

      // Sculpted Glossy Black Patent Mary Jane Shoe (heel resting on plinth, toe pointing upward-forward)
      const shoeSoleMat = new THREE.MeshStandardMaterial({
        color: 0x161414,
        roughness: 0.68,
        metalness: 0.05,
      });
      const shoeLiningMat = new THREE.MeshStandardMaterial({
        color: 0x261d1a,
        roughness: 0.82,
        metalness: 0.02,
      });
      const buckleMetalMat = new THREE.MeshStandardMaterial({
        color: 0xd0d4da,
        metalness: 0.92,
        roughness: 0.16,
      });

      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(0.228, 0.074, 0.458);
      shoeGroup.rotation.order = 'YXZ';
      shoeGroup.rotation.set(-1.05, 0.28, 0.03);
      shoeGroup.updateMatrixWorld(true);

      // Connect bare shin & ribbed sock seamlessly right into the open shoe collar
      const anklePos = shoeGroup.localToWorld(
        new THREE.Vector3(0, 0.044, -0.016)
      );
      addLimbSegment(kneePos, sockStartPos, 0.058, 0.044, paintedWoodMat);
      addLimbSegment(sockStartPos, anklePos, 0.044, 0.022, sockFabricMat);

      // Sock cuff fold ring
      const sockCuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.043, 0.007, 10, 24),
        sockFabricMat
      );
      sockCuff.position.copy(sockStartPos);
      sockCuff.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3().subVectors(anklePos, sockStartPos).normalize()
      );
      group.add(sockCuff);

      // Compact sock foot fill strictly inside the shoe cavity (above footbed, inside quarters)
      const sockInside = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.018, 0.034, 8, 16),
        sockFabricMat
      );
      sockInside.rotation.x = Math.PI / 2;
      sockInside.scale.set(1.0, 1.0, 0.88);
      sockInside.position.set(0, 0.034, -0.008);
      shoeGroup.add(sockInside);

      // Left-foot asymmetric silhouette splines (x = lateral/medial, y = Z forward)
      const leftOutline = new THREE.SplineCurve([
        new THREE.Vector2(0.0, -0.074),
        new THREE.Vector2(-0.024, -0.064),
        new THREE.Vector2(-0.029, -0.040),
        new THREE.Vector2(-0.022, 0.002),
        new THREE.Vector2(-0.036, 0.055),
        new THREE.Vector2(-0.042, 0.095),
        new THREE.Vector2(-0.035, 0.132),
        new THREE.Vector2(-0.018, 0.151),
        new THREE.Vector2(-0.003, 0.155),
      ]);
      const rightOutline = new THREE.SplineCurve([
        new THREE.Vector2(0.0, -0.074),
        new THREE.Vector2(0.024, -0.064),
        new THREE.Vector2(0.030, -0.040),
        new THREE.Vector2(0.028, 0.002),
        new THREE.Vector2(0.040, 0.055),
        new THREE.Vector2(0.044, 0.095),
        new THREE.Vector2(0.034, 0.132),
        new THREE.Vector2(0.015, 0.151),
        new THREE.Vector2(-0.003, 0.155),
      ]);

      const rightSolePts = rightOutline.getPoints(32);
      const leftSolePts = leftOutline.getPoints(32);

      // Map 2D (x, z) -> 2D shape (x, -z) so rotateX(-PI/2) places extrusion along +Y and Z forward
      const soleShape = new THREE.Shape();
      soleShape.moveTo(rightSolePts[0].x, -rightSolePts[0].y);
      for (let i = 1; i < rightSolePts.length; i++) {
        soleShape.lineTo(rightSolePts[i].x, -rightSolePts[i].y);
      }
      for (let i = leftSolePts.length - 2; i >= 0; i--) {
        soleShape.lineTo(leftSolePts[i].x, -leftSolePts[i].y);
      }
      soleShape.closePath();

      // 1. Outsole with gentle arch contour & toe spring
      const outsoleGeo = new THREE.ExtrudeGeometry(soleShape, {
        depth: 0.007,
        bevelEnabled: true,
        bevelThickness: 0.0025,
        bevelSize: 0.0028,
        bevelSegments: 3,
      });
      outsoleGeo.rotateX(-Math.PI / 2);
      const solePos = outsoleGeo.attributes.position;
      const soleArchOffset = (z: number) => {
        const arch =
          z > -0.02 && z < 0.055
            ? Math.sin(((z + 0.02) / 0.075) * Math.PI) * 0.0045
            : 0;
        const toeLift = z > 0.10 ? Math.pow((z - 0.10) / 0.055, 2) * 0.007 : 0;
        return arch + toeLift;
      };
      for (let i = 0; i < solePos.count; i++) {
        const z = solePos.getZ(i);
        solePos.setY(i, solePos.getY(i) + soleArchOffset(z));
      }
      outsoleGeo.computeVertexNormals();
      const outsoleMesh = new THREE.Mesh(outsoleGeo, shoeSoleMat);
      outsoleMesh.position.y = 0.0015;
      outsoleMesh.castShadow = true;
      outsoleMesh.receiveShadow = true;
      shoeGroup.add(outsoleMesh);

      // 2. Low Stacked Block Heel
      const heelShape = new THREE.Shape();
      const heelBackRight = rightSolePts.filter((p) => p.y <= -0.012);
      const heelBackLeft = leftSolePts.filter((p) => p.y <= -0.012);
      heelShape.moveTo(heelBackRight[0].x, -heelBackRight[0].y);
      for (let i = 1; i < heelBackRight.length; i++) {
        heelShape.lineTo(heelBackRight[i].x, -heelBackRight[i].y);
      }
      // Subtle concave heel breast
      heelShape.quadraticCurveTo(0, 0.017, heelBackLeft[heelBackLeft.length - 1].x, -heelBackLeft[heelBackLeft.length - 1].y);
      for (let i = heelBackLeft.length - 2; i >= 0; i--) {
        heelShape.lineTo(heelBackLeft[i].x, -heelBackLeft[i].y);
      }
      heelShape.closePath();

      const heelGeo = new THREE.ExtrudeGeometry(heelShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.0018,
        bevelSize: 0.0014,
        bevelSegments: 2,
      });
      heelGeo.rotateX(-Math.PI / 2);
      const heelMesh = new THREE.Mesh(heelGeo, shoeSoleMat);
      heelMesh.position.y = -0.016;
      heelMesh.castShadow = true;
      shoeGroup.add(heelMesh);

      // 3. Dark Leather Inner Footbed
      const insoleGeo = new THREE.ExtrudeGeometry(soleShape, {
        depth: 0.003,
        bevelEnabled: false,
      });
      insoleGeo.rotateX(-Math.PI / 2);
      insoleGeo.scale(0.84, 1, 0.94);
      const insoleMesh = new THREE.Mesh(insoleGeo, shoeLiningMat);
      insoleMesh.position.set(0, 0.009, 0.003);
      shoeGroup.add(insoleMesh);

      // 4. Sculpted Patent Toe Box & Vamp Dome (parametric surface matching exact sole bounds)
      const leftAtZ = (zTarget: number): number => {
        for (let i = 0; i < leftSolePts.length - 1; i++) {
          const a = leftSolePts[i];
          const b = leftSolePts[i + 1];
          if (zTarget >= a.y && zTarget <= b.y) {
            const t = (zTarget - a.y) / (b.y - a.y || 1);
            return a.x + (b.x - a.x) * t;
          }
        }
        return -0.003;
      };
      const rightAtZ = (zTarget: number): number => {
        for (let i = 0; i < rightSolePts.length - 1; i++) {
          const a = rightSolePts[i];
          const b = rightSolePts[i + 1];
          if (zTarget >= a.y && zTarget <= b.y) {
            const t = (zTarget - a.y) / (b.y - a.y || 1);
            return a.x + (b.x - a.x) * t;
          }
        }
        return -0.003;
      };

      const nU = 28;
      const nV = 24;
      const vampPositions: number[] = [];
      const vampIndices: number[] = [];
      const zTip = 0.155;

      for (let iv = 0; iv <= nV; iv++) {
        const v = iv / nV;
        for (let iu = 0; iu <= nU; iu++) {
          const u = iu / nU;
          // U-shaped throat scoop from side welt (z = 0.022) to instep crest (z = 0.048)
          const edgeFactor = Math.pow(Math.abs(u - 0.5) * 2, 1.85);
          const zStart = 0.048 - 0.026 * edgeFactor;
          const z = zStart + (zTip - zStart) * v;

          const xL = leftAtZ(z);
          const xR = rightAtZ(z);
          const xCenter = (xL + xR) * 0.5;
          const halfW = Math.max(0.001, (xR - xL) * 0.5);

          const ang = u * Math.PI;
          const x = xCenter + halfW * (-Math.cos(ang));

          // Plump rounded Mary Jane toe dome height
          const sToe = Math.max(0, Math.min(1, (z - 0.022) / (zTip - 0.022)));
          const spineH = 0.052 * Math.pow(Math.max(0, 1 - Math.pow(sToe, 1.85)), 0.52);
          const archProfile = Math.pow(Math.sin(ang), 0.68);
          const baseH = 0.007 + soleArchOffset(z);
          const y = baseH + spineH * archProfile;

          vampPositions.push(x, y, z);
        }
      }

      for (let iv = 0; iv < nV; iv++) {
        for (let iu = 0; iu < nU; iu++) {
          const a = iv * (nU + 1) + iu;
          const b = a + 1;
          const c = a + (nU + 1);
          const d = c + 1;
          vampIndices.push(a, c, b);
          vampIndices.push(b, c, d);
        }
      }

      const vampGeo = new THREE.BufferGeometry();
      vampGeo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(vampPositions, 3)
      );
      vampGeo.setIndex(vampIndices);
      vampGeo.computeVertexNormals();

      const vampMat = patentShoeMat.clone();
      vampMat.side = THREE.DoubleSide;
      const vampMesh = new THREE.Mesh(vampGeo, vampMat);
      vampMesh.castShadow = true;
      vampMesh.receiveShadow = true;
      shoeGroup.add(vampMesh);

      // 5. Sculpted Heel Counter & Low-Cut Side Quarter Walls (double-walled collar)
      const backLeftPts = leftSolePts.filter((p) => p.y <= 0.028).reverse();
      const backRightPts = rightSolePts.filter((p) => p.y <= 0.028);
      // Continuous perimeter from left side (+0.028) -> around heel (-0.074) -> right side (+0.028)
      const quarterPerim = [...backLeftPts, ...backRightPts.slice(1)];

      const collarHeightAtZ = (z: number) => {
        const s = Math.max(0, Math.min(1, (0.028 - z) / (0.028 + 0.074)));
        // Dip slightly at sides (0.036), rise around heel counter (0.064)
        return 0.036 + 0.028 * Math.pow(s, 1.35);
      };

      const qPositions: number[] = [];
      const qIndices: number[] = [];
      const nProf = 5; // outer base -> outer mid -> outer rim -> inner rim -> inner base

      quarterPerim.forEach((pt) => {
        const px = pt.x;
        const pz = pt.y;
        const baseY = 0.007 + soleArchOffset(pz);
        const topY = collarHeightAtZ(pz);
        // Inward normal toward interior center (0, -0.02)
        let nx = -px;
        let nz = -0.02 - pz;
        const nLen = Math.hypot(nx, nz) || 1;
        nx /= nLen;
        nz /= nLen;

        const profile: Array<[number, number, number]> = [
          [px, baseY, pz],
          [px + nx * 0.001, (baseY + topY) * 0.52, pz + nz * 0.001],
          [px + nx * 0.005, topY, pz + nz * 0.005],
          [px + nx * 0.009, topY - 0.0015, pz + nz * 0.009],
          [px + nx * 0.008, baseY + 0.003, pz + nz * 0.008],
        ];
        profile.forEach(([vx, vy, vz]) => qPositions.push(vx, vy, vz));
      });

      for (let i = 0; i < quarterPerim.length - 1; i++) {
        for (let p = 0; p < nProf - 1; p++) {
          const a = i * nProf + p;
          const b = a + 1;
          const c = (i + 1) * nProf + p;
          const d = c + 1;
          qIndices.push(a, b, c);
          qIndices.push(b, d, c);
        }
      }

      const quarterGeo = new THREE.BufferGeometry();
      quarterGeo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(qPositions, 3)
      );
      quarterGeo.setIndex(qIndices);
      quarterGeo.computeVertexNormals();

      const quarterMat = patentShoeMat.clone();
      quarterMat.side = THREE.DoubleSide;
      const quarterMesh = new THREE.Mesh(quarterGeo, quarterMat);
      quarterMesh.castShadow = true;
      quarterMesh.receiveShadow = true;
      shoeGroup.add(quarterMesh);

      // 6. Rolled Leather Collar Piping around the U-shaped shoe opening
      const collarPts: THREE.Vector3[] = [];
      for (let i = 0; i < quarterPerim.length; i += 2) {
        const pt = quarterPerim[i];
        let nx = -pt.x;
        let nz = -0.02 - pt.y;
        const nLen = Math.hypot(nx, nz) || 1;
        nx /= nLen;
        nz /= nLen;
        collarPts.push(
          new THREE.Vector3(
            pt.x + nx * 0.006,
            collarHeightAtZ(pt.y),
            pt.y + nz * 0.006
          )
        );
      }
      // Sweep across the curved front vamp throat
      for (let k = 1; k < 10; k++) {
        const u = 1 - k / 10; // right (+X) back to left (-X)
        const edgeFactor = Math.pow(Math.abs(u - 0.5) * 2, 1.85);
        const z = 0.048 - 0.026 * edgeFactor;
        const xL = leftAtZ(z);
        const xR = rightAtZ(z);
        const xCenter = (xL + xR) * 0.5;
        const halfW = (xR - xL) * 0.5;
        const ang = u * Math.PI;
        const x = xCenter + halfW * (-Math.cos(ang));
        const sToe = Math.max(0, Math.min(1, (z - 0.022) / (zTip - 0.022)));
        const spineH = 0.052 * Math.pow(Math.max(0, 1 - Math.pow(sToe, 1.85)), 0.52);
        const y = 0.007 + soleArchOffset(z) + spineH * Math.pow(Math.sin(ang), 0.68);
        collarPts.push(new THREE.Vector3(x, y, z));
      }
      const collarCurve = new THREE.CatmullRomCurve3(collarPts, true);
      const collarPiping = new THREE.Mesh(
        new THREE.TubeGeometry(collarCurve, 44, 0.0032, 8, true),
        patentShoeMat
      );
      shoeGroup.add(collarPiping);

      // 7. Contoured Flat Mary Jane Instep Strap (ExtrudeGeometry arch)
      const strapShape = new THREE.Shape();
      const strapSteps = 20;
      for (let i = 0; i <= strapSteps; i++) {
        const a = Math.PI - (i / strapSteps) * Math.PI;
        const sx = Math.cos(a) * 0.032;
        const sy = 0.030 + Math.sin(a) * 0.039;
        if (i === 0) strapShape.moveTo(sx, sy);
        else strapShape.lineTo(sx, sy);
      }
      for (let i = strapSteps; i >= 0; i--) {
        const a = Math.PI - (i / strapSteps) * Math.PI;
        const sx = Math.cos(a) * 0.027;
        const sy = 0.030 + Math.sin(a) * 0.034;
        strapShape.lineTo(sx, sy);
      }
      strapShape.closePath();

      const strapGeo = new THREE.ExtrudeGeometry(strapShape, {
        depth: 0.013,
        bevelEnabled: true,
        bevelThickness: 0.0012,
        bevelSize: 0.001,
        bevelSegments: 2,
      });
      const strapMesh = new THREE.Mesh(strapGeo, patentShoeMat);
      strapMesh.position.set(0.001, 0, -0.002);
      strapMesh.rotation.x = 0.14;
      strapMesh.castShadow = true;
      shoeGroup.add(strapMesh);

      // Strap keeper tab extending slightly past the outer buckle
      const strapTab = new THREE.Mesh(
        new THREE.BoxGeometry(0.004, 0.014, 0.012),
        patentShoeMat
      );
      strapTab.position.set(0.033, 0.031, 0.005);
      strapTab.rotation.z = -0.15;
      shoeGroup.add(strapTab);

      // 8. Polished Silver/Nickel Mary Jane Buckle on outer (+X) strap side
      const buckleGroup = new THREE.Group();
      buckleGroup.position.set(0.033, 0.043, 0.005);
      buckleGroup.rotation.set(0.14, 0, -0.28);

      const buckleTop = new THREE.Mesh(
        new THREE.BoxGeometry(0.003, 0.0025, 0.017),
        buckleMetalMat
      );
      buckleTop.position.y = 0.007;
      buckleGroup.add(buckleTop);

      const buckleBot = new THREE.Mesh(
        new THREE.BoxGeometry(0.003, 0.0025, 0.017),
        buckleMetalMat
      );
      buckleBot.position.y = -0.007;
      buckleGroup.add(buckleBot);

      const buckleFront = new THREE.Mesh(
        new THREE.BoxGeometry(0.003, 0.016, 0.0025),
        buckleMetalMat
      );
      buckleFront.position.z = 0.0075;
      buckleGroup.add(buckleFront);

      const buckleBack = new THREE.Mesh(
        new THREE.BoxGeometry(0.003, 0.016, 0.0025),
        buckleMetalMat
      );
      buckleBack.position.z = -0.0075;
      buckleGroup.add(buckleBack);

      const buckleProng = new THREE.Mesh(
        new THREE.CylinderGeometry(0.001, 0.001, 0.012, 6),
        buckleMetalMat
      );
      buckleProng.position.x = 0.0015;
      buckleGroup.add(buckleProng);

      shoeGroup.add(buckleGroup);

      group.add(shoeGroup);
      break;
    }

    case 'chessboard': {
      // Giant Sunken Gothic Chessboard (5.04m dais, 0.54m squares, baby-height 0.50m-0.84m pieces)
      const boardTex = createChessboardTexture(assets.maxAnisotropy);
      const sqSize = 0.54;
      const gridSize = sqSize * 8; // 4.32m
      const boardTopY = 0.145;

      const daisLowerMat = new THREE.MeshStandardMaterial({
        color: 0x22201e,
        roughness: 0.76,
        metalness: 0.05,
      });
      const daisFrameMat = new THREE.MeshStandardMaterial({
        color: 0x35322e,
        roughness: 0.56,
        metalness: 0.06,
      });
      const boardSurfaceMat = new THREE.MeshPhysicalMaterial({
        map: boardTex,
        roughness: 0.28,
        metalness: 0.05,
        clearcoat: 0.38,
        clearcoatRoughness: 0.2,
      });
      const ivoryMarbleMat = new THREE.MeshPhysicalMaterial({
        color: 0xd9d0c1,
        roughness: 0.28,
        metalness: 0.04,
        clearcoat: 0.36,
        clearcoatRoughness: 0.22,
      });
      const obsidianBasaltMat = new THREE.MeshPhysicalMaterial({
        color: 0x1b1c20,
        roughness: 0.24,
        metalness: 0.14,
        clearcoat: 0.56,
        clearcoatRoughness: 0.16,
      });

      // 1. Two-tier stepped stone dais at pit bottom
      const stepBase = new THREE.Mesh(
        new THREE.BoxGeometry(5.04, 0.07, 5.04),
        daisLowerMat
      );
      stepBase.position.y = 0.035;
      stepBase.castShadow = true;
      stepBase.receiveShadow = true;
      group.add(stepBase);

      const upperPlinth = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 0.07, 4.8),
        daisFrameMat
      );
      upperPlinth.position.y = 0.105;
      upperPlinth.castShadow = true;
      upperPlinth.receiveShadow = true;
      group.add(upperPlinth);

      // 2. Playing grid & aged brass perimeter frame
      const boardMesh = new THREE.Mesh(
        new THREE.BoxGeometry(gridSize, 0.014, gridSize),
        boardSurfaceMat
      );
      boardMesh.position.y = 0.138;
      boardMesh.receiveShadow = true;
      group.add(boardMesh);

      const trimThick = 0.045;
      const halfSpan = gridSize / 2 + trimThick / 2;
      [
        [0, halfSpan, gridSize + trimThick * 2, trimThick],
        [0, -halfSpan, gridSize + trimThick * 2, trimThick],
        [halfSpan, 0, trimThick, gridSize],
        [-halfSpan, 0, trimThick, gridSize],
      ].forEach(([tx, tz, tw, td]) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(tw, 0.016, td),
          brassMat
        );
        rail.position.set(tx, 0.141, tz);
        rail.receiveShadow = true;
        group.add(rail);
      });

      addContactShadow(group, assets.contactShadowTex, 3.2, 3.2, 0.008);

      // 3. Shared Staunton Lathe & Extrude Geometries (Baby-Height: 0.50m - 0.84m)
      const pawnGeo = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.13, 0),
          new THREE.Vector2(0.13, 0.04),
          new THREE.Vector2(0.11, 0.06),
          new THREE.Vector2(0.115, 0.09),
          new THREE.Vector2(0.085, 0.13),
          new THREE.Vector2(0.056, 0.24),
          new THREE.Vector2(0.046, 0.32),
          new THREE.Vector2(0.086, 0.34),
          new THREE.Vector2(0.048, 0.36),
          new THREE.Vector2(0.072, 0.42),
          new THREE.Vector2(0.068, 0.46),
          new THREE.Vector2(0.036, 0.49),
          new THREE.Vector2(0, 0.50),
        ],
        24
      );

      const rookBodyGeo = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.145, 0),
          new THREE.Vector2(0.145, 0.045),
          new THREE.Vector2(0.125, 0.07),
          new THREE.Vector2(0.13, 0.10),
          new THREE.Vector2(0.098, 0.14),
          new THREE.Vector2(0.078, 0.36),
          new THREE.Vector2(0.108, 0.41),
          new THREE.Vector2(0.115, 0.49),
          new THREE.Vector2(0.078, 0.49),
          new THREE.Vector2(0.072, 0.45),
          new THREE.Vector2(0, 0.45),
        ],
        24
      );
      const merlonGeo = new THREE.BoxGeometry(0.052, 0.07, 0.038);

      const knightBaseGeo = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.15, 0),
          new THREE.Vector2(0.15, 0.045),
          new THREE.Vector2(0.13, 0.07),
          new THREE.Vector2(0.135, 0.105),
          new THREE.Vector2(0.105, 0.145),
          new THREE.Vector2(0.092, 0.185),
          new THREE.Vector2(0, 0.185),
        ],
        24
      );
      const horseShape = new THREE.Shape();
      horseShape.moveTo(-0.075, 0.175);
      horseShape.lineTo(0.085, 0.175);
      horseShape.quadraticCurveTo(0.105, 0.25, 0.068, 0.34); // chest
      horseShape.quadraticCurveTo(0.055, 0.39, 0.125, 0.42); // jaw
      horseShape.lineTo(0.155, 0.445); // lower muzzle
      horseShape.quadraticCurveTo(0.165, 0.48, 0.14, 0.505); // nose tip
      horseShape.lineTo(0.055, 0.555); // bridge of snout
      horseShape.lineTo(0.042, 0.615); // front ear
      horseShape.lineTo(0.015, 0.585); // between ears
      horseShape.lineTo(-0.008, 0.64); // back ear crest (0.64m tall)
      horseShape.quadraticCurveTo(-0.095, 0.57, -0.112, 0.44); // arched mane
      horseShape.quadraticCurveTo(-0.118, 0.30, -0.075, 0.175);
      horseShape.closePath();

      const horseDepth = 0.088;
      const knightHeadGeo = new THREE.ExtrudeGeometry(horseShape, {
        depth: horseDepth,
        bevelEnabled: true,
        bevelThickness: 0.022,
        bevelSize: 0.018,
        bevelSegments: 3,
      });
      knightHeadGeo.translate(0, 0, -horseDepth / 2);
      knightHeadGeo.rotateY(Math.PI / 2);

      const bishopGeo = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.15, 0),
          new THREE.Vector2(0.15, 0.045),
          new THREE.Vector2(0.128, 0.07),
          new THREE.Vector2(0.132, 0.10),
          new THREE.Vector2(0.095, 0.145),
          new THREE.Vector2(0.062, 0.32),
          new THREE.Vector2(0.052, 0.40),
          new THREE.Vector2(0.096, 0.42),
          new THREE.Vector2(0.058, 0.44),
          new THREE.Vector2(0.088, 0.52),
          new THREE.Vector2(0.074, 0.59),
          new THREE.Vector2(0.026, 0.635),
          new THREE.Vector2(0.036, 0.66),
          new THREE.Vector2(0.024, 0.68),
          new THREE.Vector2(0, 0.685),
        ],
        24
      );
      const cleftGeo = new THREE.BoxGeometry(0.14, 0.018, 0.09);

      const queenGeo = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.165, 0),
          new THREE.Vector2(0.165, 0.05),
          new THREE.Vector2(0.14, 0.078),
          new THREE.Vector2(0.145, 0.115),
          new THREE.Vector2(0.105, 0.165),
          new THREE.Vector2(0.068, 0.38),
          new THREE.Vector2(0.058, 0.51),
          new THREE.Vector2(0.108, 0.535),
          new THREE.Vector2(0.072, 0.56),
          new THREE.Vector2(0.112, 0.66),
          new THREE.Vector2(0.088, 0.675),
          new THREE.Vector2(0.068, 0.70),
          new THREE.Vector2(0.028, 0.73),
          new THREE.Vector2(0.036, 0.755),
          new THREE.Vector2(0, 0.765),
        ],
        26
      );
      const pearlGeo = new THREE.SphereGeometry(0.02, 10, 10);

      const kingGeo = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.175, 0),
          new THREE.Vector2(0.175, 0.052),
          new THREE.Vector2(0.148, 0.082),
          new THREE.Vector2(0.152, 0.12),
          new THREE.Vector2(0.112, 0.175),
          new THREE.Vector2(0.074, 0.42),
          new THREE.Vector2(0.064, 0.55),
          new THREE.Vector2(0.116, 0.575),
          new THREE.Vector2(0.08, 0.60),
          new THREE.Vector2(0.116, 0.71),
          new THREE.Vector2(0.045, 0.72),
          new THREE.Vector2(0, 0.72),
        ],
        26
      );
      const crossVGeo = new THREE.BoxGeometry(0.034, 0.125, 0.028);
      const crossHGeo = new THREE.BoxGeometry(0.095, 0.032, 0.028);

      type PieceType = 'P' | 'R' | 'N' | 'B' | 'Q' | 'K';
      const buildChessPiece = (
        type: PieceType,
        isWhite: boolean
      ): THREE.Group => {
        const piece = new THREE.Group();
        const mat = isWhite ? ivoryMarbleMat : obsidianBasaltMat;

        if (type === 'P') {
          const mesh = new THREE.Mesh(pawnGeo, mat);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          piece.add(mesh);
        } else if (type === 'R') {
          const body = new THREE.Mesh(rookBodyGeo, mat);
          body.castShadow = true;
          body.receiveShadow = true;
          piece.add(body);
          for (let m = 0; m < 6; m++) {
            const ang = (m / 6) * Math.PI * 2;
            const merlon = new THREE.Mesh(merlonGeo, mat);
            merlon.position.set(Math.cos(ang) * 0.094, 0.525, Math.sin(ang) * 0.094);
            merlon.rotation.y = -ang;
            merlon.castShadow = true;
            piece.add(merlon);
          }
        } else if (type === 'N') {
          const base = new THREE.Mesh(knightBaseGeo, mat);
          base.castShadow = true;
          base.receiveShadow = true;
          piece.add(base);
          const head = new THREE.Mesh(knightHeadGeo, mat);
          head.castShadow = true;
          head.receiveShadow = true;
          piece.add(head);
        } else if (type === 'B') {
          const body = new THREE.Mesh(bishopGeo, mat);
          body.castShadow = true;
          body.receiveShadow = true;
          piece.add(body);
          const cleft = new THREE.Mesh(
            cleftGeo,
            isWhite ? obsidianBasaltMat : brassMat
          );
          cleft.position.set(0.042, 0.56, 0);
          cleft.rotation.z = 0.68;
          piece.add(cleft);
        } else if (type === 'Q') {
          const body = new THREE.Mesh(queenGeo, mat);
          body.castShadow = true;
          body.receiveShadow = true;
          piece.add(body);
          for (let p = 0; p < 8; p++) {
            const ang = (p / 8) * Math.PI * 2;
            const pearl = new THREE.Mesh(pearlGeo, mat);
            pearl.position.set(Math.cos(ang) * 0.104, 0.675, Math.sin(ang) * 0.104);
            piece.add(pearl);
          }
        } else {
          const body = new THREE.Mesh(kingGeo, mat);
          body.castShadow = true;
          body.receiveShadow = true;
          piece.add(body);
          const cv = new THREE.Mesh(crossVGeo, mat);
          cv.position.y = 0.778;
          cv.castShadow = true;
          piece.add(cv);
          const ch = new THREE.Mesh(crossHGeo, mat);
          ch.position.y = 0.79;
          ch.castShadow = true;
          piece.add(ch);
        }

        if (!isWhite) {
          piece.rotation.y = Math.PI;
        }
        return piece;
      };

      // Active mid-game arrangement on the 8x8 board (col 0..7, row 0..7)
      const boardPieces: Array<{
        type: PieceType;
        white: boolean;
        col: number;
        row: number;
      }> = [
        // White (South ranks)
        { type: 'R', white: true, col: 0, row: 0 },
        { type: 'R', white: true, col: 5, row: 0 },
        { type: 'K', white: true, col: 6, row: 0 },
        { type: 'P', white: true, col: 0, row: 1 },
        { type: 'P', white: true, col: 1, row: 1 },
        { type: 'Q', white: true, col: 3, row: 1 },
        { type: 'P', white: true, col: 5, row: 1 },
        { type: 'P', white: true, col: 6, row: 1 },
        { type: 'B', white: true, col: 1, row: 2 },
        { type: 'N', white: true, col: 2, row: 2 },
        { type: 'N', white: true, col: 5, row: 2 },
        { type: 'P', white: true, col: 7, row: 2 },
        { type: 'P', white: true, col: 3, row: 3 },
        { type: 'P', white: true, col: 4, row: 3 },
        { type: 'B', white: true, col: 6, row: 4 },
        // Black (North ranks)
        { type: 'R', white: false, col: 0, row: 7 },
        { type: 'R', white: false, col: 4, row: 7 },
        { type: 'K', white: false, col: 6, row: 7 },
        { type: 'B', white: false, col: 1, row: 6 },
        { type: 'Q', white: false, col: 2, row: 6 },
        { type: 'B', white: false, col: 4, row: 6 },
        { type: 'P', white: false, col: 5, row: 6 },
        { type: 'P', white: false, col: 6, row: 6 },
        { type: 'P', white: false, col: 0, row: 5 },
        { type: 'N', white: false, col: 2, row: 5 },
        { type: 'N', white: false, col: 5, row: 5 },
        { type: 'P', white: false, col: 7, row: 5 },
        { type: 'P', white: false, col: 1, row: 4 },
        { type: 'P', white: false, col: 3, row: 4 },
        { type: 'P', white: false, col: 4, row: 4 },
      ];

      boardPieces.forEach((p) => {
        const piece = buildChessPiece(p.type, p.white);
        piece.position.set(
          (p.col - 3.5) * sqSize,
          boardTopY,
          (3.5 - p.row) * sqSize
        );
        group.add(piece);
      });

      // Two captured pawns resting on the outer carved stone apron
      const capBlack = buildChessPiece('P', false);
      capBlack.position.set(2.27, 0.14, 1.25);
      group.add(capBlack);

      const capWhite = buildChessPiece('P', true);
      capWhite.position.set(-2.27, 0.14, -1.18);
      group.add(capWhite);

      break;
    }

    case 'xenomorph': {
      addContactShadow(group, assets.contactShadowTex, 0.56, 0.72, 0.008);

      deferLoad(() => {
        if (group.userData.disposed) return;
        loadXenomorphDroneTemplate(assets.maxAnisotropy)
          .then((template) => {
            if (group.userData.disposed) return;

            const clone = SkeletonUtils.clone(template) as THREE.Group;
            clone.updateMatrixWorld(true);
            clone.traverse((obj) => {
              if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
                const skinned = obj as THREE.SkinnedMesh;
                skinned.skeleton?.update();
                skinned.frustumCulled = false;
                skinned.castShadow = true;
                skinned.receiveShadow = true;
              } else if ((obj as THREE.Mesh).isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
              }
            });

            // Measure full upright standing height and ground soles flush at y = 0
            const box = new THREE.Box3().setFromObject(clone);
            const rawHeight = Math.max(0.01, box.max.y - box.min.y);
            const targetHeight = 2.15;
            const uniformScale = targetHeight / rawHeight;

            clone.scale.setScalar(uniformScale);
            clone.updateMatrixWorld(true);

            const scaledBox = new THREE.Box3().setFromObject(clone);
            const centerX = (scaledBox.min.x + scaledBox.max.x) * 0.5;
            // Shift slightly forward on the basalt plinth so the standing feet sit centered while the long tail sweeps rearward
            clone.position.set(-centerX, -scaledBox.min.y, 0.18);

            group.add(clone);
          })
          .catch((err) => {
            console.error('Failed to load Xenomorph GLB model:', err);
          });
      });

      break;
      break;
    }
  }

  return group;
}

export interface WallArtworkHandle {
  group: THREE.Group;
  canvasMesh: THREE.Mesh;
  canvasMaterial: THREE.MeshStandardMaterial;
  hitProxy: THREE.Mesh;
}

export function createWallArtworkGroup(
  exhibit: ExhibitItem,
  assets: SharedModelAssets,
  scheduleImage: (load: () => void) => void
): WallArtworkHandle {
  const group = new THREE.Group();
  const [w, h] = exhibit.artworkSize ?? [2.0, 1.5];

  const frameColors = {
    walnut: 0x322115,
    bronze: 0x7c6336,
    ebony: 0x121110,
    stone: 0x4b4742,
  };
  const style = exhibit.frameStyle ?? 'bronze';
  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColors[style],
    roughness: style === 'bronze' ? 0.28 : 0.52,
    metalness: style === 'bronze' ? 0.88 : 0.14,
  });

  const giltTrimMat = new THREE.MeshStandardMaterial({
    color: 0xa68342,
    roughness: 0.28,
    metalness: 0.88,
  });

  const matboardMat = new THREE.MeshStandardMaterial({
    color: 0x26221f,
    roughness: 0.9,
    metalness: 0.0,
  });

  const frameThickness = 0.095;
  const frameDepth = 0.09;

  // Outer carved frame bars
  const topBar = new THREE.Mesh(
    new THREE.BoxGeometry(w + frameThickness * 2, frameThickness, frameDepth),
    frameMat
  );
  topBar.position.set(0, h / 2 + frameThickness / 2, frameDepth / 2);
  topBar.castShadow = true;
  group.add(topBar);

  const botBar = new THREE.Mesh(
    new THREE.BoxGeometry(w + frameThickness * 2, frameThickness, frameDepth),
    frameMat
  );
  botBar.position.set(0, -h / 2 - frameThickness / 2, frameDepth / 2);
  botBar.castShadow = true;
  group.add(botBar);

  const leftBar = new THREE.Mesh(
    new THREE.BoxGeometry(frameThickness, h, frameDepth),
    frameMat
  );
  leftBar.position.set(-w / 2 - frameThickness / 2, 0, frameDepth / 2);
  leftBar.castShadow = true;
  group.add(leftBar);

  const rightBar = new THREE.Mesh(
    new THREE.BoxGeometry(frameThickness, h, frameDepth),
    frameMat
  );
  rightBar.position.set(w / 2 + frameThickness / 2, 0, frameDepth / 2);
  rightBar.castShadow = true;
  group.add(rightBar);

  // Inner gilt fillet trim around the artwork matboard
  const filletT = 0.018;
  const topFillet = new THREE.Mesh(
    new THREE.BoxGeometry(w + filletT * 2, filletT, 0.025),
    giltTrimMat
  );
  topFillet.position.set(0, h / 2, 0.026);
  group.add(topFillet);
  const botFillet = new THREE.Mesh(
    new THREE.BoxGeometry(w + filletT * 2, filletT, 0.025),
    giltTrimMat
  );
  botFillet.position.set(0, -h / 2, 0.026);
  group.add(botFillet);

  // Dark archival matboard
  const matboard = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.02),
    matboardMat
  );
  matboard.position.set(0, 0, 0.015);
  group.add(matboard);

  const artW = w * 0.88;
  const artH = h * 0.88;
  const placeholderTex = exhibit.customImageUrl
    ? null
    : createPlaceholderPaintingTexture(
        exhibit.placeholderMotif ?? 0,
        exhibit.title,
        exhibit.accessionNumber,
        artW / artH,
        assets.maxAnisotropy
      );

  const canvasMaterial = new THREE.MeshStandardMaterial({
    map: placeholderTex,
    color: exhibit.customImageUrl ? 0x26221f : 0xffffff,
    roughness: 0.65,
    metalness: 0.03,
  });

  if (exhibit.customImageUrl) {
    const targetUrl = exhibit.customImageUrl;
    canvasMaterial.userData.targetImageUrl = targetUrl;
    scheduleImage(() => {
      if (group.userData.disposed || canvasMaterial.userData.targetImageUrl !== targetUrl) return;
      loadCustomImageTexture(targetUrl, assets.maxAnisotropy, assets.gallery)
        .then((tex) => {
          if (group.userData.disposed || canvasMaterial.userData.targetImageUrl !== targetUrl) {
            tex.dispose();
            return;
          }
          const prev = canvasMaterial.map;
          canvasMaterial.map = tex;
          canvasMaterial.color.set(0xffffff);
          canvasMaterial.needsUpdate = true;
          canvasMaterial.userData.loadedImageUrl = targetUrl;
          if (prev && prev !== tex) prev.dispose();
        })
        .catch((error) => {
          console.error(`Failed to load artwork image for "${exhibit.id}":`, error);
        });
    });
  }

  const canvasMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(artW, artH),
    canvasMaterial
  );
  canvasMesh.position.set(0, 0, 0.032);
  canvasMesh.receiveShadow = true;
  group.add(canvasMesh);

  // Ornate brass picture light bar with glowing warm lamp strip
  const lightHardwareMat = new THREE.MeshStandardMaterial({
    color: 0x8d6e39,
    metalness: 0.9,
    roughness: 0.25,
  });
  const barLen = Math.min(1.25, w * 0.58);
  const barY = exhibit.easelDisplay
    ? h / 2 + frameThickness + 0.08
    : h / 2 + frameThickness + 0.16;
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, barLen, 12),
    lightHardwareMat
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, barY, 0.28);
  group.add(bar);

  const bulbStrip = new THREE.Mesh(
    new THREE.BoxGeometry(barLen * 0.86, 0.01, 0.014),
    new THREE.MeshBasicMaterial({ color: 0xffe4b5 })
  );
  bulbStrip.position.set(0, barY - 0.015, 0.275);
  group.add(bulbStrip);

  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.022, 0.26),
    lightHardwareMat
  );
  arm.position.set(0, barY, 0.14);
  group.add(arm);

  if (exhibit.easelDisplay) {
    const stemH = barY - (h / 2 + frameThickness * 0.5);
    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, stemH, 0.022),
      lightHardwareMat
    );
    stem.position.set(0, h / 2 + frameThickness * 0.5 + stemH * 0.5, 0.02);
    group.add(stem);

    // Finished solid backing panel behind frame
    const backBoard = new THREE.Mesh(
      new THREE.BoxGeometry(w + frameThickness * 1.6, h + frameThickness * 1.6, 0.024),
      frameMat
    );
    backBoard.position.set(0, 0, -0.008);
    backBoard.castShadow = true;
    backBoard.receiveShadow = true;
    group.add(backBoard);

    // Freestanding gallery easel & matte basalt floor plinth (down to local y = -position[1])
    const floorY = -exhibit.position[1];
    const basaltMat = new THREE.MeshStandardMaterial({
      color: 0x1b1a1c,
      roughness: 0.78,
      metalness: 0.08,
    });
    const baseW = w * 0.96;
    const baseH = 0.16;
    const baseD = 0.88;

    addContactShadow(group, assets.contactShadowTex, baseW * 0.56, 0.52, floorY + 0.006);

    const basePlinth = new THREE.Mesh(
      new THREE.BoxGeometry(baseW, baseH, baseD),
      basaltMat
    );
    basePlinth.position.set(0, floorY + baseH * 0.5, -0.14);
    basePlinth.castShadow = true;
    basePlinth.receiveShadow = true;
    group.add(basePlinth);

    const baseTrim = new THREE.Mesh(
      new THREE.BoxGeometry(baseW + 0.03, 0.024, baseD + 0.03),
      giltTrimMat
    );
    baseTrim.position.set(0, floorY + baseH + 0.008, -0.14);
    group.add(baseTrim);

    // Sculpted walnut picture ledge supporting the bottom of the frame
    const ledgeY = -h / 2 - frameThickness - 0.028;
    const ledge = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.16, 0.056, 0.16),
      frameMat
    );
    ledge.position.set(0, ledgeY, 0.025);
    ledge.castShadow = true;
    ledge.receiveShadow = true;
    group.add(ledge);

    // Twin front easel masts rising from basalt plinth up behind the canvas
    const plinthTopY = floorY + baseH + 0.016;
    const mastTopY = h * 0.34;
    const mastH = mastTopY - plinthTopY;
    [-1, 1].forEach((side) => {
      const mx = side * w * 0.32;
      const mast = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, mastH, 0.072),
        frameMat
      );
      mast.position.set(mx, plinthTopY + mastH * 0.5, -0.055);
      mast.castShadow = true;
      mast.receiveShadow = true;
      group.add(mast);

      // Brass L-bracket cradling the lower frame ledge
      const bracket = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.08, 0.055),
        giltTrimMat
      );
      bracket.position.set(mx, ledgeY + 0.045, 0.085);
      group.add(bracket);

      // Rear angled A-frame strut anchored to the back of the basalt plinth
      const strutTop = new THREE.Vector3(mx, 0.18, -0.07);
      const strutBot = new THREE.Vector3(mx, plinthTopY, -0.49);
      const sDir = new THREE.Vector3().subVectors(strutTop, strutBot);
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.056, sDir.length(), 0.056),
        frameMat
      );
      strut.position.copy(strutBot).addScaledVector(sDir, 0.5);
      strut.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        sDir.clone().normalize()
      );
      strut.castShadow = true;
      group.add(strut);
    });

    // Horizontal rear stabilizer beam
    const crossBeam = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, 0.065, 0.058),
      frameMat
    );
    crossBeam.position.set(0, 0.16, -0.07);
    crossBeam.castShadow = true;
    group.add(crossBeam);

    // Brass accession plaque mounted centered on the front face of the basalt plinth
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.11, 0.014),
      giltTrimMat
    );
    plaque.position.set(0, floorY + 0.085, 0.305);
    group.add(plaque);

    const proxyH = Math.max(h + 0.25, exhibit.position[1] + h / 2 + 0.2);
    const hitProxy = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.25, proxyH, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxy.position.set(0, floorY + proxyH * 0.5, -0.08);
    hitProxy.userData.exhibitId = exhibit.id;
    hitProxy.layers.enable(1);
    group.add(hitProxy);

    return { group, canvasMesh, canvasMaterial, hitProxy };
  }

  // Brass wall accession plaque
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.12, 0.012),
    giltTrimMat
  );
  plaque.position.set(w / 2 + frameThickness + 0.22, -h / 2 + 0.14, 0.008);
  group.add(plaque);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(0, 0, 0.06);
  hitProxy.userData.exhibitId = exhibit.id;
  hitProxy.layers.enable(1);
  group.add(hitProxy);

  return { group, canvasMesh, canvasMaterial, hitProxy };
}

export function createIndoorPlant(
  variant: 'fiddle' | 'palm' | 'sansevieria',
  assets: SharedModelAssets
): THREE.Group {
  const group = new THREE.Group();

  const potColors = {
    fiddle: 0x2b2725,
    palm: 0x3b3632,
    sansevieria: 0x1d1b1a,
  };

  const potMat = new THREE.MeshStandardMaterial({
    color: potColors[variant],
    roughness: 0.62,
    metalness: 0.12,
  });

  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x1c1510,
    roughness: 0.96,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x3a2d20,
    roughness: 0.85,
  });

  const potPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.22, 0),
    new THREE.Vector2(0.18, 0.12),
    new THREE.Vector2(0.32, 0.48),
    new THREE.Vector2(0.35, 0.56),
    new THREE.Vector2(0.3, 0.56),
    new THREE.Vector2(0.27, 0.46),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 28), potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.25, 0.06, 20),
    soilMat
  );
  soil.position.y = 0.46;
  group.add(soil);

  if (variant === 'fiddle') {
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x1e3c26,
      roughness: 0.42,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const burgundyLeafMat = new THREE.MeshStandardMaterial({
      color: 0x451c24,
      roughness: 0.44,
      side: THREE.DoubleSide,
    });

    const trunk1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.036, 1.35, 10),
      stemMat
    );
    trunk1.position.set(-0.04, 1.12, 0);
    trunk1.rotation.z = 0.07;
    group.add(trunk1);

    const trunk2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.028, 1.05, 10),
      stemMat
    );
    trunk2.position.set(0.07, 0.98, 0.04);
    trunk2.rotation.z = -0.11;
    group.add(trunk2);

    const leafGeo = new THREE.SphereGeometry(0.18, 12, 10);
    leafGeo.scale(1.15, 0.08, 1.65);

    for (let i = 0; i < 11; i++) {
      const ang = i * 1.9;
      const y = 1.05 + (i / 11) * 0.85;
      const leaf = new THREE.Mesh(
        leafGeo,
        i % 4 === 0 ? burgundyLeafMat : leafMat
      );
      leaf.position.set(Math.cos(ang) * 0.24, y, Math.sin(ang) * 0.24);
      leaf.rotation.set(0.32, -ang, (i % 2 === 0 ? 1 : -1) * 0.2);
      leaf.castShadow = true;
      group.add(leaf);
    }
  } else if (variant === 'palm') {
    const frondMat = new THREE.MeshStandardMaterial({
      color: 0x24422a,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2;
      const h = 1.35 + (i % 3) * 0.28;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.48, 0),
        new THREE.Vector3(Math.cos(ang) * 0.16, 0.48 + h * 0.6, Math.sin(ang) * 0.16),
        new THREE.Vector3(Math.cos(ang) * 0.48, 0.48 + h, Math.sin(ang) * 0.48),
      ]);
      const cane = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 12, 0.012, 6, false),
        stemMat
      );
      group.add(cane);

      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.15, 0.55, 5),
        frondMat
      );
      blade.scale.set(1.4, 1, 0.22);
      blade.position.set(
        Math.cos(ang) * 0.48,
        0.48 + h - 0.04,
        Math.sin(ang) * 0.48
      );
      blade.rotation.set(0.95, -ang, 0);
      blade.castShadow = true;
      group.add(blade);
    }
  } else {
    const swordMat = new THREE.MeshStandardMaterial({
      color: 0x274730,
      roughness: 0.46,
    });
    for (let i = 0; i < 10; i++) {
      const ang = i * 0.65;
      const r = 0.05 + (i % 3) * 0.06;
      const h = 0.65 + (i % 4) * 0.14;
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.055, h, 4),
        swordMat
      );
      blade.scale.set(1.1, 1, 0.22);
      blade.position.set(Math.cos(ang) * r, 0.48 + h / 2, Math.sin(ang) * r);
      blade.rotation.set((i % 2 === 0 ? 1 : -1) * 0.08, ang, 0.06);
      blade.castShadow = true;
      group.add(blade);
    }
  }

  addContactShadow(group, assets.contactShadowTex, 0.48, 0.48);
  return group;
}

interface TreeMaterialBundle {
  barkMat: THREE.MeshStandardMaterial;
  sprigMats: Record<TreeSprigTone, THREE.MeshStandardMaterial>;
}

const treeMaterialCache = new WeakMap<SharedModelAssets, TreeMaterialBundle>();

function getTreeMaterialBundle(assets: SharedModelAssets): TreeMaterialBundle {
  const existing = treeMaterialCache.get(assets);
  if (existing) return existing;

  const barkTex = createMottledTreeBarkTextures(assets.maxAnisotropy);
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.026,
    roughness: 0.9,
    metalness: 0.02,
  });

  const makeSprigMat = (tone: TreeSprigTone) =>
    new THREE.MeshStandardMaterial({
      map: createTreeLeafSprigTexture(tone, assets.maxAnisotropy),
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.68,
      metalness: 0.03,
    });

  const bundle: TreeMaterialBundle = {
    barkMat,
    sprigMats: {
      woodland: makeSprigMat('woodland'),
      willow: makeSprigMat('willow'),
      plum_oak: makeSprigMat('plum_oak'),
      evergreen: makeSprigMat('evergreen'),
    },
  };
  treeMaterialCache.set(assets, bundle);
  return bundle;
}

function createTreeRng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildTaperedBranchGeometry(
  curve: THREE.CatmullRomCurve3,
  rStart: number,
  rEnd: number,
  tubularSegments: number,
  radialSegments: number
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const curveLen = Math.max(0.5, curve.getLength());

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const radius = rStart + (rEnd - rStart) * Math.pow(u, 0.85);

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.x = pt.x + radius * normal.x;
      vertex.y = pt.y + radius * normal.y;
      vertex.z = pt.z + radius * normal.z;

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(j / radialSegments, u * (curveLen * 0.55));
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function mergeIndexedGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertexOffset = 0;

  for (const g of geos) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
      uvs.push(uv.getX(i), uv.getY(i));
    }
    const idx = g.getIndex();
    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        indices.push(idx.getX(i) + vertexOffset);
      }
    }
    vertexOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  merged.setIndex(indices);
  return merged;
}

interface LeafCardSpec {
  pos: [number, number, number];
  dir: [number, number, number];
  width: number;
  length: number;
  roll: number;
  foldAngle: number;
  crossed?: boolean;
}

function buildFoldedLeafClusterGeometry(
  cards: LeafCardSpec[],
  canopyCenter: THREE.Vector3
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const origin = new THREE.Vector3();
  const dirVec = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 1, 0);
  const sideAxis = new THREE.Vector3();
  const liftAxis = new THREE.Vector3();
  const vPt = new THREE.Vector3();
  const nVec = new THREE.Vector3();

  const appendFoldedBlade = (
    c: LeafCardSpec,
    extraRoll: number
  ) => {
    origin.set(c.pos[0], c.pos[1], c.pos[2]);
    dirVec.set(c.dir[0], c.dir[1], c.dir[2]).normalize();

    if (Math.abs(dirVec.dot(upRef)) > 0.94) {
      sideAxis.set(1, 0, 0).cross(dirVec).normalize();
    } else {
      sideAxis.copy(upRef).cross(dirVec).normalize();
    }
    liftAxis.copy(dirVec).cross(sideAxis).normalize();

    const totalRoll = c.roll + extraRoll;
    const cosR = Math.cos(totalRoll);
    const sinR = Math.sin(totalRoll);
    const right = sideAxis.clone().multiplyScalar(cosR).addScaledVector(liftAxis, sinR).normalize();
    const foldUp = liftAxis.clone().multiplyScalar(cosR).addScaledVector(sideAxis, -sinR).normalize();

    const halfW = c.width * 0.5;
    const foldLift = Math.sin(c.foldAngle) * halfW;
    const wingOut = Math.cos(c.foldAngle) * halfW;

    // 6 vertices forming a crisp V-folded botanical sprig quad (base-left, base-mid, base-right, tip-left, tip-mid, tip-right)
    const offsets: Array<{ f: number; r: number; u: number; uvx: number; uvy: number }> = [
      { f: 0, r: -wingOut, u: foldLift, uvx: 0.02, uvy: 0.02 },
      { f: 0, r: 0, u: 0, uvx: 0.5, uvy: 0.02 },
      { f: 0, r: wingOut, u: foldLift, uvx: 0.98, uvy: 0.02 },
      { f: c.length, r: -wingOut, u: foldLift, uvx: 0.02, uvy: 0.98 },
      { f: c.length, r: 0, u: 0, uvx: 0.5, uvy: 0.98 },
      { f: c.length, r: wingOut, u: foldLift, uvx: 0.98, uvy: 0.98 },
    ];

    const baseIdx = positions.length / 3;
    offsets.forEach((o) => {
      vPt
        .copy(origin)
        .addScaledVector(dirVec, o.f)
        .addScaledVector(right, o.r)
        .addScaledVector(foldUp, o.u);
      positions.push(vPt.x, vPt.y, vPt.z);

      // Soft outward + upward spherical botanical normal for cohesive canopy shading
      nVec.copy(vPt).sub(canopyCenter);
      nVec.y += 0.75;
      if (nVec.lengthSq() < 0.001) nVec.set(0, 1, 0);
      nVec.normalize();
      normals.push(nVec.x, nVec.y, nVec.z);
      uvs.push(o.uvx, o.uvy);
    });

    indices.push(
      baseIdx + 0, baseIdx + 1, baseIdx + 3,
      baseIdx + 1, baseIdx + 4, baseIdx + 3,
      baseIdx + 1, baseIdx + 2, baseIdx + 4,
      baseIdx + 2, baseIdx + 5, baseIdx + 4
    );
  };

  cards.forEach((c) => {
    appendFoldedBlade(c, 0);
    if (c.crossed) {
      appendFoldedBlade(c, Math.PI * 0.5);
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createPerimeterTreeTemplates(assets: SharedModelAssets) {
  const { barkMat, sprigMats } = getTreeMaterialBundle(assets);
  const rand = createTreeRng(7703);

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08, 1.35, 0.04),
    new THREE.Vector3(-0.06, 2.7, -0.05),
    new THREE.Vector3(0.05, 4.1, 0.02),
  ]);
  const branchSpecs: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, number]> = [
    [new THREE.Vector3(0.02, 2.1, 0), new THREE.Vector3(0.65, 3.0, 0.48), new THREE.Vector3(1.25, 3.85, 0.88), 0.09],
    [new THREE.Vector3(-0.04, 2.4, -0.03), new THREE.Vector3(-0.68, 3.3, 0.42), new THREE.Vector3(-1.3, 4.2, 0.72), 0.085],
    [new THREE.Vector3(-0.02, 2.65, -0.04), new THREE.Vector3(0.32, 3.55, -0.68), new THREE.Vector3(0.72, 4.45, -1.28), 0.08],
    [new THREE.Vector3(0.01, 2.95, 0), new THREE.Vector3(-0.45, 3.9, -0.55), new THREE.Vector3(-0.92, 4.75, -1.05), 0.075],
    [new THREE.Vector3(0.04, 3.6, 0.02), new THREE.Vector3(0.18, 4.55, 0.14), new THREE.Vector3(0.28, 5.35, 0.2), 0.07],
  ];

  const barkParts: THREE.BufferGeometry[] = [
    buildTaperedBranchGeometry(trunkCurve, 0.25, 0.08, 10, 7),
  ];
  const cards: LeafCardSpec[] = [];

  branchSpecs.forEach(([p0, p1, p2, r0]) => {
    const bCurve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    barkParts.push(buildTaperedBranchGeometry(bCurve, r0, 0.028, 6, 6));

    for (let c = 0; c < 10; c++) {
      const ang = (c / 10) * Math.PI * 2 + rand() * 0.5;
      const rad = 0.2 + rand() * 0.72;
      const anchor = bCurve.getPoint(0.55 + rand() * 0.45);
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      cards.push({
        pos: [anchor.x + dx * rad * 0.35, anchor.y + (rand() - 0.35) * 0.5, anchor.z + dz * rad * 0.35],
        dir: [dx * 0.78, 0.42 + rand() * 0.45, dz * 0.78],
        width: 1.05 + rand() * 0.35,
        length: 1.15 + rand() * 0.38,
        roll: (rand() - 0.5) * 0.9,
        foldAngle: 0.44 + rand() * 0.18,
        crossed: c % 3 === 0,
      });
    }
  });

  const trunkGeo = mergeIndexedGeometries(barkParts);
  const canopyGeo = buildFoldedLeafClusterGeometry(cards, new THREE.Vector3(0, 4.3, 0));

  return {
    trunkGeo,
    barkMat,
    canopyGeo,
    canopyMat: sprigMats.woodland,
  };
}

export function createOutdoorTree(
  species: 'willow' | 'cypress' | 'gothic_oak',
  assets: SharedModelAssets
): THREE.Group {
  const group = new THREE.Group();
  const { barkMat, sprigMats } = getTreeMaterialBundle(assets);

  if (species === 'willow') {
    // Graceful Weeping Willow with crooked tapered bark limbs and lacy drooping sprig cards
    const rand = createTreeRng(2107);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.14, 1.05, 0.06),
      new THREE.Vector3(-0.08, 2.05, -0.05),
      new THREE.Vector3(0.05, 2.85, 0.03),
    ]);
    const trunk = new THREE.Mesh(
      buildTaperedBranchGeometry(trunkCurve, 0.28, 0.11, 14, 9),
      barkMat
    );
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const branchEnds: Array<[number, number, number]> = [
      [1.35, 3.35, 0.72],
      [-1.28, 3.25, 0.62],
      [0.42, 3.55, -1.25],
      [-0.55, 3.45, -1.05],
      [0.12, 3.95, 0.18],
    ];

    const crownCards: LeafCardSpec[] = [];
    const drapeCards: LeafCardSpec[] = [];

    branchEnds.forEach((end, idx) => {
      const bCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.02, 2.1, 0),
        new THREE.Vector3(end[0] * 0.56, end[1] + 0.22, end[2] * 0.56),
        new THREE.Vector3(end[0], end[1], end[2]),
      ]);
      const limb = new THREE.Mesh(
        buildTaperedBranchGeometry(bCurve, 0.095, 0.032, 10, 7),
        barkMat
      );
      limb.castShadow = true;
      limb.receiveShadow = true;
      group.add(limb);

      // Airy upper canopy sprays along each limb
      for (let c = 0; c < 11; c++) {
        const ang = (c / 11) * Math.PI * 2 + idx * 0.7;
        const anchor = bCurve.getPoint(0.45 + (c % 4) * 0.17);
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);
        crownCards.push({
          pos: [anchor.x + dx * 0.16, anchor.y + 0.06, anchor.z + dz * 0.16],
          dir: [dx * 0.76, 0.36 + rand() * 0.42, dz * 0.76],
          width: 0.92 + rand() * 0.3,
          length: 1.02 + rand() * 0.32,
          roll: (rand() - 0.5) * 0.85,
          foldAngle: 0.44 + rand() * 0.18,
          crossed: c % 2 === 0,
        });
      }

      // Delicate cascading willow drapes built from crossed/folded vertical sprig cards
      for (let d = 0; d < 12; d++) {
        const ang = (d / 12) * Math.PI * 2 + idx * 0.45;
        const dist = 0.38 + (d % 3) * 0.24;
        const sx = end[0] + Math.cos(ang) * dist;
        const sz = end[2] + Math.sin(ang) * dist;
        const sy = end[1] + 0.08 - (d % 2) * 0.25;
        drapeCards.push({
          pos: [sx, sy, sz],
          dir: [Math.cos(ang) * 0.14, -1, Math.sin(ang) * 0.14],
          width: 0.58 + rand() * 0.22,
          length: 1.55 + rand() * 0.65,
          roll: ang,
          foldAngle: 0.48,
          crossed: d % 2 === 0,
        });
      }
    });

    const crownMesh = new THREE.Mesh(
      buildFoldedLeafClusterGeometry(crownCards, new THREE.Vector3(0, 3.65, 0)),
      sprigMats.willow
    );
    crownMesh.castShadow = true;
    crownMesh.receiveShadow = true;
    group.add(crownMesh);

    const drapeMesh = new THREE.Mesh(
      buildFoldedLeafClusterGeometry(drapeCards, new THREE.Vector3(0, 2.75, 0)),
      sprigMats.willow
    );
    drapeMesh.castShadow = true;
    drapeMesh.receiveShadow = true;
    group.add(drapeMesh);

    addContactShadow(group, assets.contactShadowTex, 2.2, 2.2);
  } else if (species === 'gothic_oak') {
    // Directly inspired by tree_low_poly_lowpoly.glb: slender crooked mottled-bark branches + lacy folded leaf-sprig crown
    const rand = createTreeRng(5129);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.1, 0.95, 0.06),
      new THREE.Vector3(0.08, 2.05, -0.05),
      new THREE.Vector3(-0.04, 3.15, 0.04),
    ]);
    const trunk = new THREE.Mesh(
      buildTaperedBranchGeometry(trunkCurve, 0.25, 0.085, 14, 9),
      barkMat
    );
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const primaryLimbs: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, number]> = [
      [new THREE.Vector3(0.02, 1.85, 0), new THREE.Vector3(0.68, 2.55, 0.42), new THREE.Vector3(1.32, 3.35, 0.78), 0.088],
      [new THREE.Vector3(-0.03, 2.05, 0.02), new THREE.Vector3(-0.74, 2.78, 0.36), new THREE.Vector3(-1.38, 3.55, 0.68), 0.085],
      [new THREE.Vector3(0.03, 2.25, -0.04), new THREE.Vector3(0.32, 3.05, -0.72), new THREE.Vector3(0.75, 3.85, -1.28), 0.082],
      [new THREE.Vector3(-0.04, 2.48, -0.02), new THREE.Vector3(-0.48, 3.35, -0.58), new THREE.Vector3(-0.98, 4.15, -1.05), 0.078],
      [new THREE.Vector3(0.0, 2.72, 0.03), new THREE.Vector3(0.45, 3.72, -0.14), new THREE.Vector3(0.86, 4.55, -0.25), 0.072],
      [new THREE.Vector3(-0.03, 2.95, 0.04), new THREE.Vector3(-0.22, 3.95, 0.35), new THREE.Vector3(-0.36, 4.95, 0.58), 0.068],
    ];

    const outerCards: LeafCardSpec[] = [];
    const innerCards: LeafCardSpec[] = [];

    primaryLimbs.forEach(([p0, p1, p2, r0], idx) => {
      const bCurve = new THREE.CatmullRomCurve3([p0, p1, p2]);
      const limb = new THREE.Mesh(
        buildTaperedBranchGeometry(bCurve, r0, 0.026, 9, 7),
        barkMat
      );
      limb.castShadow = true;
      limb.receiveShadow = true;
      group.add(limb);

      // Forked secondary twig off each primary limb
      const forkStart = bCurve.getPoint(0.54);
      const sideSign = idx % 2 === 0 ? 1 : -1;
      const forkMid = new THREE.Vector3(
        forkStart.x + sideSign * 0.25,
        forkStart.y + 0.42,
        forkStart.z - sideSign * 0.22
      );
      const forkEnd = new THREE.Vector3(
        forkStart.x + sideSign * 0.58,
        forkStart.y + 0.78,
        forkStart.z - sideSign * 0.44
      );
      const twigCurve = new THREE.CatmullRomCurve3([forkStart, forkMid, forkEnd]);
      const twig = new THREE.Mesh(
        buildTaperedBranchGeometry(twigCurve, r0 * 0.52, 0.016, 6, 5),
        barkMat
      );
      twig.castShadow = true;
      group.add(twig);

      // Airy outer woodland sprig cards clustered around limb and fork tips
      for (let c = 0; c < 11; c++) {
        const useFork = c >= 7;
        const srcCurve = useFork ? twigCurve : bCurve;
        const anchor = srcCurve.getPoint(0.55 + rand() * 0.45);
        const ang = (c / 11) * Math.PI * 2 + rand() * 0.55;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);
        outerCards.push({
          pos: [anchor.x + dx * 0.14, anchor.y + (rand() - 0.35) * 0.24, anchor.z + dz * 0.14],
          dir: [dx * 0.82, 0.36 + rand() * 0.52, dz * 0.82],
          width: 0.88 + rand() * 0.32,
          length: 1.02 + rand() * 0.34,
          roll: (rand() - 0.5) * 0.9,
          foldAngle: 0.42 + rand() * 0.2,
          crossed: c % 3 === 0,
        });
      }

      // Deeper interior plum-olive sprigs for rich tonal contrast
      for (let c = 0; c < 9; c++) {
        const anchor = bCurve.getPoint(0.4 + rand() * 0.5);
        const ang = (c / 9) * Math.PI * 2 + idx * 0.8 + rand() * 0.4;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);
        innerCards.push({
          pos: [anchor.x + dx * 0.08, anchor.y + (rand() - 0.45) * 0.22, anchor.z + dz * 0.08],
          dir: [dx * 0.72, 0.28 + rand() * 0.48, dz * 0.72],
          width: 0.82 + rand() * 0.28,
          length: 0.95 + rand() * 0.28,
          roll: (rand() - 0.5) * 1.1,
          foldAngle: 0.48 + rand() * 0.16,
          crossed: c % 2 === 0,
        });
      }
    });

    const canopyCenter = new THREE.Vector3(0, 3.9, 0);
    const outerMesh = new THREE.Mesh(
      buildFoldedLeafClusterGeometry(outerCards, canopyCenter),
      sprigMats.woodland
    );
    outerMesh.castShadow = true;
    outerMesh.receiveShadow = true;
    group.add(outerMesh);

    const innerMesh = new THREE.Mesh(
      buildFoldedLeafClusterGeometry(innerCards, canopyCenter),
      sprigMats.plum_oak
    );
    innerMesh.castShadow = true;
    innerMesh.receiveShadow = true;
    group.add(innerMesh);

    addContactShadow(group, assets.contactShadowTex, 1.95, 1.95);
  } else {
    // Tall slender columnar tree with tapered mottled trunk and airy upward evergreen sprig layers
    const rand = createTreeRng(6311);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.04, 1.6, 0.02),
      new THREE.Vector3(-0.04, 3.4, -0.02),
      new THREE.Vector3(0.02, 5.45, 0),
    ]);
    const trunk = new THREE.Mesh(
      buildTaperedBranchGeometry(trunkCurve, 0.21, 0.04, 14, 8),
      barkMat
    );
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const cards: LeafCardSpec[] = [];
    const tierCount = 14;
    for (let t = 0; t < tierCount; t++) {
      const frac = t / (tierCount - 1);
      const y = 1.45 + frac * 4.25;
      const tierRadius = 0.78 * Math.pow(1 - frac * 0.78, 0.85);
      const cardsInTier = Math.max(4, Math.round(9 - frac * 4.5));

      if (t % 2 === 0 && frac < 0.82) {
        const bAng = t * 2.1;
        const bCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, y - 0.15, 0),
          new THREE.Vector3(Math.cos(bAng) * tierRadius * 0.45, y + 0.15, Math.sin(bAng) * tierRadius * 0.45),
          new THREE.Vector3(Math.cos(bAng) * tierRadius * 0.78, y + 0.45, Math.sin(bAng) * tierRadius * 0.78),
        ]);
        const bMesh = new THREE.Mesh(
          buildTaperedBranchGeometry(bCurve, 0.045 * (1 - frac * 0.5), 0.014, 5, 5),
          barkMat
        );
        bMesh.castShadow = true;
        group.add(bMesh);
      }

      for (let c = 0; c < cardsInTier; c++) {
        const ang = (c / cardsInTier) * Math.PI * 2 + t * 0.75 + rand() * 0.3;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);
        cards.push({
          pos: [dx * (tierRadius * 0.22), y + (rand() - 0.5) * 0.16, dz * (tierRadius * 0.22)],
          dir: [dx * 0.54, 0.78 + rand() * 0.35, dz * 0.54],
          width: (0.76 - frac * 0.26) + rand() * 0.14,
          length: (0.94 - frac * 0.28) + rand() * 0.18,
          roll: (rand() - 0.5) * 0.7,
          foldAngle: 0.46 + rand() * 0.16,
          crossed: c % 2 === 0,
        });
      }
    }

    const crownMesh = new THREE.Mesh(
      buildFoldedLeafClusterGeometry(cards, new THREE.Vector3(0, 3.6, 0)),
      sprigMats.evergreen
    );
    crownMesh.castShadow = true;
    crownMesh.receiveShadow = true;
    group.add(crownMesh);

    addContactShadow(group, assets.contactShadowTex, 1.05, 1.05);
  }

  return group;
}

export function createGothicRoseBush(
  roseTone: 'crimson' | 'blush_ivory',
  withObelisk: boolean,
  assets: SharedModelAssets
): THREE.Group {
  const group = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1f1d1c,
    metalness: 0.85,
    roughness: 0.38,
  });
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x2c3b28,
    roughness: 0.8,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x223b26,
    roughness: 0.52,
  });
  const petalMat = new THREE.MeshStandardMaterial({
    color: roseTone === 'crimson' ? 0x7c1824 : 0xd6c7be,
    roughness: 0.48,
    metalness: 0.02,
  });
  const centerMat = new THREE.MeshStandardMaterial({
    color: roseTone === 'crimson' ? 0x470a12 : 0xa37868,
    roughness: 0.55,
  });

  if (withObelisk) {
    // 4-legged wrought-iron gothic garden obelisk
    const obH = 1.65;
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.016, obH, 6),
        ironMat
      );
      leg.position.set(Math.cos(ang) * 0.16, obH / 2, Math.sin(ang) * 0.16);
      leg.rotation.z = Math.cos(ang) * 0.15;
      leg.rotation.x = -Math.sin(ang) * 0.15;
      group.add(leg);
    }
    const spire = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 12, 12),
      ironMat
    );
    spire.position.y = obH + 0.03;
    group.add(spire);
  }

  // Organic climbing rose stems & arched serrated leaf sprays (replacing blocky foliage spheres)
  const leafBladeGeo = buildCurvedLeafBladeGeometry(0.32, 0.13, 0.14, 0.015);
  const sprayCount = withObelisk ? 16 : 12;
  for (let s = 0; s < sprayCount; s++) {
    const ang = (s / sprayCount) * Math.PI * 2 + s * 0.25;
    const h = withObelisk ? 0.1 + (s / sprayCount) * 1.12 : 0.08 + (s % 4) * 0.11;
    const radial = withObelisk && h > 0.5 ? 0.12 : 0.08 + (s % 3) * 0.05;
    const leaf = new THREE.Mesh(leafBladeGeo, leafMat);
    leaf.position.set(Math.cos(ang) * radial, h, Math.sin(ang) * radial);
    leaf.rotation.set(0.18 + (s % 3) * 0.12, -ang + Math.PI / 2, 0);
    leaf.scale.setScalar(0.85 + (s % 3) * 0.18);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    group.add(leaf);
  }

  // Sculpted climbing canes
  const caneCount = withObelisk ? 4 : 3;
  for (let c = 0; c < caneCount; c++) {
    const ang = (c / caneCount) * Math.PI * 2 + 0.35;
    const h = withObelisk ? 1.38 : 0.58;
    const caneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.05, 0.02, Math.sin(ang) * 0.05),
      new THREE.Vector3(Math.cos(ang) * 0.18, h * 0.45, Math.sin(ang) * 0.18),
      new THREE.Vector3(Math.cos(ang + 0.4) * 0.12, h, Math.sin(ang + 0.4) * 0.12),
    ]);
    const cane = new THREE.Mesh(
      buildTaperedBranchGeometry(caneCurve, 0.014, 0.006, 8, 5),
      stemMat
    );
    cane.castShadow = true;
    group.add(cane);
  }

  // Sculpted multi-layered rose blooms
  const bloomCoords = withObelisk
    ? [
        [0.18, 0.45, 0.22],
        [-0.24, 0.38, 0.15],
        [0.14, 0.78, -0.14],
        [-0.12, 1.05, 0.1],
        [0.08, 1.28, 0.04],
        [0.0, 0.52, 0.3],
      ]
    : [
        [0.16, 0.36, 0.22],
        [-0.2, 0.34, 0.18],
        [0.22, 0.3, -0.16],
        [-0.12, 0.42, -0.22],
        [0.02, 0.48, 0.04],
      ];

  const outerPetalCup = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.012, 0),
      new THREE.Vector2(0.045, 0.015),
      new THREE.Vector2(0.062, 0.045),
      new THREE.Vector2(0.054, 0.072),
    ],
    10
  );

  bloomCoords.forEach(([bx, by, bz], idx) => {
    const bloom = new THREE.Group();
    bloom.position.set(bx, by, bz);

    const outerCup = new THREE.Mesh(outerPetalCup, petalMat);
    outerCup.rotation.x = 0.25 * (idx % 2 === 0 ? 1 : -1);
    bloom.add(outerCup);

    const innerBud = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 10, 10),
      centerMat
    );
    innerBud.position.y = 0.038;
    bloom.add(innerBud);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.009, 0.14, 6),
      stemMat
    );
    stem.position.y = -0.07;
    stem.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.2;
    bloom.add(stem);

    group.add(bloom);
  });

  addContactShadow(group, assets.contactShadowTex, 0.52, 0.52);
  return group;
}

export function createGothicUrnPlanter(
  variant: 'crimson_lily' | 'silver_fern' | 'ivy_urn',
  assets: SharedModelAssets
): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x45423e,
    roughness: 0.86,
    metalness: 0.05,
  });

  // Fluted gothic pedestal urn via LatheGeometry
  const urnPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.11, 0.18),
    new THREE.Vector2(0.1, 0.3),
    new THREE.Vector2(0.32, 0.48),
    new THREE.Vector2(0.35, 0.62),
    new THREE.Vector2(0.39, 0.67),
    new THREE.Vector2(0.32, 0.68),
    new THREE.Vector2(0.28, 0.58),
  ];
  const urn = new THREE.Mesh(new THREE.LatheGeometry(urnPts, 24), stoneMat);
  urn.castShadow = true;
  urn.receiveShadow = true;
  group.add(urn);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.26, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.96 })
  );
  soil.position.y = 0.6;
  group.add(soil);

  if (variant === 'silver_fern') {
    const fernMat = new THREE.MeshStandardMaterial({
      color: 0x3b5848,
      roughness: 0.58,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const tilt = 0.55 + (i % 3) * 0.22;
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.62, 5),
        fernMat
      );
      frond.scale.set(1.3, 1, 0.16);
      frond.position.set(
        Math.cos(ang) * 0.22,
        0.68 + (1 - tilt) * 0.18,
        Math.sin(ang) * 0.22
      );
      frond.rotation.set(tilt, -ang, 0);
      frond.castShadow = true;
      group.add(frond);
    }
  } else if (variant === 'crimson_lily') {
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x1e3824,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const bloomMat = new THREE.MeshStandardMaterial({
      color: 0x8c1d2e,
      roughness: 0.42,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const h = 0.55 + (i % 3) * 0.14;
      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.015, h, 8),
        leafMat
      );
      stalk.position.set(Math.cos(ang) * 0.12, 0.6 + h / 2, Math.sin(ang) * 0.12);
      stalk.rotation.z = -Math.cos(ang) * 0.16;
      stalk.rotation.x = Math.sin(ang) * 0.16;
      group.add(stalk);

      const trumpet = new THREE.Mesh(
        new THREE.ConeGeometry(0.075, 0.18, 12, 1, true),
        bloomMat
      );
      trumpet.position.set(
        Math.cos(ang) * 0.2,
        0.6 + h + 0.02,
        Math.sin(ang) * 0.2
      );
      trumpet.rotation.z = -Math.cos(ang) * 0.55;
      trumpet.rotation.x = Math.sin(ang) * 0.55 + Math.PI;
      group.add(trumpet);
    }
  } else {
    // Trailing gothic ivy rosette & vines spilling over the urn lip
    const ivyMat = new THREE.MeshStandardMaterial({
      color: 0x26422c,
      roughness: 0.52,
      side: THREE.DoubleSide,
    });
    const ivyCrownGeo = buildCurvedLeafBladeGeometry(0.32, 0.14, 0.16, 0.015);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const leaf = new THREE.Mesh(ivyCrownGeo, ivyMat);
      leaf.position.set(Math.cos(ang) * 0.06, 0.61, Math.sin(ang) * 0.06);
      leaf.rotation.set(0.18 + (i % 2) * 0.14, -ang + Math.PI / 2, 0);
      leaf.castShadow = true;
      group.add(leaf);
    }

    for (let v = 0; v < 6; v++) {
      const ang = (v / 6) * Math.PI * 2;
      const vineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * 0.18, 0.68, Math.sin(ang) * 0.18),
        new THREE.Vector3(Math.cos(ang) * 0.39, 0.62, Math.sin(ang) * 0.39),
        new THREE.Vector3(Math.cos(ang) * 0.42, 0.32, Math.sin(ang) * 0.42),
        new THREE.Vector3(Math.cos(ang) * 0.36, 0.14, Math.sin(ang) * 0.36),
      ]);
      const vine = new THREE.Mesh(
        new THREE.TubeGeometry(vineCurve, 12, 0.014, 6, false),
        ivyMat
      );
      group.add(vine);
    }
  }

  addContactShadow(group, assets.contactShadowTex, 0.46, 0.46);
  return group;
}

export function createGothicLanternPost(assets: SharedModelAssets): THREE.Group {
  const group = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e1c1b,
    metalness: 0.86,
    roughness: 0.35,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x45413c,
    roughness: 0.85,
  });

  // Stone base pedestal
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.45, 0.38),
    stoneMat
  );
  base.position.y = 0.225;
  base.castShadow = true;
  group.add(base);

  // Tapered iron post
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.058, 1.35, 8),
    ironMat
  );
  post.position.y = 1.12;
  post.castShadow = true;
  group.add(post);

  // Hexagonal lantern cage + warm glowing amber glass core
  const amberCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.085, 0.28, 6),
    new THREE.MeshBasicMaterial({ color: 0xffc978 })
  );
  amberCore.position.y = 1.92;
  group.add(amberCore);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(0.19, 0.22, 6),
    ironMat
  );
  roof.position.y = 2.16;
  roof.castShadow = true;
  group.add(roof);

  addContactShadow(group, assets.contactShadowTex, 0.36, 0.36);
  return group;
}

export function createGalleryBench(assets: SharedModelAssets): THREE.Group {
  const group = new THREE.Group();
  const oakMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1e,
    roughness: 0.56,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1a1817,
    metalness: 0.85,
    roughness: 0.32,
  });

  [-0.78, 0.78].forEach((lx) => {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.42, 0.52),
      steelMat
    );
    leg.position.set(lx, 0.21, 0);
    leg.castShadow = true;
    group.add(leg);
  });

  for (let i = 0; i < 5; i++) {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.045, 0.085),
      oakMat
    );
    slat.position.set(0, 0.44, -0.21 + i * 0.105);
    slat.castShadow = true;
    slat.receiveShadow = true;
    group.add(slat);
  }

  addContactShadow(group, assets.contactShadowTex, 1.15, 0.42);
  return group;
}

export interface MediaScreenHandle {
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  headphoneHitProxy: THREE.Mesh;
  headphoneGroup: THREE.Group;
  setHeadphoneActive: (active: boolean) => void;
  surfaceMesh: THREE.Mesh;
  surfaceMat: THREE.MeshStandardMaterial;
  standbyTexture: THREE.Texture;
  maxW: number;
  maxH: number;
}

export function createMediaScreenGroup(
  exhibit: ExhibitItem,
  assets: SharedModelAssets
): MediaScreenHandle {
  const group = new THREE.Group();
  const [w, h] = exhibit.artworkSize ?? [1.35, 2.4];
  const floorY = -exhibit.position[1];

  const matteBlackVelvetMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.95,
    metalness: 0.02,
  });
  const satinBlackTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1b1b1e,
    roughness: 0.38,
    metalness: 0.72,
  });
  const blackTimberMat = new THREE.MeshStandardMaterial({
    color: 0x0e0e10,
    roughness: 0.7,
    metalness: 0.04,
  });
  const wroughtIronMat = new THREE.MeshStandardMaterial({
    color: 0x121214,
    roughness: 0.42,
    metalness: 0.82,
  });

  // Slim matte-black gallery surround sized tightly around the 9:16 frame
  const bezelT = 0.055;
  const oakBorderT = 0.07;
  const oakSurround = new THREE.Mesh(
    new THREE.BoxGeometry(
      w + (bezelT + oakBorderT) * 2,
      h + (bezelT + oakBorderT) * 2,
      0.036
    ),
    blackTimberMat
  );
  oakSurround.position.set(0, 0, 0.01);
  oakSurround.receiveShadow = true;
  group.add(oakSurround);

  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(w + bezelT * 2 + 0.03, h + bezelT * 2 + 0.03, 0.042),
    matteBlackVelvetMat
  );
  backing.position.set(0, 0, 0.02);
  backing.receiveShadow = true;
  group.add(backing);

  // Inner satin-black bevel frame bars
  const topBezel = new THREE.Mesh(
    new THREE.BoxGeometry(w + bezelT * 2, bezelT, 0.075),
    satinBlackTrimMat
  );
  topBezel.position.set(0, h / 2 + bezelT / 2, 0.042);
  group.add(topBezel);

  const botBezel = new THREE.Mesh(
    new THREE.BoxGeometry(w + bezelT * 2, bezelT, 0.075),
    satinBlackTrimMat
  );
  botBezel.position.set(0, -h / 2 - bezelT / 2, 0.042);
  group.add(botBezel);

  const leftBezel = new THREE.Mesh(
    new THREE.BoxGeometry(bezelT, h, 0.075),
    satinBlackTrimMat
  );
  leftBezel.position.set(-w / 2 - bezelT / 2, 0, 0.042);
  group.add(leftBezel);

  const rightBezel = new THREE.Mesh(
    new THREE.BoxGeometry(bezelT, h, 0.075),
    satinBlackTrimMat
  );
  rightBezel.position.set(w / 2 + bezelT / 2, 0, 0.042);
  group.add(rightBezel);

  // Ornamental black metal corner bosses
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([sx, sy]) => {
    const boss = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.042, 0.03, 8),
      satinBlackTrimMat
    );
    boss.rotation.x = Math.PI / 2;
    boss.position.set(
      sx * (w / 2 + bezelT + oakBorderT * 0.55),
      sy * (h / 2 + bezelT + oakBorderT * 0.55),
      0.034
    );
    group.add(boss);
  });

  // Active projection plane matching [w, h] 9:16 portrait screen
  const standbyTexture = createMediaScreenStandbyTexture(assets.maxAnisotropy);
  const surfaceMat = new THREE.MeshStandardMaterial({
    map: standbyTexture,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: standbyTexture,
    emissiveIntensity: 0.85,
    roughness: 0.42,
    metalness: 0.04,
  });

  const surfaceMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), surfaceMat);
  surfaceMesh.scale.set(w, h, 1);
  surfaceMesh.position.set(0, 0, 0.046);
  group.add(surfaceMesh);

  // Compact low matte-black plinth beneath the portrait screen
  const credW = Math.max(1.24, w * 0.94);
  const credH = 0.34;
  const credD = 0.32;
  const credBase = new THREE.Mesh(
    new THREE.BoxGeometry(credW + 0.06, 0.06, credD + 0.05),
    wroughtIronMat
  );
  credBase.position.set(0, floorY + 0.03, 0.18);
  credBase.castShadow = true;
  credBase.receiveShadow = true;
  group.add(credBase);

  const credBody = new THREE.Mesh(
    new THREE.BoxGeometry(credW, credH - 0.08, credD),
    blackTimberMat
  );
  credBody.position.set(0, floorY + 0.06 + (credH - 0.08) * 0.5, 0.18);
  credBody.castShadow = true;
  credBody.receiveShadow = true;
  group.add(credBody);

  const credTop = new THREE.Mesh(
    new THREE.BoxGeometry(credW + 0.06, 0.032, credD + 0.04),
    satinBlackTrimMat
  );
  credTop.position.set(0, floorY + credH - 0.01, 0.18);
  group.add(credTop);

  // ================= WIRED HEADPHONES ON BLACK WALL HOOK =================
  const hx = w * 0.5 + 0.36;
  const hy = -0.34;
  const headphoneGroup = new THREE.Group();
  headphoneGroup.position.set(hx, hy, 0);
  group.add(headphoneGroup);

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x0e0e10,
    roughness: 0.72,
    metalness: 0.05,
  });
  const earPadMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.92,
    metalness: 0.04,
  });
  const cupShellMat = new THREE.MeshStandardMaterial({
    color: 0x1c1c20,
    roughness: 0.36,
    metalness: 0.62,
  });
  const cordMat = new THREE.MeshStandardMaterial({
    color: 0x0e0e10,
    roughness: 0.78,
    metalness: 0.12,
  });
  const jackLedMat = new THREE.MeshStandardMaterial({
    color: 0x26262a,
    emissive: new THREE.Color(0x28282d),
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.2,
  });
  const activeHaloMat = new THREE.MeshBasicMaterial({
    color: 0x8ef0b8,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  // Black wall backplate + top peg hook
  const backplate = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.28, 0.022),
    blackTimberMat
  );
  backplate.position.set(0, -0.02, 0.011);
  headphoneGroup.add(backplate);

  const brassPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.24, 0.014),
    satinBlackTrimMat
  );
  brassPlate.position.set(0, -0.02, 0.024);
  headphoneGroup.add(brassPlate);

  const hookArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.016, 0.11, 10),
    wroughtIronMat
  );
  hookArm.rotation.x = Math.PI / 2;
  hookArm.position.set(0, 0.055, 0.075);
  headphoneGroup.add(hookArm);

  const hookKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 12, 10),
    satinBlackTrimMat
  );
  hookKnob.position.set(0, 0.068, 0.128);
  headphoneGroup.add(hookKnob);

  // Audio wall jack plate + status jewel + 3.5mm plug just below hook
  const jackBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.095, 0.026),
    wroughtIronMat
  );
  jackBox.position.set(0.04, -0.22, 0.016);
  headphoneGroup.add(jackBox);

  const jackLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 10, 10),
    jackLedMat
  );
  jackLed.position.set(0.062, -0.19, 0.03);
  headphoneGroup.add(jackLed);

  const plugCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.036, 12),
    satinBlackTrimMat
  );
  plugCollar.rotation.x = Math.PI / 2;
  plugCollar.position.set(0.025, -0.225, 0.044);
  headphoneGroup.add(plugCollar);

  // Hanging braided audio cable curving from the 3.5mm plug into the headset
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.025, -0.225, 0.06),
    new THREE.Vector3(0.055, -0.37, 0.085),
    new THREE.Vector3(0.0, -0.45, 0.092),
    new THREE.Vector3(-0.07, -0.34, 0.088),
    new THREE.Vector3(-0.082, -0.17, 0.086),
  ]);
  const cordMesh = new THREE.Mesh(
    new THREE.TubeGeometry(cordCurve, 22, 0.0075, 8, false),
    cordMat
  );
  headphoneGroup.add(cordMesh);

  // Headset hanging cleanly on the wall hook
  const headsetHolder = new THREE.Group();
  headsetHolder.position.set(0, 0.052, 0.092);
  headphoneGroup.add(headsetHolder);

  // Arched stitched leather headband draped over hook
  const headband = new THREE.Mesh(
    new THREE.TorusGeometry(0.092, 0.016, 10, 24, Math.PI * 1.12),
    leatherMat
  );
  headband.rotation.z = -Math.PI * 0.06;
  headband.position.set(0, -0.095, 0);
  headsetHolder.add(headband);

  // Metallic adjustment yokes & circumaural earcups
  [-1, 1].forEach((side) => {
    const yoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.065, 0.016),
      satinBlackTrimMat
    );
    yoke.position.set(side * 0.092, -0.135, 0);
    headsetHolder.add(yoke);

    const cupShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.044, 0.028, 18),
      cupShellMat
    );
    cupShell.rotation.z = Math.PI / 2;
    cupShell.position.set(side * 0.084, -0.185, 0);
    cupShell.castShadow = true;
    headsetHolder.add(cupShell);

    const cupTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.005, 8, 18),
      satinBlackTrimMat
    );
    cupTrim.rotation.y = Math.PI / 2;
    cupTrim.position.set(side * 0.099, -0.185, 0);
    headsetHolder.add(cupTrim);

    const earPad = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.014, 10, 18),
      earPadMat
    );
    earPad.rotation.y = Math.PI / 2;
    earPad.position.set(side * 0.066, -0.185, 0);
    headsetHolder.add(earPad);
  });

  // Subtle wall-mounted active listening ring behind hook backplate
  const activeHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.145, 0.165, 32),
    activeHaloMat
  );
  activeHalo.position.set(0, -0.07, 0.028);
  headphoneGroup.add(activeHalo);

  const headphoneHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.56, 0.26),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  headphoneHitProxy.position.set(0, -0.11, 0.08);
  headphoneHitProxy.userData.headphoneExhibitId = exhibit.id;
  headphoneHitProxy.layers.enable(1);
  headphoneGroup.add(headphoneHitProxy);

  function setHeadphoneActive(active: boolean) {
    if (active) {
      jackLedMat.color.setHex(0x8ef0b8);
      jackLedMat.emissive.setHex(0x34d399);
      jackLedMat.emissiveIntensity = 1.9;
      activeHaloMat.opacity = 0.65;
      headsetHolder.position.set(0, 0.065, 0.115);
      headsetHolder.rotation.x = -0.14;
    } else {
      jackLedMat.color.setHex(0x26262a);
      jackLedMat.emissive.setHex(0x28282d);
      jackLedMat.emissiveIntensity = 0.35;
      activeHaloMat.opacity = 0.0;
      headsetHolder.position.set(0, 0.052, 0.092);
      headsetHolder.rotation.x = 0;
    }
  }

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.35, h + 0.35, 0.32),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(0, 0, 0.14);
  hitProxy.userData.exhibitId = exhibit.id;
  hitProxy.layers.enable(1);
  group.add(hitProxy);

  return {
    group,
    hitProxy,
    headphoneHitProxy,
    headphoneGroup,
    setHeadphoneActive,
    surfaceMesh,
    surfaceMat,
    standbyTexture,
    maxW: w,
    maxH: h,
  };
}

export function createVelvetLoungeBench(
  assets: SharedModelAssets,
  tone: 'oxblood' | 'black' = 'oxblood'
): THREE.Group {
  const group = new THREE.Group();
  const isBlack = tone === 'black';
  const velvetMat = new THREE.MeshStandardMaterial({
    color: isBlack ? 0x09090b : 0x3b1219,
    roughness: 0.92,
    metalness: 0.02,
  });
  const darkOakMat = new THREE.MeshStandardMaterial({
    color: isBlack ? 0x0e0e10 : 0x1e1510,
    roughness: 0.68,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: isBlack ? 0x111113 : 0x181615,
    roughness: 0.38,
    metalness: 0.84,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: isBlack ? 0x1c1c20 : 0x5c492c,
    roughness: 0.34,
    metalness: 0.78,
  });

  // Compact gallery museum bench (1.64m wide) with wrought-iron legs & ferrules
  [
    [-0.68, -0.24],
    [0.68, -0.24],
    [-0.68, 0.24],
    [0.68, 0.24],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.02, 0.25, 10),
      ironMat
    );
    leg.position.set(lx, 0.125, lz);
    leg.castShadow = true;
    group.add(leg);

    const ferrule = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.036, 10),
      bronzeMat
    );
    ferrule.position.set(lx, 0.22, lz);
    group.add(ferrule);
  });

  const basePlinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.64, 0.065, 0.68),
    darkOakMat
  );
  basePlinth.position.y = 0.285;
  basePlinth.castShadow = true;
  basePlinth.receiveShadow = true;
  group.add(basePlinth);

  const cushion = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 0.145, 0.62),
    velvetMat
  );
  cushion.position.set(0, 0.39, 0);
  cushion.castShadow = true;
  cushion.receiveShadow = true;
  group.add(cushion);

  addContactShadow(group, assets.contactShadowTex, 0.95, 0.48);
  return group;
}

export function createCeilingProjector(): THREE.Group {
  const group = new THREE.Group();
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x17181c,
    roughness: 0.42,
    metalness: 0.65,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0x9e7d45,
    roughness: 0.28,
    metalness: 0.88,
  });

  // Ceiling drop column (mounts downwards from ceiling y = +0.75)
  const mount = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.72, 12),
    housingMat
  );
  mount.position.set(0, 0.36, 0);
  group.add(mount);

  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16),
    brassMat
  );
  plate.position.set(0, 0.7, 0);
  group.add(plate);

  // Projector chassis pointing along +X toward the projection screen
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.17, 0.44),
    housingMat
  );
  body.castShadow = true;
  group.add(body);

  const lensBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.078, 0.12, 20),
    brassMat
  );
  lensBarrel.rotation.z = Math.PI / 2;
  lensBarrel.position.set(0.31, 0, 0);
  group.add(lensBarrel);

  const lensGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.056, 20),
    new THREE.MeshBasicMaterial({ color: 0xe6eefc })
  );
  lensGlow.rotation.y = Math.PI / 2;
  lensGlow.position.set(0.372, 0, 0);
  group.add(lensGlow);

  return group;
}

export function createGardenBedPlant(
  species: GardenBedSpecies,
  assets: SharedModelAssets,
  seed: number,
  deferLoad: (load: () => void) => void
): THREE.Group {
  const group = new THREE.Group();
  const rand = createTreeRng(901 + seed * 37);

  // Build crisp curved-leaf botanical plants ("plants alike") cleanly without polygonal spheres
  const buildBotanicalRosette = (
    bladeCount: number,
    len: number,
    wid: number,
    drop: number,
    leafColor: number,
    bloomTone?: number
  ) => {
    const holder = new THREE.Group();
    const leafMat = new THREE.MeshStandardMaterial({
      color: leafColor,
      roughness: 0.56,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const bladeGeo = buildCurvedLeafBladeGeometry(len, wid, drop, 0.016);

    for (let i = 0; i < bladeCount; i++) {
      const ang = (i / bladeCount) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const ring = i % 3;
      const blade = new THREE.Mesh(bladeGeo, leafMat);
      blade.position.set(Math.cos(ang) * 0.04, 0.01, Math.sin(ang) * 0.04);
      blade.rotation.set(
        -0.25 + ring * 0.24 + (rand() - 0.5) * 0.1,
        -ang + Math.PI / 2,
        (rand() - 0.5) * 0.12
      );
      const s = 0.76 + (2 - ring) * 0.18 + rand() * 0.12;
      blade.scale.set(s, s, s);
      blade.castShadow = true;
      blade.receiveShadow = true;
      holder.add(blade);
    }

    if (bloomTone !== undefined) {
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x2e4526, roughness: 0.65 });
      const petalMat = new THREE.MeshStandardMaterial({
        color: bloomTone,
        roughness: 0.44,
        side: THREE.DoubleSide,
      });
      const spatheGeo = buildCurvedLeafBladeGeometry(0.18, 0.11, 0.04, 0.035);
      const stemCount = 3;
      for (let k = 0; k < stemCount; k++) {
        const ang = (k / stemCount) * Math.PI * 2 + 0.4;
        const h = len * 0.85 + k * 0.08;
        const stalkCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(Math.cos(ang) * 0.07, h * 0.55, Math.sin(ang) * 0.07),
          new THREE.Vector3(Math.cos(ang) * 0.13, h, Math.sin(ang) * 0.13),
        ]);
        const stalk = new THREE.Mesh(
          buildTaperedBranchGeometry(stalkCurve, 0.012, 0.006, 6, 5),
          stemMat
        );
        stalk.castShadow = true;
        holder.add(stalk);

        const tip = stalkCurve.getPoint(1);
        for (let p = 0; p < 3; p++) {
          const pAng = (p / 3) * Math.PI * 2;
          const petal = new THREE.Mesh(spatheGeo, petalMat);
          petal.position.copy(tip);
          petal.rotation.set(-0.35, ang + pAng, 0);
          petal.castShadow = true;
          holder.add(petal);
        }
      }
    }
    return holder;
  };

  if (species === 'woodland_fern') {
    group.add(buildBotanicalRosette(14, 0.58, 0.16, 0.34, 0x2b4528));
    return group;
  }
  if (species === 'dark_iris') {
    group.add(buildBotanicalRosette(10, 0.62, 0.08, 0.18, 0x2c422c, 0x4f2b57));
    return group;
  }
  if (species === 'silver_hosta') {
    group.add(buildBotanicalRosette(11, 0.46, 0.24, 0.28, 0x3b5441, 0xd9d4e3));
    return group;
  }

  // GLB botanical plant with lightweight curved-leaf stand-in until async load resolves
  const placeholder = buildBotanicalRosette(8, 0.46, 0.14, 0.22, 0x2c432b);
  group.add(placeholder);

  deferLoad(() => {
    if (group.userData.disposed) return;
    loadGardenPlantCatalog(species, assets.maxAnisotropy)
      .then((catalog) => {
        const tpl = catalog[species];
        if (!tpl || group.userData.disposed) return;
        const plantInstance = tpl.clone(true);
        group.remove(placeholder);
        const levels = new THREE.LOD();
        levels.addLevel(plantInstance, 0);
        levels.addLevel(placeholder, quality === 'High' ? 18 : quality === 'Performance' ? 5 : 9, 0.12);
        group.add(levels);
      })
      .catch((err) => {
        console.error(`Failed to load garden plant "${species}":`, err);
      });
  });

  return group;
}



export function clearModelCache() {
  plants.clear();
  xenomorphTemplatePromise = null;
}
