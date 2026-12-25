import { quality, chooseQuality, presets, limits, setLimit } from '../utils/graphics';
import { useScrollIndicator } from '../utils/useScrollIndicator';
import { useMobileLayout } from '../utils/mobileOrientation';
import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Footprints,
  LayoutGrid,
  CloudMoon,
  Flame,
  Cloud,
  X,
  ArrowLeft,
  ArrowRight,
  Maximize2,
  Film,
} from 'lucide-react';
import {
  ArtifactVariant,
  ExhibitItem,
  LightingPreset,
  MediaPlayerState,
  NavigationMode,
  RoomId,
  ROOMS,
} from '../types/museum';
import { assetUrl } from '../utils/assets';

import { WalkPad, type WalkInput } from './WalkPad';

interface MuseumHUDProps {
  touchKeys: React.RefObject<WalkInput>;
  activeRoom: RoomId;
  navigationMode: NavigationMode;
  balancedGlass: boolean;
  onChangeGlassQuality: (balanced: boolean) => void;
  lightingPreset: LightingPreset;
  exhibits: ExhibitItem[];
  selectedExhibitId: string | null;
  hoveredExhibitId: string | null;
  hoveredHeadphoneExhibitId: string | null;
  hudCollapsed: boolean;
  walkthroughMode?: boolean;
  mediaPlayerState: MediaPlayerState;
  mediaUploading: boolean;
  mediaUploadError: string | null;
  onToggleHud: () => void;
  onSelectRoom: (roomId: RoomId) => void;
  onChangeNavMode: (mode: NavigationMode) => void;
  onChangeLighting: (preset: LightingPreset) => void;
  onSelectExhibit: (id: string | null) => void;
  onSelectCatalogExhibit: (id: string) => void;
  onSwapArtifact: (id: string, variant: ArtifactVariant) => void;
  onToggleHeadphones: (exhibitId: string) => void;
  onDeselectHeadphones: () => void;
  onUploadMediaVideo: (file: File, exhibitId?: string) => void;
  onLoadMediaVideoUrl: (url: string, exhibitId?: string) => void;
  onClearMediaVideo: (exhibitId?: string) => void;
  onToggleMediaPlay: (exhibitId?: string) => void;
  onSetMediaMuted: (muted: boolean, exhibitId?: string) => void;
  onSetMediaVolume: (volume: number, exhibitId?: string) => void;
  onSetMediaLoop: (loop: boolean, exhibitId?: string) => void;
  onSeekMedia: (timeSec: number, exhibitId?: string) => void;
  initialCatalogOpen?: boolean;
  onReturnToLanding?: () => void;
}

const ARTIFACT_OPTIONS: Array<{ value: ArtifactVariant; label: string }> = [
  { value: 'guadalajara_cathedral', label: 'Guadalajara Cathedral' },
  { value: 'orchid_mantis', label: 'Orchid Mantis & Blooms' },
  { value: 'strawberry_figurine', label: 'Strawberry Figurine' },
  { value: 'mobius', label: 'Bronze Ribbon' },
  { value: 'chalk_heart_stone', label: 'Chalk Heart Basin (J + E)' },
  { value: 'butterfly_specimen', label: 'Conservatory Butterfly' },
  { value: 'portrait_plaque', label: 'Portrait Plaque' },
  { value: 'stele', label: 'Basalt Stele' },
  { value: 'frog_seats', label: 'Green Frog Seats' },
  { value: 'bagel_lump', label: 'The Bagel Lump' },
  { value: 'sundial_spire', label: 'Sundial Spire' },
  { value: 'demie_poupee', label: 'La Demie-Poupée' },
  { value: 'chessboard', label: 'Staunton Chessboard' },
  { value: 'xenomorph', label: 'Xenomorph Drone' },
];

const EXHIBIT_REFERENCE_FALLBACKS: Record<
  string,
  { left?: string; right?: string }
