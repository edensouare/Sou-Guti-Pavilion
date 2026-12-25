import { ControlsGuide } from './components/ControlsGuide';
import { mobileLayout } from './utils/mobileOrientation';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { WalkInput } from './components/WalkPad';
import type { MuseumViewportHandle } from './components/MuseumViewport';
import { MuseumHUD } from './components/MuseumHUD';
import { LandingPage } from './components/LandingPage';
import { GuidedTourOverlay } from './components/GuidedTourOverlay';
import { assetUrl } from './utils/assets';
import {
  ArtifactVariant,
  ExhibitItem,
  INITIAL_EXHIBITS,
  LightingPreset,
  MediaPlayerState,
  NavigationMode,
  RoomId,
} from './types/museum';

const MuseumViewport = lazy(() =>
  import('./components/MuseumViewport').then((module) => ({
    default: module.MuseumViewport,
  }))
);

const STORAGE_KEY = 'vellum_pavilion_exhibits_v1';

const VALID_VARIANTS = new Set<ArtifactVariant>([
  'guadalajara_cathedral',
  'orchid_mantis',
  'strawberry_figurine',
  'mobius',
  'chalk_heart_stone',
  'butterfly_specimen',
  'portrait_plaque',
  'stele',
  'sundial_spire',
  'bagel_lump',
  'frog_seats',
  'demie_poupee',
  'chessboard',
  'xenomorph',
]);

interface SavedExhibitPatch {
  customImageUrl?: string;
  customVideoUrl?: string;
  artifactVariant?: ArtifactVariant;
  isPlaceholder?: boolean;
}

function loadSavedExhibits(): ExhibitItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_EXHIBITS;
    const saved = JSON.parse(raw) as Record<string, SavedExhibitPatch>;
    return INITIAL_EXHIBITS.map((item) => {
      const patch = saved[item.id];
      if (!patch) return item;
      if (patch.artifactVariant && !VALID_VARIANTS.has(patch.artifactVariant)) {
        return item;
      }
      const safeVariant =
        patch.artifactVariant && VALID_VARIANTS.has(patch.artifactVariant)
          ? patch.artifactVariant
          : item.artifactVariant;
      if (
        item.id === 'glass-porcelain' &&
        patch.artifactVariant === 'orchid_mantis'
      ) {
        return item;
      }
      return {
        ...item,
        customImageUrl: patch.customImageUrl ?? item.customImageUrl,
        customVideoUrl: patch.customVideoUrl ?? item.customVideoUrl,
        isPlaceholder: patch.isPlaceholder ?? item.isPlaceholder,
        artifactVariant: safeVariant,
      };
    });
  } catch {
    return INITIAL_EXHIBITS;
  }
}

function persistExhibitPatch(exhibits: ExhibitItem[]) {
  const buildMap = (includeImages: boolean) => {
    const map: Record<string, SavedExhibitPatch> = {};
    exhibits.forEach((ex) => {
      const initial = INITIAL_EXHIBITS.find((i) => i.id === ex.id);
      if (!initial) return;
      if (
        ex.customImageUrl !== initial.customImageUrl ||
        ex.customVideoUrl !== initial.customVideoUrl ||
        ex.artifactVariant !== initial.artifactVariant
      ) {
        const persistableVideoUrl =
          ex.customVideoUrl && !ex.customVideoUrl.startsWith('blob:')
            ? ex.customVideoUrl
            : undefined;
        map[ex.id] = {
          customImageUrl: includeImages ? ex.customImageUrl : undefined,
          customVideoUrl: persistableVideoUrl,
          artifactVariant: ex.artifactVariant,
          isPlaceholder: ex.isPlaceholder,
        };
      }
    });
    return map;
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(buildMap(true)));
  } catch {
    try {
      // Fallback: save metadata without large data URLs (IndexedDB stores full images)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(buildMap(false)));
    } catch {
      // Ignore storage quota errors
    }
  }
}

