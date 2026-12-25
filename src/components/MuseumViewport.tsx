import { wallIndex } from '../three/wallIndex';
import {
  forwardRef,
  type RefObject,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ArtifactVariant,
  ExhibitItem,
  LightingPreset,
  MediaPlayerState,
  NavigationMode,
  RoomId,
  ROOMS,
} from '../types/museum';
import { AABBCollider, buildMuseumWorld, MuseumWorld } from '../three/museumScene';

import { activeModelLoads } from '../three/models';
import { lightingBudget } from '../three/lightingBudget';
import { PortalView } from '../three/portals';
import { Resolution, quality, limits } from '../utils/graphics';
import { mobileLayout, uprightTouchScreen } from '../utils/mobileOrientation';
import type { WalkInput } from './WalkPad';

export interface MuseumViewportHandle {
  focusRoom: (roomId: RoomId) => void;
  focusExhibit: (exhibit: ExhibitItem) => void;
  updateArtworkImage: (id: string, imageUrl?: string) => Promise<void>;
  swapArtifactVariant: (id: string, variant: ArtifactVariant) => void;
  toggleHeadphones: (exhibitId: string) => void;
  deselectHeadphones: () => void;
  loadMediaVideo: (
    url: string,
    fileName?: string | null,
    autoPlay?: boolean,
    exhibitId?: string
  ) => void;
  clearMediaVideo: (exhibitId?: string) => void;
  toggleMediaPlay: (exhibitId?: string) => Promise<void>;
  setMediaMuted: (muted: boolean, exhibitId?: string) => void;
  setMediaVolume: (volume: number, exhibitId?: string) => void;
  setMediaLoop: (loop: boolean, exhibitId?: string) => void;
  seekMedia: (timeSec: number, exhibitId?: string) => void;
}

interface MuseumViewportProps {
  touchKeys: RefObject<WalkInput>;
  navigationMode: NavigationMode;
  balancedGlass: boolean;
  lightingPreset: LightingPreset;
  onReady: () => void;
  active: boolean;
  entryTime: number;
  onStage: (message: string) => void;
  upcoming?: ExhibitItem;
  startRoom?: RoomId;
  allowExhibitSelection?: boolean;
  onSelectExhibit: (exhibitId: string | null) => void;
  onRoomDetected: (roomId: RoomId) => void;
  onHoverExhibit: (exhibitId: string | null) => void;
  onHoverHeadphone?: (exhibitId: string | null) => void;
  onMediaStateChange?: (state: MediaPlayerState) => void;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDelta = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
_raycaster.layers.set(1);
const _occlusionRaycaster = new THREE.Raycaster();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function resolveRoomFromPosition(x: number, z: number): RoomId {
  if (z < -7.0) return 'courtyard';
  if (x > 21.0) return 'media_room';
  if (x > 7.0) return 'east_salon';
  if (x < -7.0) return 'west_vault';
  return 'rotunda';
}

function walkFloorHeightAt(x: number, z: number): number {
  const ax = Math.abs(x);
  const az = Math.abs(z + 24.4);
  if (ax < 3.6 && az < 3.6) {
    const u = 7.2 - (ax + az);
    if (u < 0.48) return -0.165;
    if (u < 0.96) return -0.31;
    if (u < 1.44) return -0.455;
    return -0.6;
  }
  return 0;
}

function isColliding(
  x: number,
  z: number,
  radius: number,
  colliders: AABBCollider[]
): boolean {
  // Keep inside outer museum + dark media gallery + courtyard perimeter
  if (x < -20.4 || x > 30.2 || z > 6.4 || z < -30.5) return true;
  if (x > 21.25 && Math.abs(z) > 3.8) return true;
  // Outdoors cannot wander around behind exterior East/West wings
  if (z < -7.1 && (x < -12.8 || x > 12.8)) return true;
  // Keep inside North Chess Court apse walls beyond z = -27.4
  if (z < -27.4 && (x < -4.3 || x > 4.3)) return true;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.obb) {
      const dx = x - c.obb.cx;
      const dz = z - c.obb.cz;
      const lx = dx * c.obb.cosY - dz * c.obb.sinY;
      const lz = dx * c.obb.sinY + dz * c.obb.cosY;
      if (
        Math.abs(lx) < c.obb.halfW + radius &&
        Math.abs(lz) < c.obb.halfD + radius
      ) {
        return true;
      }
    } else if (
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ
    ) {
      return true;
    }
  }
  return false;
}