> = {
  'art-chessboard': {
    left: '/assets/images/IMG_2795_e95a36e2.jpeg',
    right: '/assets/images/DSCF9297_84920fec.JPG',
  },
  chessboard: {
    left: '/assets/images/IMG_2795_e95a36e2.jpeg',
    right: '/assets/images/DSCF9297_84920fec.JPG',
  },
  'art-astrolabe': {
    left: '/assets/images/IMG_0058_4490604d.JPG',
  },
  guadalajara_cathedral: {
    left: '/assets/images/IMG_0058_4490604d.JPG',
  },
  'glass-amphora': {
    left: '/assets/images/Bazaart_B0A47770-F938-46E1-B90A-AAB41BDFA87E_0356a9f9.JPEG',
  },
  orchid_mantis: {
    left: '/assets/images/Bazaart_B0A47770-F938-46E1-B90A-AAB41BDFA87E_0356a9f9.JPEG',
  },
  'glass-astrolabe': {
    left: '/assets/images/Bazaart_B0A47770-F938-46E1-B90A-AAB41BDFA87E_0356a9f9.JPEG',
  },
  'art-strawberry': {
    left: '/assets/images/IMG_2665_4e4c4879.JPG',
  },
  strawberry_figurine: {
    left: '/assets/images/IMG_2665_4e4c4879.JPG',
  },
  'glass-geode': {
    left: '/assets/images/IMG_2787_b5e65e40.jpeg',
  },
  chalk_heart_stone: {
    left: '/assets/images/IMG_2787_b5e65e40.jpeg',
  },
  'glass-bust': {
    left: '/assets/images/IMG_1340_1a1d9369.JPG',
  },
  portrait_plaque: {
    left: '/assets/images/IMG_1340_1a1d9369.JPG',
  },
  butterfly_specimen: {
    left: '/assets/images/IMG_4019_ac1d93a5.JPEG',
    right: '/assets/images/IMG_6674_b1f78a08.jpeg',
  },
  'glass-bonsai': {
    left: '/assets/images/100_0178_13d99eda.JPG',
  },
  bagel_lump: {
    left: '/assets/images/100_0178_13d99eda.JPG',
  },
  'art-cairn': {
    left: '/assets/images/IMG_9398_6106abd5.JPG',
  },
  frog_seats: {
    left: '/assets/images/IMG_9398_6106abd5.JPG',
  },
};

