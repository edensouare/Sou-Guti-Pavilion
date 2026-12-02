import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MuseumViewport,
  MuseumViewportHandle,
} from './components/MuseumViewport';
import { MuseumHUD } from './components/MuseumHUD';
import { LandingPage } from './components/LandingPage';
import { GuidedTourOverlay } from './components/GuidedTourOverlay';
import {
  ArtifactVariant,
  ExhibitItem,
  INITIAL_EXHIBITS,
  LightingPreset,
  MediaPlayerState,
  NavigationMode,
  RoomId,
} from './types/museum';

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
      if (
        item.kind === 'painting' &&
        item.customImageUrl?.startsWith('/assets/')
      ) {
        return {
          ...item,
          artifactVariant: safeVariant,
        };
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
  const viewportRef = useRef<MuseumViewportHandle | null>(null);
  const [exhibits, setExhibits] = useState<ExhibitItem[]>(loadSavedExhibits);
  const [activeRoom, setActiveRoom] = useState<RoomId>('rotunda');
  const [navigationMode, setNavigationMode] = useState<NavigationMode>('walk');
  const [lightingPreset, setLightingPreset] =
    useState<LightingPreset>('twilight');
  const [selectedExhibitId, setSelectedExhibitId] = useState<string | null>(
    null
  );
  const [hoveredExhibitId, setHoveredExhibitId] = useState<string | null>(null);
  const [hoveredHeadphoneExhibitId, setHoveredHeadphoneExhibitId] = useState<
    string | null
  >(null);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [appMode, setAppMode] = useState<
    'landing' | 'free_roam' | 'guided_walkthrough' | 'artifact_catalog'
  >('landing');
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

  // Sync any persisted custom artwork images (localStorage + IndexedDB + server) on mount
  useEffect(() => {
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
          if (item.kind === 'painting' && item.customImageUrl?.startsWith('/assets/')) {
            return item;
          }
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
        if (ex.customImageUrl) {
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
    // Only run once after mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const handleSelectRoom = useCallback((roomId: RoomId) => {
    setActiveRoom(roomId);
    setSelectedExhibitId(null);
    viewportRef.current?.focusRoom(roomId);
  }, []);

  const handleSelectExhibit = useCallback(
    (id: string | null) => {
      setSelectedExhibitId(id);
      if (!id) return;
      const target = exhibits.find((e) => e.id === id);
      if (target) {
        viewportRef.current?.focusExhibit(target);
      }
    },
    [exhibits]
  );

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
              ? '/assets/images/IMG_2795_e95a36e2.jpeg'
              : variant === 'xenomorph'
              ? undefined
              : item.referenceImageUrl,
            referenceImageRightUrl: isChess
              ? '/assets/images/DSCF9297_84920fec.JPG'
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

  if (appMode === 'landing') {
    return (
      <LandingPage
        onSelectMode={(mode) => {
          setAppMode(mode);
          if (mode === 'guided_walkthrough') {
            setGuidedIndex(0);
            const first = exhibits[0];
            if (first) {
              viewportRef.current?.focusExhibit(first);
            }
          }
        }}
        onSelectRoomAndGuide={(roomId) => {
          setActiveRoom(roomId);
          setAppMode('free_roam');
          viewportRef.current?.focusRoom(roomId);
        }}
      />
    );
  }

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-stone-950">
      <MuseumViewport
        ref={viewportRef}
        navigationMode={navigationMode}
        lightingPreset={lightingPreset}
        onSelectExhibit={handleSelectExhibit}
        onRoomDetected={setActiveRoom}
        onHoverExhibit={setHoveredExhibitId}
        onHoverHeadphone={setHoveredHeadphoneExhibitId}
        onMediaStateChange={setMediaPlayerState}
      />

      <MuseumHUD
        activeRoom={activeRoom}
        navigationMode={navigationMode}
        lightingPreset={lightingPreset}
        exhibits={exhibits}
        selectedExhibitId={selectedExhibitId}
        hoveredExhibitId={hoveredExhibitId}
        hoveredHeadphoneExhibitId={hoveredHeadphoneExhibitId}
        hudCollapsed={hudCollapsed}
        mediaPlayerState={mediaPlayerState}
        mediaUploading={mediaUploading}
        mediaUploadError={mediaUploadError}
        initialCatalogOpen={appMode === 'artifact_catalog'}
        onToggleHud={() => setHudCollapsed((v) => !v)}
        onSelectRoom={handleSelectRoom}
        onChangeNavMode={setNavigationMode}
        onChangeLighting={setLightingPreset}
        onSelectExhibit={handleSelectExhibit}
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
          onSelectIndex={(idx) => {
            setGuidedIndex(idx);
            const item = exhibits[idx];
            if (item) {
              viewportRef.current?.focusExhibit(item);
            }
          }}
          onExitTour={() => setAppMode('free_roam')}
          onReturnToLanding={() => setAppMode('landing')}
        />
      )}
    </main>
  );
}
