import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MuseumViewport,
  MuseumViewportHandle,
} from './components/MuseumViewport';
import { MuseumHUD } from './components/MuseumHUD';
import {
  ArtifactVariant,
  ExhibitItem,
  INITIAL_EXHIBITS,
  LightingPreset,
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
  title?: string;
  artistOrOrigin?: string;
  year?: string;
  medium?: string;
  description?: string;
  customImageUrl?: string;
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
        ...patch,
        referenceImageUrl: item.referenceImageUrl,
        referenceImageRightUrl: item.referenceImageRightUrl,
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
        ex.title !== initial.title ||
        ex.artistOrOrigin !== initial.artistOrOrigin ||
        ex.year !== initial.year ||
        ex.medium !== initial.medium ||
        ex.description !== initial.description ||
        ex.customImageUrl !== initial.customImageUrl ||
        ex.artifactVariant !== initial.artifactVariant
      ) {
        map[ex.id] = {
          title: ex.title,
          artistOrOrigin: ex.artistOrOrigin,
          year: ex.year,
          medium: ex.medium,
          description: ex.description,
          customImageUrl: includeImages ? ex.customImageUrl : undefined,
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
  const [hudCollapsed, setHudCollapsed] = useState(false);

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
            ...patch,
            referenceImageUrl:
              initial?.referenceImageUrl ?? item.referenceImageUrl,
            referenceImageRightUrl:
              initial?.referenceImageRightUrl ?? item.referenceImageRightUrl,
            artifactVariant: safeVariant,
            isPlaceholder: patch.customImageUrl
              ? false
              : patch.isPlaceholder ?? item.isPlaceholder,
          };
        });
        persistExhibitPatch(next);
        return next;
      });
    };

    (async () => {
      // Apply baked initial exhibits & any local metadata edits immediately
      const localPatches: Record<string, SavedExhibitPatch> = {};
      for (const ex of exhibits) {
        const initial = INITIAL_EXHIBITS.find((i) => i.id === ex.id);
        if (ex.customImageUrl) {
          vp.updateArtworkImage(ex.id, ex.customImageUrl).catch(() => {});
        }
        if (initial) {
          if (ex.title !== initial.title) {
            localPatches[ex.id] = { ...(localPatches[ex.id] ?? {}), title: ex.title };
          }
          if (ex.artistOrOrigin !== initial.artistOrOrigin) {
            localPatches[ex.id] = {
              ...(localPatches[ex.id] ?? {}),
              artistOrOrigin: ex.artistOrOrigin,
            };
          }
          if (ex.year !== initial.year) {
            localPatches[ex.id] = { ...(localPatches[ex.id] ?? {}), year: ex.year };
          }
          if (ex.medium !== initial.medium) {
            localPatches[ex.id] = { ...(localPatches[ex.id] ?? {}), medium: ex.medium };
          }
          if (ex.description !== initial.description) {
            localPatches[ex.id] = {
              ...(localPatches[ex.id] ?? {}),
              description: ex.description,
            };
          }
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

  const handleUpdateExhibitMeta = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          ExhibitItem,
          'title' | 'artistOrOrigin' | 'year' | 'medium' | 'description'
        >
      >
    ) => {
      setExhibits((prev) => {
        const next = prev.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        );
        persistExhibitPatch(next);
        return next;
      });
      fetch('/api/exhibits/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...patch }),
      }).catch(() => {});
    },
    []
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

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-stone-950">
      <MuseumViewport
        ref={viewportRef}
        navigationMode={navigationMode}
        lightingPreset={lightingPreset}
        onSelectExhibit={handleSelectExhibit}
        onRoomDetected={setActiveRoom}
        onHoverExhibit={setHoveredExhibitId}
      />

      <MuseumHUD
        activeRoom={activeRoom}
        navigationMode={navigationMode}
        lightingPreset={lightingPreset}
        exhibits={exhibits}
        selectedExhibitId={selectedExhibitId}
        hoveredExhibitId={hoveredExhibitId}
        hudCollapsed={hudCollapsed}
        onToggleHud={() => setHudCollapsed((v) => !v)}
        onSelectRoom={handleSelectRoom}
        onChangeNavMode={setNavigationMode}
        onChangeLighting={setLightingPreset}
        onSelectExhibit={handleSelectExhibit}
        onUpdateExhibitMeta={handleUpdateExhibitMeta}
        onSwapArtifact={handleSwapArtifact}
      />
    </main>
  );
}