export const MuseumHUD: React.FC<MuseumHUDProps> = ({
  activeRoom,
  navigationMode,
  balancedGlass,
  onChangeGlassQuality,
  lightingPreset,
  exhibits,
  selectedExhibitId,
  hoveredExhibitId,
  hoveredHeadphoneExhibitId,
  hudCollapsed,
  walkthroughMode = false,
  touchKeys,
  mediaPlayerState,
  mediaUploading,
  mediaUploadError,
  onToggleHud,
  onSelectRoom,
  onChangeNavMode,
  onChangeLighting,
  onSelectExhibit,
  onSelectCatalogExhibit,
  onSwapArtifact,
  onToggleHeadphones,
  onDeselectHeadphones,
  onUploadMediaVideo,
  onLoadMediaVideoUrl,
  onClearMediaVideo,
  onToggleMediaPlay,
  onSetMediaMuted,
  onSetMediaVolume,
  onSetMediaLoop,
  onSeekMedia,
  initialCatalogOpen,
  onReturnToLanding,
}) => {
  const mobile = useMobileLayout();
  const controlsRef = useScrollIndicator<HTMLElement>(mobile && !hudCollapsed, 'y');
  const [catalogOpen, setCatalogOpen] = useState(initialCatalogOpen ?? false);
  const [catalogFilter, setCatalogFilter] = useState<RoomId | 'all'>('all');
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    alt: string;
    caption?: string;
  } | null>(null);

  const currentRoom = ROOMS.find((r) => r.id === activeRoom) ?? ROOMS[0];
  const selectedExhibit = selectedExhibitId
    ? exhibits.find((e) => e.id === selectedExhibitId) ?? null
    : null;
  const selectedScreen = selectedExhibit?.kind === 'media_screen'
    ? mediaPlayerState.screens[selectedExhibit.id]
    : undefined;
  const hoveredExhibit = hoveredExhibitId
    ? exhibits.find((e) => e.id === hoveredExhibitId) ?? null
    : null;
  useEffect(() => {
    if (!lightboxImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxImage(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage]);

  const normalizeRefUrl = (url?: string) => {
    if (!url) return undefined;
    return assetUrl(url);
  };

  const rawLeft =
    selectedExhibit?.referenceImageUrl ||
    (selectedExhibit ? EXHIBIT_REFERENCE_FALLBACKS[selectedExhibit.id]?.left : undefined) ||
    (selectedExhibit?.artifactVariant
      ? EXHIBIT_REFERENCE_FALLBACKS[selectedExhibit.artifactVariant]?.left
      : undefined);

  const rawRight =
    selectedExhibit?.referenceImageRightUrl ||
    (selectedExhibit ? EXHIBIT_REFERENCE_FALLBACKS[selectedExhibit.id]?.right : undefined) ||
    (selectedExhibit?.artifactVariant
      ? EXHIBIT_REFERENCE_FALLBACKS[selectedExhibit.artifactVariant]?.right
      : undefined);

  const showArchivalReferences =
    selectedExhibit?.kind !== 'painting' &&
    selectedExhibit?.id !== 'glass-bust' &&
    selectedExhibit?.id !== 'glass-orrery';
  const refImageLeft = showArchivalReferences ? normalizeRefUrl(rawLeft) : undefined;
  const refImageRight = showArchivalReferences ? normalizeRefUrl(rawRight) : undefined;

  const filteredExhibits =
    catalogFilter === 'all'
      ? exhibits
      : exhibits.filter((e) => e.roomId === catalogFilter);

  const cycleExhibit = (dir: -1 | 1) => {
    if (!selectedExhibit) return;
    const idx = exhibits.findIndex((e) => e.id === selectedExhibit.id);
    if (idx === -1) return;
    const nextIdx = (idx + dir + exhibits.length) % exhibits.length;
    onSelectExhibit(exhibits[nextIdx].id);
  };

  const kindLabel = (kind: ExhibitItem['kind']) => {
    if (kind === 'painting') return 'Wall Artwork';
    if (kind === 'artifact_glass') return 'Glass Vitrine';
    if (kind === 'media_screen') return 'Cinema Screen';
    return '3D Sculpture';
  };

  return (
    <div
      data-walkthrough={walkthroughMode}
      data-index-open={catalogOpen}
      className={`pavilion-hud pointer-events-none fixed inset-0 z-20 flex flex-col ${
        walkthroughMode ? 'justify-end' : 'justify-between'
      }`}
    >
      {/* Minimal Top-Left Museum Title & Location Readout */}
      {!walkthroughMode && (
        <header className="flex items-start justify-between p-4 sm:p-5">
          <div
            className="pointer-events-auto px-4 py-2.5 rounded-lg border border-stone-700/70 text-stone-100 shadow-lg"
            style={{ backgroundColor: 'rgba(22, 20, 18, 0.9)' }}
          >
            <div className="flex items-center gap-3">
              <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-stone-50 whitespace-nowrap">
                Souare-Gutierrez Pavilion
              </h1>
              <span className="h-4 w-px bg-stone-700" aria-hidden="true" />
              <div className="text-xs text-stone-300 flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-medium text-slate-200/90">{currentRoom.code}</span>
                <span aria-hidden="true">·</span>
                <span>{currentRoom.name}</span>
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline text-stone-400">
                  {currentRoom.environment}
                </span>
              </div>
            </div>
          </div>

          {onReturnToLanding && (
            <button
              type="button"
              onClick={onReturnToLanding}
              className="pointer-events-auto px-3.5 py-2.5 rounded-lg border border-stone-700/70 bg-stone-900/90 text-xs font-medium text-stone-200 hover:bg-stone-800 transition-colors shadow-lg flex items-center gap-2"
            >
              Home
            </button>
          )}
        </header>
      )}

      {/* Catalog Drawer (Left Side, Only When Opened) */}
      {catalogOpen && (
        <aside
          className="exhibition-index pointer-events-auto fixed top-20 left-4 sm:left-5 bottom-28 w-[min(360px,calc(100vw-2rem))] rounded-xl border border-stone-700/80 text-stone-100 shadow-2xl flex flex-col overflow-hidden z-30"
          style={{ backgroundColor: 'rgba(20, 19, 17, 0.96)' }}
        >
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-stone-800">
            <div>
              <h2 className="font-display text-xl font-semibold text-stone-50">
                Exhibition Index
              </h2>
              <p className="text-xs text-stone-400">
                {exhibits.length} works across {ROOMS.length} spaces
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 px-3 py-2.5 border-b border-stone-800 overflow-x-auto museum-scroll">
            <button
              type="button"
              onClick={() => setCatalogFilter('all')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                catalogFilter === 'all'
                  ? 'bg-stone-100 text-stone-950'
                  : 'text-stone-300 hover:bg-stone-800'
              }`}
            >
              All ({exhibits.length})
            </button>
            {ROOMS.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => setCatalogFilter(room.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  catalogFilter === room.id
                    ? 'bg-stone-100 text-stone-950'
                    : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                {room.name.split(' ').slice(-1)[0]}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto museum-scroll divide-y divide-stone-800/80">
            {filteredExhibits.map((item) => {
              const isSelected = item.id === selectedExhibitId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (mobile) setCatalogOpen(false);
                    onSelectCatalogExhibit(item.id);
                  }}
                  className={`w-full text-left px-4 py-3 transition-colors hover:bg-stone-800/70 ${
                    isSelected ? 'bg-stone-800/90' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-stone-400 mb-0.5">
                    <span className="font-mono-tabular text-slate-200/80">
                      {item.accessionNumber}
                    </span>
                    <span className="truncate">
                      {kindLabel(item.kind)} · {item.isPlaceholder ? 'Placeholder' : 'Custom'}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-stone-100 truncate">
                    {item.title}
                  </div>
                  <div className="text-xs text-stone-400 truncate mt-0.5">
                    {item.medium}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* Selected Exhibit Curatorial Inspector & Placeholder Customizer (Right Side) */}
      {selectedExhibit && (
        <aside
          className={`exhibit-inspector pointer-events-auto fixed top-20 right-4 sm:right-5 bottom-28 ${
            refImageLeft && refImageRight
              ? 'w-[min(540px,calc(100vw-2rem))]'
              : refImageLeft || refImageRight
              ? 'w-[min(460px,calc(100vw-2rem))]'
              : 'w-[min(390px,calc(100vw-2rem))]'
          } rounded-xl border border-stone-700/80 text-stone-100 shadow-2xl flex flex-col overflow-hidden z-30`}
          style={{ backgroundColor: 'rgba(20, 19, 17, 0.96)' }}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-stone-800">
            <div className="flex items-center gap-2 text-xs text-stone-400">
              <span className="font-mono-tabular text-slate-200/90 font-medium">
                {selectedExhibit.accessionNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span>{kindLabel(selectedExhibit.kind)}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => cycleExhibit(-1)}
                className="p-1.5 rounded-md text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
                title="Previous exhibit"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => cycleExhibit(1)}
                className="p-1.5 rounded-md text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
                title="Next exhibit"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSelectExhibit(null)}
                className="p-1.5 rounded-md text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
                aria-label="Close inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div key={selectedExhibit.id} className="inspector-content flex-1 overflow-y-auto museum-scroll p-4 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-stone-50 leading-tight">
                {selectedExhibit.title}
              </h2>
              <p className="inspector-description mt-2 text-sm text-stone-300 leading-relaxed">
                {selectedExhibit.description}
              </p>
              <div className="mt-2 space-y-1 text-xs text-stone-400">
                {selectedExhibit.artist && (
                  <p>
                    <span className="font-medium text-stone-300">Artist</span>{' '}
                    {selectedExhibit.artist}
                  </p>
                )}
                <p>
                  <span className="font-medium text-stone-300">Origin / Location</span>{' '}
                  {selectedExhibit.originLocation}
                </p>
                <p>
                  <span className="font-medium text-stone-300">Year</span>{' '}
                  {selectedExhibit.year}
                </p>
              </div>
            </div>

            {selectedScreen?.src && activeRoom === 'media_room' && (
              <div>
                <button
                  type="button"
                  className="rounded-md border border-stone-700 bg-stone-900 px-3 py-2 text-sm text-stone-100"
                  onClick={() => onToggleMediaPlay(selectedScreen.exhibitId)}
                >
                  {selectedScreen.isPlaying ? 'Pause video' : 'Play video'}
                </button>
                {selectedScreen.error && <p role="status" className="mt-1 text-xs">{selectedScreen.error}</p>}
              </div>
            )}

            {/* Replacement Controls for 3D Artifacts */}
            {selectedExhibit.kind !== 'painting' &&
              selectedExhibit.kind !== 'media_screen' && (
              <div className="p-3.5 rounded-lg border border-stone-800 bg-stone-900/80 space-y-2">
                <label className="block text-xs font-medium text-stone-200">
                  3D Artifact Form
                </label>
                <select
                  value={selectedExhibit.artifactVariant ?? 'guadalajara_cathedral'}
                  onChange={(e) =>
                    onSwapArtifact(
                      selectedExhibit.id,
                      e.target.value as ArtifactVariant
                    )
                  }
                  className="w-full px-3 py-2 text-xs rounded-md bg-stone-950 border border-stone-700 text-stone-100 focus:outline-none focus:border-slate-300"
                >
                  {ARTIFACT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

                {/* Archival Reference Images */}
                {(refImageLeft || refImageRight) && (
                  <div className="space-y-2 pt-2 border-t border-stone-800/80">
                    <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-stone-400 font-medium">
                      <span>Archival Field Reference</span>
                      <span className="text-[10px] text-stone-400 normal-case flex items-center gap-1">
                        <Maximize2 className="w-3 h-3 text-stone-400" /> Click photo to enlarge
                      </span>
                    </div>

                    {refImageLeft && refImageRight ? (
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              url: refImageLeft,
                              alt: `${selectedExhibit.title} — View 1`,
                              caption: `${selectedExhibit.title} · Pergola & Court (View 1)`,
                            })
                          }
                          className="group relative rounded-lg overflow-hidden border border-stone-700/80 bg-stone-950 aspect-[4/3] focus:outline-none focus:ring-1 focus:ring-slate-300 text-left transition-all hover:border-stone-500 cursor-zoom-in"
                        >
                          <img
                            src={refImageLeft}
                            alt={`${selectedExhibit.title} — View 1`}
                            loading="eager"
                            onError={(e) => {
                              const target = e.currentTarget;
                              if (!target.dataset.tried) {
                                target.dataset.tried = 'true';
                                target.src = '/assets/images/IMG_2795_e95a36e2.jpeg';
                              }
                            }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-x-0 bottom-0 px-2 py-1 bg-gradient-to-t from-black/90 via-black/50 to-transparent text-[10px] text-stone-200 truncate font-medium">
                            {selectedExhibit.id === 'art-chessboard'
                              ? 'Pergola & Court'
                              : 'Archival View 1'}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              url: refImageRight,
                              alt: `${selectedExhibit.title} — View 2`,
                              caption: `${selectedExhibit.title} · Master Pieces (View 2)`,
                            })
                          }
                          className="group relative rounded-lg overflow-hidden border border-stone-700/80 bg-stone-950 aspect-[4/3] focus:outline-none focus:ring-1 focus:ring-slate-300 text-left transition-all hover:border-stone-500 cursor-zoom-in"
                        >
                          <img
                            src={refImageRight}
                            alt={`${selectedExhibit.title} — View 2`}
                            loading="eager"
                            onError={(e) => {
                              const target = e.currentTarget;
                              if (!target.dataset.tried) {
                                target.dataset.tried = 'true';
                                target.src = '/assets/images/DSCF9297_84920fec.JPG';
                              }
                            }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-x-0 bottom-0 px-2 py-1 bg-gradient-to-t from-black/90 via-black/50 to-transparent text-[10px] text-stone-200 truncate font-medium">
                            {selectedExhibit.id === 'art-chessboard'
                              ? 'Master Pieces'
                              : 'Archival View 2'}
                          </div>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxImage({
                            url: (refImageLeft || refImageRight)!,
                            alt: selectedExhibit.title,
                            caption: `${selectedExhibit.title} · Archival Reference`,
                          })
                        }
                        className="group relative w-full rounded-lg overflow-hidden border border-stone-700/80 bg-stone-950 max-h-56 aspect-[16/10] focus:outline-none focus:ring-1 focus:ring-slate-300 block text-left transition-all hover:border-stone-500 cursor-zoom-in"
                      >
                        <img
                          src={(refImageLeft || refImageRight)!}
                          alt={selectedExhibit.title}
                          loading="eager"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-black/90 via-black/50 to-transparent text-[11px] text-stone-200 font-medium">
                          {selectedExhibit.title} · Archival Reference
                        </div>
                      </button>
                    )}
                  </div>
                )}

                <dl className="divide-y divide-stone-800 border-t border-b border-stone-800 text-xs">
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-stone-400 shrink-0">Medium</dt>
                    <dd className="text-stone-200 text-right">
                      {selectedExhibit.medium}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-stone-400 shrink-0">Dimensions</dt>
                    <dd className="text-stone-200 font-mono-tabular text-right">
                      {selectedExhibit.dimensions}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-stone-400 shrink-0">Location</dt>
                    <dd className="text-stone-200 text-right">
                      {ROOMS.find((r) => r.id === selectedExhibit.roomId)?.name}
                    </dd>
                  </div>
                </dl>
          </div>
        </aside>
      )}

      {navigationMode === 'walk' && !walkthroughMode && !catalogOpen && !selectedExhibit && (
        <WalkPad input={touchKeys} />
      )}

      {/* Bottom Dock Container (Centered, Collapsible, Zero Viewport Clutter) */}
      <div className={`gallery-dock flex flex-col items-center px-3 ${mobile ? 'pb-0 gap-1' : 'pb-4 gap-2'}`}>
        {hoveredExhibit && !selectedExhibit && (
            <div
              className="pointer-events-none px-3.5 py-1.5 rounded-md border border-stone-700/70 text-xs text-stone-200 shadow-md"
              style={{ backgroundColor: 'rgba(22, 20, 18, 0.9)' }}
            >
              <span className="font-mono-tabular text-slate-200/90 mr-2">
                {hoveredExhibit.accessionNumber}
              </span>
              <span className="font-medium">{hoveredExhibit.title}</span>
              <span className="text-stone-400 ml-2">· Click to inspect</span>
            </div>
        )}

        {/* Walk Hint when in Walk mode */}
        {navigationMode === 'walk' && !hudCollapsed && (
          <div
            className="keyboard-hint pointer-events-none px-3 py-1 rounded-md border border-stone-700/60 text-[11px] text-stone-300"
            style={{ backgroundColor: 'rgba(22, 20, 18, 0.85)' }}
          >
            WASD or Arrow keys to walk · Drag to look around · Click any work to inspect
          </div>
        )}

        {/* Collapse / Expand Drawer Handle */}
        <div className="pointer-events-auto flex flex-col items-center">
          {(mobile || !walkthroughMode) && <button
            type="button"
            onClick={onToggleHud}
            aria-expanded={!hudCollapsed}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-t-md border border-b-0 border-stone-700/80 text-[11px] font-medium text-stone-300 hover:text-stone-100 transition-colors whitespace-nowrap"
            style={{ backgroundColor: 'rgba(22, 20, 18, 0.92)' }}
          >
            {hudCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Show Controls
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Hide Controls
              </>
            )}
          </button>}

          {(!hudCollapsed || (!mobile && walkthroughMode)) && (
            <nav
              ref={controlsRef}
              aria-label="Gallery navigation and controls"
              className="museum-scroll flex flex-wrap items-center justify-center gap-2 sm:gap-3 px-3 py-2 rounded-xl border border-stone-700/80 shadow-2xl max-w-[min(960px,96vw)]"
              style={{ backgroundColor: 'rgba(22, 20, 18, 0.94)' }}
            >
              {/* Space Presets */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-900/90 border border-stone-800">
                {ROOMS.map((room) => {
                  const active = activeRoom === room.id;
                  const shortLabel =
                    room.id === 'rotunda'
                      ? 'Rotunda'
                      : room.id === 'east_salon'
                      ? 'Crimson'
                      : room.id === 'west_vault'
                      ? 'Vault'
                      : room.id === 'media_room'
                      ? 'Media'
                      : 'Cloister';
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => onSelectRoom(room.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-stone-100 text-stone-950'
                          : 'text-stone-300 hover:text-stone-100 hover:bg-stone-800'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>

              {!walkthroughMode && (
                <span className="hidden sm:block h-5 w-px bg-stone-800" aria-hidden="true" />
              )}

              {!walkthroughMode && (
                <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-900/90 border border-stone-800">
                  <button
                    type="button"
                    onClick={() => onChangeNavMode('walk')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      navigationMode === 'walk'
                        ? 'bg-slate-200 text-stone-950'
                        : 'text-stone-300 hover:text-stone-100 hover:bg-stone-800'
                    }`}
                  >
                    <Footprints className="w-3.5 h-3.5" />
                    Walk
                  </button>
                </div>
              )}

              {!walkthroughMode && (
                <span className="hidden sm:block h-5 w-px bg-stone-800" aria-hidden="true" />
              )}

              <select aria-label="Graphics quality" defaultValue={quality}
                className="max-w-32 rounded-lg border border-stone-700 bg-stone-900 p-2 text-xs text-stone-100"
                onChange={event => {
                  const next = presets.find(p => p === event.currentTarget.value);
                  if (next) chooseQuality(next);
                  event.currentTarget.blur();
                }}>
                {presets.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
              <div className="grid gap-1 text-xs text-stone-200">
                <label className="flex items-center gap-2">
                  <input type="checkbox" defaultChecked={limits.capFrames}
                    onChange={event => setLimit('capFrames', event.currentTarget.checked)} />
                  Limit to 30 FPS
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" defaultChecked={limits.noShadows}
                    onChange={event => setLimit('noShadows', event.currentTarget.checked)} />
                  Disable shadows
                </label>
              </div>
              {/* Lighting Presets */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-900/90 border border-stone-800">
                <button
                  type="button"
                  onClick={() => onChangeLighting('twilight')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    lightingPreset === 'twilight'
                      ? 'bg-stone-100 text-stone-950'
                      : 'text-stone-300 hover:text-stone-100 hover:bg-stone-800'
                  }`}
                >
                  <CloudMoon className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Twilight</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLighting('candlelit')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    lightingPreset === 'candlelit'
                      ? 'bg-stone-100 text-stone-950'
                      : 'text-stone-300 hover:text-stone-100 hover:bg-stone-800'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Candlelit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLighting('overcast')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    lightingPreset === 'overcast'
                      ? 'bg-stone-100 text-stone-950'
                      : 'text-stone-300 hover:text-stone-100 hover:bg-stone-800'
                  }`}
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Overcast</span>
                </button>
              </div>

              {!walkthroughMode && activeRoom === 'media_room' && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectExhibit(
                      selectedExhibit?.kind === 'media_screen'
                        ? null
                        : mediaPlayerState.activeHeadphoneExhibitId ??
                            'screen-media-main'
                    )
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    selectedExhibit?.kind === 'media_screen'
                      ? 'bg-stone-100 text-stone-950 border-stone-100'
                      : 'bg-stone-900/90 text-stone-200 border-stone-700 hover:bg-stone-800'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  Screen
                </button>
              )}

              {/* Catalog Index Button */}
              {!walkthroughMode && (
                <button
                  type="button"
                  aria-expanded={catalogOpen}
                  onClick={() => setCatalogOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    catalogOpen
                      ? 'bg-stone-100 text-stone-950 border-stone-100'
                      : 'bg-stone-900/90 text-stone-200 border-stone-700 hover:bg-stone-800'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Catalog
                </button>
              )}
            </nav>
          )}
        </div>
      </div>
      {/* Photo Lightbox Modal */}
      {lightboxImage && (
        <div
          data-pavilion-lightbox=""
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-4xl max-h-[92vh] rounded-xl overflow-hidden border border-stone-700 bg-stone-950 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-stone-800 bg-stone-900/90 text-stone-200">
              <span className="text-xs font-medium tracking-wide">
                {lightboxImage.caption || lightboxImage.alt}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-1 rounded text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
                aria-label="Close photo preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="museum-scroll p-2 flex items-center justify-center bg-stone-950 max-h-[calc(92vh-3.5rem)] overflow-auto">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.alt}
                className="max-h-[calc(92vh-4.5rem)] max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