export default function App() {
  const touchKeys = useRef<WalkInput>({ held: new Set(), taps: new Set() });
  const viewportRef = useRef<MuseumViewportHandle | null>(null);
  const tourPreviousNavigationMode = useRef<NavigationMode>('walk');
  const pendingRoomFocus = useRef<RoomId | null>(null);
  const [viewportReady, setViewportReady] = useState(false);
  const handleViewportReady = useCallback(() => {
    setViewportReady(true);
  }, []);
  const [exhibits, setExhibits] = useState<ExhibitItem[]>(loadSavedExhibits);
  const [activeRoom, setActiveRoom] = useState<RoomId>('rotunda');
  const [navigationMode, setNavigationMode] = useState<NavigationMode>('walk');
  const [balancedGlass, setBalancedGlass] = useState(() => {
    try { return localStorage.getItem('pavilion_glass_quality') !== 'detailed'; }
    catch { return true; }
  });
  const changeGlassQuality = (balanced: boolean) => {
    setBalancedGlass(balanced);
    try { localStorage.setItem('pavilion_glass_quality', balanced ? 'balanced' : 'detailed'); }
    catch { /* Storage may be unavailable in private browsing. */ }
  };
  const [lightingPreset, setLightingPreset] =
    useState<LightingPreset>('twilight');
  const [selectedExhibitId, setSelectedExhibitId] = useState<string | null>(
    null
  );
  const [hoveredExhibitId, setHoveredExhibitId] = useState<string | null>(null);
  const [hoveredHeadphoneExhibitId, setHoveredHeadphoneExhibitId] = useState<
    string | null
  >(null);
  const [appMode, setAppMode] = useState<
    'landing' | 'free_roam' | 'guided_walkthrough' | 'artifact_catalog'
  >('landing');
  const [hudCollapsed, setHudCollapsed] = useState(true);
  useEffect(() => {
    const resetControls = () => setHudCollapsed(appMode !== 'guided_walkthrough' || mobileLayout.matches);
    resetControls();
    mobileLayout.addEventListener('change', resetControls);
    return () => mobileLayout.removeEventListener('change', resetControls);
  }, [appMode]);
  const [guidedIndex, setGuidedIndex] = useState(0);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaUploadError, setMediaUploadError] = useState<string | null>(null);
  const [mediaPlayerState, setMediaPlayerState] = useState<MediaPlayerState>({
    exhibitId: 'screen-media-main',
    src: null,
    fileName: null,
    isPlaying: false,
    isMuted: true,
    volume: 0.26,
    loop: true,
    currentTime: 0,
    duration: 0,
    videoWidth: 0,
    videoHeight: 0,
    error: null,
    activeHeadphoneExhibitId: null,
    screens: {},
  });

  useEffect(() => {
    if (appMode === 'landing') {
      setSelectedExhibitId(null);
      setHoveredExhibitId(null);
      setHoveredHeadphoneExhibitId(null);
      setActiveRoom('rotunda');
    }
  }, [appMode]);

  // Sync scene overrides whenever the viewport mounts.
  useEffect(() => {
    if (!viewportReady) return;
    let cancelled = false;
    const vp = viewportRef.current;
    if (!vp) return;

    const applyPatchesToScene = (
      patches: Record<string, SavedExhibitPatch>
    ) => {
      const entries = Object.entries(patches);
      if (entries.length === 0) return;

      entries.forEach(([id, patch]) => {
        if (patch.customImageUrl && !patch.customImageUrl.startsWith('/uploads/')) {
          viewportRef.current?.updateArtworkImage(id, patch.customImageUrl).catch(() => {});
        }
        const initial = INITIAL_EXHIBITS.find((i) => i.id === id);
        if (initial?.kind === 'media_screen' && patch.customVideoUrl) {
          viewportRef.current?.loadMediaVideo(patch.customVideoUrl, null, true, id);
        }
        if (
          patch.artifactVariant &&
          VALID_VARIANTS.has(patch.artifactVariant) &&
          initial?.artifactVariant &&
          patch.artifactVariant !== initial.artifactVariant
        ) {
          viewportRef.current?.swapArtifactVariant(id, patch.artifactVariant);
        }
      });

      setExhibits((prev) => {
        const next = prev.map((item) => {
          const patch = patches[item.id];
          if (!patch) return item;
          const safeVariant =
            patch.artifactVariant && VALID_VARIANTS.has(patch.artifactVariant)
              ? patch.artifactVariant
              : item.artifactVariant;
          const initial = INITIAL_EXHIBITS.find((i) => i.id === item.id);
          return {
            ...item,
            customImageUrl: patch.customImageUrl ?? item.customImageUrl,
            customVideoUrl: patch.customVideoUrl ?? item.customVideoUrl,
            referenceImageUrl:
              initial?.referenceImageUrl ?? item.referenceImageUrl,
            referenceImageRightUrl:
              initial?.referenceImageRightUrl ?? item.referenceImageRightUrl,
            artifactVariant: safeVariant,
            isPlaceholder:
              patch.customImageUrl || patch.customVideoUrl
                ? false
                : patch.isPlaceholder ?? item.isPlaceholder,
          };
        });
        persistExhibitPatch(next);
        return next;
      });
    };

    (async () => {
      // Apply baked initial exhibits & any local artifact/media overrides immediately
      const localPatches: Record<string, SavedExhibitPatch> = {};
      for (const ex of exhibits) {
        const initial = INITIAL_EXHIBITS.find((i) => i.id === ex.id);
        if (ex.customImageUrl && ex.customImageUrl !== initial?.customImageUrl) {
          vp.updateArtworkImage(ex.id, ex.customImageUrl).catch(() => {});
        }
        if (
          ex.kind === 'media_screen' &&
          ex.customVideoUrl &&
          !ex.customVideoUrl.startsWith('blob:')
        ) {
          vp.loadMediaVideo(ex.customVideoUrl, null, true, ex.id);
        }
        if (
          ex.artifactVariant &&
          initial?.artifactVariant &&
          ex.artifactVariant !== initial.artifactVariant
        ) {
          vp.swapArtifactVariant(ex.id, ex.artifactVariant);
          localPatches[ex.id] = {
            ...(localPatches[ex.id] ?? {}),
            artifactVariant: ex.artifactVariant,
          };
        }
      }
      if (cancelled) return;

      // Sync persisted metadata with server
      if (location.hostname.endsWith('.github.io')) return;
      try {
        if (Object.keys(localPatches).length > 0) {
          const syncRes = await fetch('/api/exhibits/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ patches: localPatches }),
          });
          if (syncRes.ok && !cancelled) {
            const data = (await syncRes.json()) as {
              exhibits?: Record<string, SavedExhibitPatch>;
            };
            if (data.exhibits) {
              applyPatchesToScene(data.exhibits);
              return;
            }
          }
        }

        const res = await fetch('/api/exhibits');
        if (res.ok && !cancelled) {
          const data = (await res.json()) as {
            exhibits?: Record<string, SavedExhibitPatch>;
          };
          if (data.exhibits) {
            applyPatchesToScene(data.exhibits);
          }
        }
      } catch {
        // Offline or static fallback — local state remains active
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewportReady]);

  // Global keyboard shortcuts (H toggles controls, Escape closes inspector)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.tagName === 'SELECT'
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setHudCollapsed((v) => !v);
      } else if (e.key === 'Escape') {
        setSelectedExhibitId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (
      !viewportReady ||
      appMode !== 'guided_walkthrough' ||
      navigationMode !== 'orbit'
    ) {
      return;
    }
    const exhibit = exhibits[guidedIndex];
    if (exhibit) viewportRef.current?.focusExhibit(exhibit);
  }, [appMode, guidedIndex, navigationMode, exhibits, viewportReady]);

  useEffect(() => {
    if (
      !viewportReady ||
      appMode === 'guided_walkthrough' ||
      navigationMode !== 'orbit' ||
      !selectedExhibitId
    ) {
      return;
    }
    const exhibit = exhibits.find((item) => item.id === selectedExhibitId);
    if (exhibit) viewportRef.current?.focusExhibit(exhibit);
  }, [
    appMode,
    exhibits,
    navigationMode,
    selectedExhibitId,
    viewportReady,
  ]);

  useEffect(() => {
    const roomId = pendingRoomFocus.current;
    if (
      !viewportReady ||
      appMode !== 'free_roam' ||
      navigationMode !== 'walk' ||
      !roomId
    ) {
      return;
    }
    pendingRoomFocus.current = null;
    viewportRef.current?.focusRoom(roomId);
  }, [appMode, navigationMode, viewportReady]);

  const handleSelectRoom = useCallback(
    (roomId: RoomId) => {
      setActiveRoom(roomId);
      setSelectedExhibitId(null);
      if (appMode === 'guided_walkthrough') {
        const firstExhibitIndex = exhibits.findIndex(
          (exhibit) => exhibit.roomId === roomId
        );
        if (firstExhibitIndex !== -1) setGuidedIndex(firstExhibitIndex);
        return;
      }
      viewportRef.current?.focusRoom(roomId);
    },
    [appMode, exhibits]
  );

  const handleSelectExhibit = useCallback(
    (id: string | null) => {
      setSelectedExhibitId(id);
      if (!id) return;
      if (mobileLayout.matches) {
        setHudCollapsed(true);
      }
      const target = exhibits.find((e) => e.id === id);
      if (target) {
        viewportRef.current?.focusExhibit(target);
      }
    },
    [exhibits]
  );

  const handleSelectCatalogExhibit = useCallback(
    (id: string) => {
      setNavigationMode('orbit');
      handleSelectExhibit(id);
    },
    [handleSelectExhibit]
  );

  const handleExitTour = useCallback(() => {
    setNavigationMode('walk');
    setSelectedExhibitId(null);
    setAppMode('free_roam');
  }, []);

  const handleReturnToLanding = useCallback(() => {
    setNavigationMode(tourPreviousNavigationMode.current);
    setAppMode('landing');
  }, []);

  const handleSwapArtifact = useCallback(
    (id: string, variant: ArtifactVariant) => {
      viewportRef.current?.swapArtifactVariant(id, variant);
      setExhibits((prev) => {
        const next = prev.map((item) => {
          if (item.id !== id) return item;
          const isChess = variant === 'chessboard';
          return {
            ...item,
            artifactVariant: variant,
            isPlaceholder: false,
            referenceImageUrl: isChess
              ? assetUrl('/assets/images/IMG_2795_e95a36e2.jpeg')
              : variant === 'xenomorph'
              ? undefined
              : item.referenceImageUrl,
            referenceImageRightUrl: isChess
              ? assetUrl('/assets/images/DSCF9297_84920fec.JPG')
              : variant === 'xenomorph'
              ? undefined
              : item.referenceImageRightUrl,
          };
        });
        persistExhibitPatch(next);
        return next;
      });
      fetch('/api/exhibits/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, artifactVariant: variant, isPlaceholder: false }),
      }).catch(() => {});
    },
    []
  );

  const resolveTargetScreenId = useCallback(
    (explicitId?: string) => {
      if (explicitId) return explicitId;
      const selected = exhibits.find((e) => e.id === selectedExhibitId);
      if (selected?.kind === 'media_screen') return selected.id;
      return mediaPlayerState.activeHeadphoneExhibitId ?? 'screen-media-main';
    },
    [exhibits, selectedExhibitId, mediaPlayerState.activeHeadphoneExhibitId]
  );

  const handleUploadMediaVideo = useCallback(
    async (file: File, screenId?: string) => {
      const targetId = resolveTargetScreenId(screenId);
      setMediaUploadError(null);
      setMediaUploading(true);
      try {
        const res = await fetch('/api/media/video', {
          method: 'POST',
          headers: {
            'Content-Type': file.type || 'application/octet-stream',
            'X-File-Name': encodeURIComponent(file.name),
          },
          body: file,
        });
        if (res.ok) {
          const data = (await res.json()) as { url?: string; fileName?: string };
          if (data.url) {
            viewportRef.current?.loadMediaVideo(
              data.url,
              data.fileName ?? file.name,
              true,
              targetId
            );
            setExhibits((prev) => {
              const next = prev.map((item) =>
                item.id === targetId
                  ? { ...item, customVideoUrl: data.url, isPlaceholder: false }
                  : item
              );
              persistExhibitPatch(next);
              return next;
            });
            setMediaUploading(false);
            return;
          }
        }
        const blobUrl = URL.createObjectURL(file);
        viewportRef.current?.loadMediaVideo(blobUrl, file.name, true, targetId);
        setExhibits((prev) =>
          prev.map((item) =>
            item.id === targetId
              ? { ...item, customVideoUrl: blobUrl, isPlaceholder: false }
              : item
          )
        );
      } catch {
        const blobUrl = URL.createObjectURL(file);
        viewportRef.current?.loadMediaVideo(blobUrl, file.name, true, targetId);
      } finally {
        setMediaUploading(false);
      }
    },
    [resolveTargetScreenId]
  );

  const handleLoadMediaVideoUrl = useCallback(
    (rawUrl: string, screenId?: string) => {
      const targetId = resolveTargetScreenId(screenId);
      const trimmed = rawUrl.trim();
      if (!trimmed) return;
      setMediaUploadError(null);
      viewportRef.current?.loadMediaVideo(trimmed, null, true, targetId);
      setExhibits((prev) => {
        const next = prev.map((item) =>
          item.id === targetId
            ? { ...item, customVideoUrl: trimmed, isPlaceholder: false }
            : item
        );
        persistExhibitPatch(next);
        return next;
      });
      fetch('/api/exhibits/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: targetId,
          customVideoUrl: trimmed,
          isPlaceholder: false,
        }),
      }).catch(() => {});
    },
    [resolveTargetScreenId]
  );

  const handleClearMediaVideo = useCallback(
    (screenId?: string) => {
      const targetId = resolveTargetScreenId(screenId);
      setMediaUploadError(null);
      viewportRef.current?.clearMediaVideo(targetId);
      setExhibits((prev) => {
        const next = prev.map((item) =>
          item.id === targetId
            ? { ...item, customVideoUrl: undefined, isPlaceholder: true }
            : item
        );
        persistExhibitPatch(next);
        return next;
      });
      if (targetId === 'screen-media-main') {
        fetch('/api/media/video', { method: 'DELETE' }).catch(() => {});
      }
    },
    [resolveTargetScreenId]
  );

  const [entryTime, setEntryTime] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [stage, setStage] = useState('Opening the pavilion…');
  const visiting = appMode !== 'landing';
  useEffect(() => {
    if (!visiting) {
      const release = () => {
        setMounted(false);
        setViewportReady(false);
        setStage('Opening the pavilion…');
      };
      if (!viewportReady) { release(); return; }
      const expiry = window.setTimeout(release, 60000);
      return () => clearTimeout(expiry);
    }
    if (viewportReady) return;
    // Give the browser a paint before constructing the synchronous scene.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setMounted(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [visiting, viewportReady]);

  return (
    <main className="relative w-full h-dvh overflow-hidden bg-stone-950">
      <div className="absolute inset-0" inert={!visiting} style={{visibility: visiting ? 'visible' : 'hidden'}}>
          {mounted && <Suspense fallback={null}>
            <MuseumViewport
              ref={viewportRef}
              touchKeys={touchKeys}
              onReady={handleViewportReady}
              onStage={setStage}
              active={visiting}
              entryTime={entryTime}
              startRoom={pendingRoomFocus.current ?? undefined}
              upcoming={appMode === 'guided_walkthrough' ? exhibits[guidedIndex + 1] : undefined}
              navigationMode={navigationMode}
              balancedGlass={balancedGlass}
              lightingPreset={lightingPreset}
              allowExhibitSelection={appMode !== 'guided_walkthrough'}
              onSelectExhibit={handleSelectExhibit}
              onRoomDetected={setActiveRoom}
              onHoverExhibit={setHoveredExhibitId}
              onHoverHeadphone={setHoveredHeadphoneExhibitId}
              onMediaStateChange={setMediaPlayerState}
            />
          </Suspense>}
      </div>
      {appMode === 'landing' ? (
        <LandingPage
          onSelectMode={(mode) => {
            setEntryTime(performance.now());
            pendingRoomFocus.current = mode === 'free_roam' ? 'rotunda' : null;
            if (mode === 'guided_walkthrough') {
              tourPreviousNavigationMode.current = navigationMode;
              setNavigationMode('orbit');
              setGuidedIndex(0);
              setSelectedExhibitId(null);
            } else if (mode === 'artifact_catalog') {
              setNavigationMode('orbit');
            } else {
              setNavigationMode('walk');
              setSelectedExhibitId(null);
            }
            setAppMode(mode);
          }}
          onSelectRoomAndGuide={(roomId) => {
            setEntryTime(performance.now());
            pendingRoomFocus.current = roomId;
            setActiveRoom(roomId);
            setNavigationMode('walk');
            setAppMode('free_roam');
          }}
        />
      ) : (
        <>
          {!viewportReady && (
            <div role="status" aria-live="polite"
              className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-stone-950 bg-cover bg-center text-amber-100"
              style={{ backgroundImage: `linear-gradient(#100d09aa,#100d09ee),url("${assetUrl('/assets/rotunda/cathedral-loading.png')}")` }}>
              <div aria-hidden="true" className="h-9 w-9 rounded-full border-2 border-amber-100/25 border-t-amber-100 motion-safe:animate-spin" />
              <p className="font-display text-3xl">Souare-Gutierrez Pavilion</p>
              <p className="text-xs tracking-wide">{stage}</p>
              <button className="px-4 py-2 text-xs underline" onClick={() => setAppMode('landing')}>Back home</button>
            </div>
          )}
          <MuseumHUD
            touchKeys={touchKeys}
            activeRoom={activeRoom}
            navigationMode={navigationMode}
            lightingPreset={lightingPreset}
            exhibits={exhibits}
            selectedExhibitId={selectedExhibitId}
            hoveredExhibitId={hoveredExhibitId}
            hoveredHeadphoneExhibitId={hoveredHeadphoneExhibitId}
            hudCollapsed={hudCollapsed}
            walkthroughMode={appMode === 'guided_walkthrough'}
            mediaPlayerState={mediaPlayerState}
            mediaUploading={mediaUploading}
            mediaUploadError={mediaUploadError}
            initialCatalogOpen={appMode === 'artifact_catalog'}
            onToggleHud={() => setHudCollapsed((v) => !v)}
            onSelectRoom={handleSelectRoom}
            onChangeNavMode={setNavigationMode}
            balancedGlass={balancedGlass}
            onChangeGlassQuality={changeGlassQuality}
            onChangeLighting={setLightingPreset}
            onSelectExhibit={handleSelectExhibit}
            onSelectCatalogExhibit={handleSelectCatalogExhibit}
            onSwapArtifact={handleSwapArtifact}
            onToggleHeadphones={(id) => viewportRef.current?.toggleHeadphones(id)}
            onDeselectHeadphones={() => viewportRef.current?.deselectHeadphones()}
            onUploadMediaVideo={handleUploadMediaVideo}
            onLoadMediaVideoUrl={handleLoadMediaVideoUrl}
            onClearMediaVideo={handleClearMediaVideo}
            onToggleMediaPlay={(id) => viewportRef.current?.toggleMediaPlay(resolveTargetScreenId(id))}
            onSetMediaMuted={(m, id) => viewportRef.current?.setMediaMuted(m, resolveTargetScreenId(id))}
            onSetMediaVolume={(v, id) => viewportRef.current?.setMediaVolume(v, resolveTargetScreenId(id))}
            onSetMediaLoop={(l, id) => viewportRef.current?.setMediaLoop(l, resolveTargetScreenId(id))}
            onSeekMedia={(t, id) => viewportRef.current?.seekMedia(t, resolveTargetScreenId(id))}
            onReturnToLanding={() => setAppMode('landing')}
          />

          {appMode === 'guided_walkthrough' && (
            <GuidedTourOverlay
              exhibits={exhibits}
              currentIndex={guidedIndex}
              onSelectIndex={setGuidedIndex}
              onExitTour={handleExitTour}
              onReturnToLanding={handleReturnToLanding}
            />
          )}
        </>
      )}
      {viewportReady && (appMode === 'free_roam' || appMode === 'guided_walkthrough') && (
        <ControlsGuide key={appMode} mode={appMode} />
      )}
    </main>
  );
}