export const MuseumViewport = forwardRef<MuseumViewportHandle, MuseumViewportProps>(
  function MuseumViewport(
    {
      navigationMode,
      touchKeys,
      balancedGlass,
      lightingPreset,
      onReady, onStage, upcoming, startRoom, entryTime, active,
      allowExhibitSelection = true,
      onSelectExhibit,
      onRoomDetected,
      onHoverExhibit,
      onHoverHeadphone,
      onMediaStateChange,
    },
    ref
  ) {
    const activeRef = useRef(active);
    activeRef.current = active;
    const nextRef = useRef(upcoming);
    nextRef.current = upcoming;
    const detailRef = useRef<HTMLSpanElement>(null);
    const statsRef = useRef<HTMLOutputElement>(null);
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    // Refs synced with React state so WebGL lifecycle never tears down
    const navModeRef = useRef<NavigationMode>(navigationMode);
    navModeRef.current = navigationMode;
    const allowExhibitSelectionRef = useRef(allowExhibitSelection);
    allowExhibitSelectionRef.current = allowExhibitSelection;

    const callbacksRef = useRef({
      onSelectExhibit,
      onRoomDetected,
      onHoverExhibit,
      onHoverHeadphone,
      onMediaStateChange,
    });
    callbacksRef.current = {
      onSelectExhibit,
      onRoomDetected,
      onHoverExhibit,
      onHoverHeadphone,
      onMediaStateChange,
    };

    const worldRef = useRef<MuseumWorld | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);

    // Smooth camera transition target
    const transitionRef = useRef<{
      active: boolean;
      camPos: THREE.Vector3;
      target: THREE.Vector3;
    }>({
      active: false,
      camPos: new THREE.Vector3(),
      target: new THREE.Vector3(),
    });

    // Walk mode orientation (yaw/pitch)
    const walkStateRef = useRef({
      yaw: 0,
      pitch: 0,
      dragging: false,
      lastX: 0,
      lastY: 0,
    });

    useEffect(() => {
      worldRef.current?.setBalancedGlass(balancedGlass);
    }, [balancedGlass]);

    useEffect(() => {
      worldRef.current?.setLightingPreset(lightingPreset);
    }, [lightingPreset]);

    useEffect(() => {
      const controls = controlsRef.current;
      const camera = cameraRef.current;
      if (!controls || !camera) return;

      if (navigationMode === 'walk') {
        controls.enabled = false;
        transitionRef.current.active = false;
        // Snap height gently to eye-level and extract yaw/pitch from current view
        camera.getWorldDirection(_forward);
        walkStateRef.current.yaw = Math.atan2(-_forward.x, -_forward.z);
        walkStateRef.current.pitch = THREE.MathUtils.clamp(
          Math.asin(THREE.MathUtils.clamp(_forward.y, -0.9, 0.9)),
          -0.65,
          0.65
        );
        camera.position.y =
          walkFloorHeightAt(camera.position.x, camera.position.z) + 1.72;
        if (isColliding(camera.position.x, camera.position.z, 0.42, worldRef.current?.colliders ?? [])) {
          camera.position.set(...ROOMS[0].walkSpawn);
          const look = new THREE.Vector3(...ROOMS[0].walkLookAt);
          const dir = look.sub(camera.position).normalize();
          walkStateRef.current.yaw = Math.atan2(-dir.x, -dir.z);
          walkStateRef.current.pitch = 0;
        }
      } else {
        controls.enabled = true;
        camera.getWorldDirection(_forward);
        controls.target
          .copy(camera.position)
          .addScaledVector(_forward, 3.2);
        controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.4, 3.8);
      }
    }, [navigationMode]);

    useEffect(() => {
      if (active) return;
      transitionRef.current.active = false;
      worldRef.current?.setMediaNearby(false);
      worldRef.current?.setHoveredExhibit(null);
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (camera && controls) {
        camera.position.set(...ROOMS[0].cameraPosition);
        controls.target.set(...ROOMS[0].cameraTarget);
        controls.update();
      }
    }, [active]);

    useImperativeHandle(ref, () => ({
      focusRoom(roomId: RoomId) {
        const room = ROOMS.find((r) => r.id === roomId);
        if (!room || !cameraRef.current || !controlsRef.current) return;

        if (navModeRef.current === 'walk') {
          cameraRef.current.position.set(...room.walkSpawn);
          const look = new THREE.Vector3(...room.walkLookAt);
          const dir = look.sub(cameraRef.current.position).normalize();
          walkStateRef.current.yaw = Math.atan2(-dir.x, -dir.z);
          walkStateRef.current.pitch = 0;
          callbacksRef.current.onRoomDetected(roomId);
          return;
        }

        transitionRef.current.camPos.set(...room.cameraPosition);
        transitionRef.current.target.set(...room.cameraTarget);
        transitionRef.current.active = true;
        callbacksRef.current.onRoomDetected(roomId);
      },

      focusExhibit(exhibit: ExhibitItem) {
        if (!cameraRef.current || !controlsRef.current) return;
        const base = new THREE.Vector3(...exhibit.position);
        const offset = new THREE.Vector3(...exhibit.inspectOffset);
        const lookOffset = new THREE.Vector3(...exhibit.inspectLookOffset);

        const targetCam = base.clone().add(offset);
        const targetLook = base.clone().add(lookOffset);
        // For wall paintings and screening wall, adjust Y relative to floor since position.y already has height
        if (exhibit.kind === 'painting' || exhibit.kind === 'media_screen') {
          targetCam.y = exhibit.inspectOffset[1];
          targetLook.y = exhibit.inspectLookOffset[1];
        }

        if (navModeRef.current === 'walk') {
          // In walk mode, user stays in the same place and only moves using WASD
          callbacksRef.current.onRoomDetected(exhibit.roomId);
          return;
        } else {
          transitionRef.current.camPos.copy(targetCam);
          transitionRef.current.target.copy(targetLook);
          transitionRef.current.active = true;
        }
        callbacksRef.current.onRoomDetected(exhibit.roomId);
      },

      async updateArtworkImage(id: string, imageUrl?: string) {
        await worldRef.current?.updateArtworkImage(id, imageUrl);
      },

      swapArtifactVariant(id: string, variant: ArtifactVariant) {
        worldRef.current?.swapArtifactVariant(id, variant);
      },

      toggleHeadphones(exhibitId: string) {
        const cam = cameraRef.current;
        worldRef.current?.toggleHeadphones(
          exhibitId,
          cam ? cam.position.x : 24.5,
          cam ? cam.position.z : 0
        );
      },

      deselectHeadphones() {
        worldRef.current?.deselectHeadphones();
      },

      loadMediaVideo(
        url: string,
        fileName?: string | null,
        autoPlay?: boolean,
        exhibitId?: string
      ) {
        worldRef.current?.loadMediaVideo(url, fileName, autoPlay, exhibitId);
      },

      clearMediaVideo(exhibitId?: string) {
        worldRef.current?.clearMediaVideo(exhibitId);
      },

      async toggleMediaPlay(exhibitId?: string) {
        await worldRef.current?.toggleMediaPlay(exhibitId);
      },

      setMediaMuted(muted: boolean, exhibitId?: string) {
        const cam = cameraRef.current;
        worldRef.current?.setMediaMuted(
          muted,
          exhibitId,
          cam ? cam.position.x : 24.5,
          cam ? cam.position.z : 0
        );
      },

      setMediaVolume(volume: number, exhibitId?: string) {
        worldRef.current?.setMediaVolume(volume, exhibitId);
      },

      setMediaLoop(loop: boolean, exhibitId?: string) {
        worldRef.current?.setMediaLoop(loop, exhibitId);
      },

      seekMedia(timeSec: number, exhibitId?: string) {
        worldRef.current?.seekMedia(timeSec, exhibitId);
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const started = entryTime;
      onStage('Preparing the galleries…');
      const isSoftwareGl = detectSoftwareGl();
      const mobile = mobileLayout.matches;
      const compact = mobile || isSoftwareGl;
      const resolution = new Resolution(compact, mobile);
      const portals = new PortalView();

      const renderer = new THREE.WebGLRenderer({
        antialias: (mobile || !compact) && quality !== 'Performance',
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(
        resolution.ratio(window.devicePixelRatio, true, container.clientWidth * container.clientHeight)
      );
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.shadowMap.enabled = !limits.noShadows && !isSoftwareGl && quality !== 'Performance' && (!compact || quality === 'High');
      renderer.shadowMap.autoUpdate = quality === 'High';
      renderer.shadowMap.needsUpdate = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';

      container.appendChild(renderer.domElement);

      const camera = new THREE.PerspectiveCamera(
        52,
        container.clientWidth / Math.max(1, container.clientHeight),
        0.1,
        240
      );
      const initialRoom = ROOMS.find(r => r.id === startRoom) ?? ROOMS[0];
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...initialRoom.cameraTarget);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI * 0.495;
      controls.minPolarAngle = 0.25;
      controls.minDistance = 1.4;
      controls.maxDistance = 28;
      controls.panSpeed = 0.85;
      controlsRef.current = controls;

      if (navModeRef.current === 'walk') {
        camera.position.set(...initialRoom.walkSpawn);
        const look = new THREE.Vector3(...initialRoom.walkLookAt);
        const dir = look.sub(camera.position).normalize();
        walkStateRef.current.yaw = Math.atan2(-dir.x, -dir.z);
        walkStateRef.current.pitch = 0;
        camera.quaternion.setFromEuler(
          new THREE.Euler(0, walkStateRef.current.yaw, 0, 'YXZ')
        );
        controls.enabled = false;
      } else {
        camera.position.set(...initialRoom.cameraPosition);
        controls.enabled = true;
      }
      cameraRef.current = camera;

      // Cancel automated camera glide when user grabs controls
      const handleControlStart = () => {
        transitionRef.current.active = false;
      };
      controls.addEventListener('start', handleControlStart);

      const world = buildMuseumWorld(renderer, isSoftwareGl, compact, mobile);
      world.setBalancedGlass(balancedGlass);
      world.setLightingPreset(lightingPreset);
      const nearestWall = wallIndex(world.occluders);
      const updateLights = lightingBudget(world.scene, compact);
      updateLights(camera, quality === 'High');
      worldRef.current = world;
      const unsubscribeMedia = world.subscribeMediaState((state) => {
        callbacksRef.current.onMediaStateChange?.(state);
      });

      // Keyboard state for WASD walk mode
      const keys: Record<string, boolean> = {};
      const onKeyDown = (e: KeyboardEvent) => {
        if (
          document.activeElement?.tagName === 'SELECT' ||
          document.activeElement?.tagName === 'INPUT' ||
          document.activeElement?.tagName === 'TEXTAREA'
        ) {
          return;
        }
        if (!activeRef.current || uprightTouchScreen.matches) return;
        keys[e.code] = true;
        if (
          navModeRef.current === 'walk' &&
          ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
        ) {
          transitionRef.current.active = false;
        }
      };
      const onKeyUp = (e: KeyboardEvent) => {
        keys[e.code] = false;
      };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      const canvas = renderer.domElement;

      // Safely guard setPointerCapture to prevent InvalidStateError in any browser/iframe environment
      const origSetPointerCapture = canvas.setPointerCapture ? canvas.setPointerCapture.bind(canvas) : null;
      if (origSetPointerCapture) {
        canvas.setPointerCapture = function (pointerId: number) {
          try {
            origSetPointerCapture(pointerId);
          } catch {
            // Ignore InvalidStateError / NotFoundError
          }
        };
      }
      const origReleasePointerCapture = canvas.releasePointerCapture ? canvas.releasePointerCapture.bind(canvas) : null;
      if (origReleasePointerCapture) {
        canvas.releasePointerCapture = function (pointerId: number) {
          try {
            origReleasePointerCapture(pointerId);
          } catch {
            // Ignore InvalidStateError / NotFoundError
          }
        };
      }

      // Pointer interactions (hover raycast throttled + click-to-inspect + wired headphones + drag look)
      let activePointer: number | null = null;
      let canTap = false;
      let pointerDownX = 0;
      let pointerDownY = 0;
      let lastHoverCheck = 0;
      let lastHoveredExhibitId: string | null = null;
      let lastHoveredHeadphoneId: string | null = null;

      const updatePointerNdc = (clientX: number, clientY: number) => {
        const rect = canvas.getBoundingClientRect();
        _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      };

      type PickTarget =
        | { kind: 'exhibit'; id: string }
        | { kind: 'headphone'; id: string }
        | null;

      const pickVisibleTarget = (clientX: number, clientY: number): PickTarget => {
        updatePointerNdc(clientX, clientY);
        _raycaster.setFromCamera(_pointer, camera);
        const hits = _raycaster.intersectObjects(world.clickables, false);
        if (hits.length === 0) return null;

        _occlusionRaycaster.setFromCamera(_pointer, camera);
        _occlusionRaycaster.far = hits[0].distance + 0.03;
        const nearestWallDist = nearestWall(_occlusionRaycaster);

        for (let i = 0; i < hits.length; i++) {
          if (hits[i].distance <= nearestWallDist + 0.02) {
            const hpId = hits[i].object.userData.headphoneExhibitId as string | undefined;
            if (hpId) {
              return { kind: 'headphone', id: hpId };
            }
            const exId = hits[i].object.userData.exhibitId as string | undefined;
            if (exId) {
              return { kind: 'exhibit', id: exId };
            }
          }
        }
        return null;
      };

      const onPointerDown = (e: PointerEvent) => {
        if (activePointer !== null || e.button !== 0) {
          canTap = false;
          return;
        }
        activePointer = e.pointerId;
        canTap = true;
        if (navModeRef.current === 'walk') canvas.setPointerCapture(e.pointerId);
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
        if (navModeRef.current === 'walk') {
          walkStateRef.current.dragging = true;
          walkStateRef.current.lastX = e.clientX;
          walkStateRef.current.lastY = e.clientY;
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!activeRef.current) return;
        const tracking = activePointer === e.pointerId;
        if (tracking && Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 6) canTap = false;
        if (tracking && navModeRef.current === 'walk' && walkStateRef.current.dragging) {
          const dx = e.clientX - walkStateRef.current.lastX;
          const dy = e.clientY - walkStateRef.current.lastY;
          walkStateRef.current.lastX = e.clientX;
          walkStateRef.current.lastY = e.clientY;
          const sensitivity = 0.0032;
          walkStateRef.current.yaw -= dx * sensitivity;
          walkStateRef.current.pitch = THREE.MathUtils.clamp(
            walkStateRef.current.pitch - dy * sensitivity,
            -1.38,
            1.38
          );
        }

        if (e.pointerType !== 'mouse') return;
        const now = performance.now();
        if (now - lastHoverCheck < 45) return;
        lastHoverCheck = now;

        const target =
          e.target === canvas ? pickVisibleTarget(e.clientX, e.clientY) : null;

        const nextExId =
          allowExhibitSelectionRef.current && target?.kind === 'exhibit'
            ? target.id
            : null;
        const nextHpId = target?.kind === 'headphone' ? target.id : null;

        if (nextExId !== lastHoveredExhibitId || nextHpId !== lastHoveredHeadphoneId) {
          lastHoveredExhibitId = nextExId;
          lastHoveredHeadphoneId = nextHpId;
          canvas.style.cursor =
            target?.kind === 'headphone' ||
            (allowExhibitSelectionRef.current && target?.kind === 'exhibit')
            ? 'pointer'
            : navModeRef.current === 'walk'
            ? walkStateRef.current.dragging
              ? 'grabbing'
              : 'default'
            : 'grab';
          world.setHoveredExhibit(nextExId);
          callbacksRef.current.onHoverExhibit(nextExId);
          callbacksRef.current.onHoverHeadphone?.(nextHpId);
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        if (activePointer !== e.pointerId) return;
        activePointer = null;
        walkStateRef.current.dragging = false;

        const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
        // Short click without significant drag: toggle headphone listening or inspect exhibit
        if (canTap && dist <= 6 && e.target === canvas) {
          const target = pickVisibleTarget(e.clientX, e.clientY);
          if (target?.kind === 'headphone') {
            world.toggleHeadphones(target.id, camera.position.x, camera.position.z);
          } else if (
            allowExhibitSelectionRef.current &&
            target?.kind === 'exhibit'
          ) {
            callbacksRef.current.onSelectExhibit(target.id);
          }
        }
      };

      function resetInput() {
        activePointer = null;
        canTap = false;
        walkStateRef.current.dragging = false;
        touchKeys.current.held.clear();
        touchKeys.current.taps.clear();
        for (const code in keys) delete keys[code];
      }
      const cancelPointer = (e: PointerEvent) => {
        if (activePointer !== e.pointerId) return;
        activePointer = null;
        canTap = false;
        walkStateRef.current.dragging = false;
      };
      canvas.style.touchAction = 'none';
      uprightTouchScreen.addEventListener('change', resetInput);
      window.addEventListener('blur', resetInput);
      document.addEventListener('visibilitychange', resetInput);
      canvas.addEventListener('pointercancel', cancelPointer);
      canvas.addEventListener('lostpointercapture', cancelPointer);
      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      const onContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onContextRestored = () => {
        setContextLost(false);
      };
      canvas.addEventListener('webglcontextlost', onContextLost);
      canvas.addEventListener('webglcontextrestored', onContextRestored);

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth;
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        if (mobile) renderer.setPixelRatio(resolution.ratio(window.devicePixelRatio, scaledForMotion, w * h));
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      // Animation loop with software WebGL afterDraw pacing
      let frameId = 0;
      let readyFrame = 0;
      let frames = 0;
      let firstPaint = 0;
      let lastStats = performance.now();
      let lastMotion = lastStats;
      const travel = new THREE.Vector3();
      const ahead = new THREE.Vector3();
      let lastVideoFrame = -1;
      let lastDetail = 0;
      let lastRender = 0;
      let lastScale = 0;
      let scaledForMotion = true;
      let lastShadow = 0;
      let lastLoad = 0;
      let loadingSince = 0;
      let lastQuality = quality;
      const debug = new URLSearchParams(location.search).has('stats');
      const lastPos = new THREE.Vector3();
      const lastRotation = new THREE.Quaternion();
      let disposed = false;
      const clock = new THREE.Clock();
      let firstFrame = true;
      let mediaInRange = false;
      let lastRoomCheck = -Infinity;
      let currentReportedRoom: RoomId = initialRoom.id;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function tick() {
        if (disposed) return;

        if (!activeRef.current || document.hidden || uprightTouchScreen.matches ||
            document.querySelector('[data-pavilion-lightbox]')) {
          resetInput();
          lastMotion = performance.now();
          lastRender = 0;
          lastStats = performance.now();
          frames = 0;
          world.setMediaNearby(false);
          mediaInRange = false;
          lastRoomCheck = -Infinity;
          frameId = window.setTimeout(tick, 150);
          return;
        }

        const now = performance.now();
        const moving = now - lastMotion < 550 || transitionRef.current.active;
        // Keep input polling responsive. Only slow down quiet indoor views.
        if ((limits.capFrames || (!moving && !mediaInRange && currentReportedRoom !== 'courtyard')) &&
            now - lastRender < 1000 / 30 - 1 && (limits.capFrames || !isSoftwareGl)) {
          frameId = requestAnimationFrame(tick);
          return;
        }
        if (!moving && mediaInRange && currentReportedRoom === 'media_room' && !isSoftwareGl &&
            now-lastRender < 100 && lastVideoFrame === world.videoFrame()) {
          frameId = requestAnimationFrame(tick);
          return;
        }
        lastVideoFrame = world.videoFrame();
        if (moving && lastRender && !limits.capFrames) resolution.sample(now - lastRender);
        lastRender = now;
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.elapsedTime;

        // Subtle outdoor reflecting pool water shimmer
        world.waterUniforms.uTime.value = elapsed;

        // Subtle kinetic rotation on selected artifacts (astrolabe, orrery, mobius)
        for (let i = 0; i < world.rotatingArtifacts.length; i++) {
          world.rotatingArtifacts[i].rotation.y += dt * 0.14;
        }

        if (navModeRef.current === 'walk') {
          // Apply yaw/pitch orientation
          const euler = new THREE.Euler(
            walkStateRef.current.pitch,
            walkStateRef.current.yaw,
            0,
            'YXZ'
          );
          camera.quaternion.setFromEuler(euler);

          // WASD / Arrow movement with wall/plinth collision sliding
          _forward.set(0, 0, -1).applyAxisAngle(_upAxis, walkStateRef.current.yaw);
          _right.set(1, 0, 0).applyAxisAngle(_upAxis, walkStateRef.current.yaw);
          _moveDelta.set(0, 0, 0);

          const { held, taps } = touchKeys.current;
          if (keys['KeyW'] || keys['ArrowUp'] || held.has('forward') || taps.has('forward')) _moveDelta.add(_forward);
          if (keys['KeyS'] || keys['ArrowDown'] || held.has('back') || taps.has('back')) _moveDelta.sub(_forward);
          if (keys['KeyD'] || keys['ArrowRight'] || held.has('right') || taps.has('right')) _moveDelta.add(_right);
          if (keys['KeyA'] || keys['ArrowLeft'] || held.has('left') || taps.has('left')) _moveDelta.sub(_right);

          taps.clear();

          if (_moveDelta.lengthSq() > 0) {
            _moveDelta.normalize().multiplyScalar(4.2 * dt);
            const nextX = camera.position.x + _moveDelta.x;
            const nextZ = camera.position.z + _moveDelta.z;
            if (!isColliding(nextX, camera.position.z, 0.42, world.colliders)) {
              camera.position.x = nextX;
            }
            if (!isColliding(camera.position.x, nextZ, 0.42, world.colliders)) {
              camera.position.z = nextZ;
            }
          }
          const targetEyeY =
            walkFloorHeightAt(camera.position.x, camera.position.z) + 1.72;
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            targetEyeY,
            12,
            dt
          );
        } else {
          // Smooth exponential damped camera preset glide
          if (transitionRef.current.active) {
            const lambda = 5.5;
            camera.position.x = THREE.MathUtils.damp(
              camera.position.x,
              transitionRef.current.camPos.x,
              lambda,
              dt
            );
            camera.position.y = THREE.MathUtils.damp(
              camera.position.y,
              transitionRef.current.camPos.y,
              lambda,
              dt
            );
            camera.position.z = THREE.MathUtils.damp(
              camera.position.z,
              transitionRef.current.camPos.z,
              lambda,
              dt
            );
            controls.target.x = THREE.MathUtils.damp(
              controls.target.x,
              transitionRef.current.target.x,
              lambda,
              dt
            );
            controls.target.y = THREE.MathUtils.damp(
              controls.target.y,
              transitionRef.current.target.y,
              lambda,
              dt
            );
            controls.target.z = THREE.MathUtils.damp(
              controls.target.z,
              transitionRef.current.target.z,
              lambda,
              dt
            );

            if (
              camera.position.distanceTo(transitionRef.current.camPos) < 0.04 &&
              controls.target.distanceTo(transitionRef.current.target) < 0.04
            ) {
              transitionRef.current.active = false;
            }
          }
          controls.update();
        }

        const probePos = navModeRef.current === 'walk' ? camera.position : controls.target;
        const destination = transitionRef.current.active ? transitionRef.current.target : probePos;
        const changed = camera.position.distanceToSquared(lastPos) > 1e-8 ||
          1 - Math.abs(camera.quaternion.dot(lastRotation)) > 1e-8;
        if (changed || firstFrame) {
          lastMotion = now;
          if (!firstFrame && camera.position.distanceToSquared(lastPos) > 1e-7) {
            travel.subVectors(camera.position, lastPos).normalize();
          } else travel.set(0,0,0);
          lastPos.copy(camera.position);
          lastRotation.copy(camera.quaternion);
        }
        if (changed || firstFrame || elapsed - lastRoomCheck > 0.25) {
          const visible = portals.update(camera, resolveRoomFromPosition(camera.position.x, camera.position.z));
          if (navModeRef.current !== 'walk') visible.add(resolveRoomFromPosition(destination.x, destination.z));
          world.showRooms(visible);
        }
        if (!firstFrame && now - lastLoad >= (compact ? 65 : 35)) {
          lastLoad = now;
          ahead.copy(destination);
          if (moving && navModeRef.current === 'walk') ahead.addScaledVector(travel, 3.5);
          const pending = world.loadNearbyModels(destination.x, destination.z, nextRef.current, ahead) || activeModelLoads > 0;
          if (pending && !loadingSince) loadingSince = now;
          if (!pending) loadingSince = 0;
          if (detailRef.current) detailRef.current.hidden = !loadingSince || now - loadingSince < 300;
        }
        const inMotion = moving || changed;
        if (now - lastScale > 1100 || lastQuality !== quality ||
            ((quality === 'Performance' || (mobile && quality === 'Auto')) && scaledForMotion !== inMotion)) {
          scaledForMotion = inMotion;
          lastScale = now;
          lastQuality = quality;
          const ratio = resolution.ratio(window.devicePixelRatio, inMotion, canvas.clientWidth * canvas.clientHeight);
          if (Math.abs(renderer.getPixelRatio() - ratio) > 0.04) renderer.setPixelRatio(ratio);
          renderer.shadowMap.enabled = !limits.noShadows && !isSoftwareGl && quality !== 'Performance' && (!compact || quality === 'High');
          renderer.shadowMap.autoUpdate = quality === 'High';
        }
        if (now - lastShadow > 500 && renderer.shadowMap.enabled) {
          renderer.shadowMap.needsUpdate = true;
          lastShadow = now;
        }

        // Periodically detect active space for HUD
        if (elapsed - lastRoomCheck > 0.25) {
          lastRoomCheck = elapsed;
          world.updatePaintingLights(camera);
          updateLights(camera, quality === 'High');
          // Start in the approach corridor; the wider exit threshold avoids doorway chatter.
          const margin = mediaInRange ? 2 : 0;
          const nearRoom = (p: THREE.Vector3) => p.x >= 19 - margin && p.x <= 33 + margin && Math.abs(p.z) <= 6 + margin;
          mediaInRange = nearRoom(camera.position) || nearRoom(probePos);
          world.setMediaNearby(mediaInRange);
          const detected = resolveRoomFromPosition(probePos.x, probePos.z);
          if (detected !== currentReportedRoom) {
            currentReportedRoom = detected;
            callbacksRef.current.onRoomDetected(detected);
          }
        }

        if (now - lastDetail > 250) {
          world.updateDetail(camera, now);
          lastDetail = now;
        }
        world.updateSpatialAudio(camera.position.x, camera.position.z);

        renderer.render(world.scene, camera);
        if (firstFrame) {
          firstFrame = false;
          const submitted = performance.now();
          firstPaint = Math.round(submitted - started);
          lastStats = submitted;
          frames = -1; // The loading interval is not a frame-time sample.
          readyFrame = requestAnimationFrame(() => {
            if (!disposed) onReady();
          });
        }
        frames++;
        if (debug && statsRef.current && now - lastStats > 1000) {
          const { render, memory } = renderer.info;
          statsRef.current.textContent = [
            (frames * 1000 / (now - lastStats)).toFixed(1) + ' fps',
            render.calls + ' draws', render.triangles.toLocaleString() + ' tris',
            memory.textures + ' textures', renderer.getPixelRatio().toFixed(2) + '×',
            firstPaint + ' ms startup'
          ].join(' · ');
          lastStats = now;
          frames = 0;
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }

      world.showRooms(portals.update(camera, initialRoom.id));
      onStage('Preparing gallery lighting…');
      frameId = requestAnimationFrame(async () => {
        try {
          if (!isSoftwareGl) await renderer.compileAsync(world.scene, camera);
        } catch (error) {
          console.warn('Falling back to first-frame shader compilation', error);
        }
        if (disposed) return;
        onStage('Opening the first view…');
        frameId = requestAnimationFrame(tick);
      });

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        cancelAnimationFrame(readyFrame);
        controls.removeEventListener('start', handleControlStart);
        controls.dispose();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointercancel', cancelPointer);
        canvas.removeEventListener('lostpointercapture', cancelPointer);
        uprightTouchScreen.removeEventListener('change', resetInput);
        window.removeEventListener('blur', resetInput);
        document.removeEventListener('visibilitychange', resetInput);
        resetInput();
        window.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        canvas.removeEventListener('webglcontextrestored', onContextRestored);
        unsubscribeMedia();
        world.dispose();
        renderer.dispose();
        if (canvas.parentElement === container) {
          container.removeChild(canvas);
        }
      };
    }, []);

    return (
      <div className="relative w-full h-full overflow-hidden bg-stone-950">
        <div ref={mountRef} className="w-full h-full" />
        <span ref={detailRef} hidden className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded bg-black/70 px-2 py-1 text-xs text-amber-100">Loading details…</span>
        <output ref={statsRef} aria-live="off" className="pointer-events-none fixed top-16 left-1/2 z-[55] -translate-x-1/2 rounded bg-black/80 px-2 text-center font-mono text-xs text-white empty:hidden" />
        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-stone-950/90 text-stone-100 p-6 z-50">
            <div className="max-w-md text-center space-y-2">
              <h2 className="font-display text-2xl">Graphics Context Paused</h2>
              <p className="text-sm text-stone-400">
                The 3D gallery viewport is restoring its WebGL session.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
