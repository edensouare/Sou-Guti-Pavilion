import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Footprints,
  LayoutGrid,
  CloudMoon,
  Flame,
  Cloud,
  X,
  ArrowLeft,
  ArrowRight,
  Maximize2,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Repeat,
  Upload,
  Trash2,
  Film,
  Headphones,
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

interface MuseumHUDProps {
  activeRoom: RoomId;
  navigationMode: NavigationMode;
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
  lightingPreset,
  exhibits,
  selectedExhibitId,
  hoveredExhibitId,
  hoveredHeadphoneExhibitId,
  hudCollapsed,
  walkthroughMode = false,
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
  const [catalogOpen, setCatalogOpen] = useState(initialCatalogOpen ?? false);
  const [catalogFilter, setCatalogFilter] = useState<RoomId | 'all'>('all');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    alt: string;
    caption?: string;
  } | null>(null);

  const currentRoom = ROOMS.find((r) => r.id === activeRoom) ?? ROOMS[0];
  const selectedExhibit = selectedExhibitId
    ? exhibits.find((e) => e.id === selectedExhibitId) ?? null
    : null;
  const hoveredExhibit = hoveredExhibitId
    ? exhibits.find((e) => e.id === hoveredExhibitId) ?? null
    : null;
  const hoveredHeadphoneExhibit = hoveredHeadphoneExhibitId
    ? exhibits.find((e) => e.id === hoveredHeadphoneExhibitId) ?? null
    : null;
  const activeHeadphoneExhibit = mediaPlayerState.activeHeadphoneExhibitId
    ? exhibits.find((e) => e.id === mediaPlayerState.activeHeadphoneExhibitId) ?? null
    : null;
  const activeScreenStatus =
    (selectedExhibit?.kind === 'media_screen'
      ? mediaPlayerState.screens[selectedExhibit.id]
      : undefined) ?? mediaPlayerState;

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
    return url.replace('/assets/aistudio/', '/assets/images/');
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

  const formatVideoTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Minimal Top-Left Museum Title & Location Readout */}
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

      {/* Catalog Drawer (Left Side, Only When Opened) */}
      {catalogOpen && (
        <aside
          className="pointer-events-auto fixed top-20 left-4 sm:left-5 bottom-28 w-[min(360px,calc(100vw-2rem))] rounded-xl border border-stone-700/80 text-stone-100 shadow-2xl flex flex-col overflow-hidden z-30"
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
            <button
              type="button"
              onClick={() => setCatalogOpen(false)}
              className="p-2 rounded-md text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
              aria-label="Close catalog"
            >
              <X className="w-4 h-4" />
            </button>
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
          className={`pointer-events-auto fixed top-20 right-4 sm:right-5 bottom-28 ${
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

          <div className="flex-1 overflow-y-auto museum-scroll p-4 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-stone-50 leading-tight">
                {selectedExhibit.title}
              </h2>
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

            {/* Video Projection & Wired Headphone Controls */}
            {selectedExhibit.kind === 'media_screen' && (
              <div className="py-3 border-t border-b border-stone-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-stone-200">
                    Projection Video
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleHeadphones(selectedExhibit.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                        mediaPlayerState.activeHeadphoneExhibitId === selectedExhibit.id
                          ? 'bg-emerald-900/70 text-emerald-100 border-emerald-500/70'
                          : 'border-stone-700 text-stone-200 hover:bg-stone-800'
                      }`}
                    >
                      <Headphones className="w-3 h-3" />
                      {mediaPlayerState.activeHeadphoneExhibitId === selectedExhibit.id
                        ? 'Headphones On'
                        : 'Listen on Headphones'}
                    </button>
                    {activeScreenStatus.src && (
                      <button
                        type="button"
                        onClick={() => onClearMediaVideo(selectedExhibit.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-stone-700 text-stone-300 hover:text-stone-100 hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Upload Local Video File */}
                <label className="flex items-center justify-center gap-2 w-full px-3 py-2 text-xs font-medium rounded-md border border-stone-600 bg-stone-900 text-stone-100 hover:bg-stone-800 transition-colors cursor-pointer whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  {mediaUploading ? 'Uploading Video...' : 'Upload Video File'}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    disabled={mediaUploading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        onUploadMediaVideo(file, selectedExhibit.id);
                      }
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>

                {/* Direct Video URL Loader */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (videoUrlInput.trim()) {
                      onLoadMediaVideoUrl(videoUrlInput, selectedExhibit.id);
                      setVideoUrlInput('');
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="url"
                    value={videoUrlInput}
                    onChange={(e) => setVideoUrlInput(e.target.value)}
                    placeholder="Paste direct MP4 or WebM URL"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-md bg-stone-950 border border-stone-700 text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-slate-300"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-medium rounded-md bg-stone-100 text-stone-950 hover:bg-white transition-colors whitespace-nowrap shrink-0"
                  >
                    Load
                  </button>
                </form>

                {(mediaUploadError || activeScreenStatus.error) && (
                  <p className="text-xs text-rose-300 leading-snug">
                    {mediaUploadError || activeScreenStatus.error}
                  </p>
                )}

                {activeScreenStatus.src && (
                  <div className="space-y-2.5 pt-2 border-t border-stone-800/80">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-stone-400">
                      <span className="truncate text-stone-200 font-medium">
                        {activeScreenStatus.fileName || 'Active Video'}
                      </span>
                      {activeScreenStatus.videoWidth > 0 && (
                        <span className="font-mono-tabular shrink-0">
                          {activeScreenStatus.videoWidth} × {activeScreenStatus.videoHeight}
                        </span>
                      )}
                    </div>

                    {/* Timeline Scrub */}
                    <div className="space-y-1">
                      <input
                        type="range"
                        min={0}
                        max={activeScreenStatus.duration || 1}
                        step={0.1}
                        value={Math.min(
                          activeScreenStatus.currentTime,
                          activeScreenStatus.duration || 1
                        )}
                        onChange={(e) =>
                          onSeekMedia(Number(e.target.value), selectedExhibit.id)
                        }
                        aria-label="Video playback position"
                        className="w-full accent-stone-200 cursor-pointer"
                      />
                      <div className="flex justify-between text-[11px] text-stone-400 font-mono-tabular">
                        <span>{formatVideoTime(activeScreenStatus.currentTime)}</span>
                        <span>{formatVideoTime(activeScreenStatus.duration)}</span>
                      </div>
                    </div>

                    {/* Play / Headphone Audio / Loop / Volume Controls */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleMediaPlay(selectedExhibit.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-stone-100 text-stone-950 hover:bg-white transition-colors whitespace-nowrap shrink-0"
                        >
                          {activeScreenStatus.isPlaying ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              Pause
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              Play
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSetMediaMuted(
                              !activeScreenStatus.isMuted,
                              selectedExhibit.id
                            )
                          }
                          className="p-1.5 rounded-md border border-stone-700 text-stone-200 hover:bg-stone-800 transition-colors"
                          aria-label={
                            activeScreenStatus.isMuted ? 'Listen on headphones' : 'Mute headphones'
                          }
                          title={
                            activeScreenStatus.isMuted ? 'Listen on headphones' : 'Mute headphones'
                          }
                        >
                          {activeScreenStatus.isMuted || activeScreenStatus.volume === 0 ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSetMediaLoop(!activeScreenStatus.loop, selectedExhibit.id)
                          }
                          className={`p-1.5 rounded-md border transition-colors ${
                            activeScreenStatus.loop
                              ? 'bg-stone-100 text-stone-950 border-stone-100'
                              : 'border-stone-700 text-stone-300 hover:bg-stone-800'
                          }`}
                          aria-label="Toggle loop playback"
                          title={
                            activeScreenStatus.loop ? 'Loop enabled' : 'Loop disabled'
                          }
                        >
                          <Repeat className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={activeScreenStatus.isMuted ? 0 : activeScreenStatus.volume}
                        onChange={(e) =>
                          onSetMediaVolume(Number(e.target.value), selectedExhibit.id)
                        }
                        aria-label="Headphone volume"
                        className="w-20 accent-stone-200 cursor-pointer"
                      />
                    </div>
                  </div>
                )}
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

            <p className="text-sm text-stone-300 leading-relaxed">
              {selectedExhibit.description}
            </p>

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

      {/* Bottom Dock Container (Centered, Collapsible, Zero Viewport Clutter) */}
      <div className="flex flex-col items-center pb-4 px-3 gap-2">
        {/* Active Wired Headphones Banner */}
        {activeHeadphoneExhibit && (
          <button
            type="button"
            onClick={onDeselectHeadphones}
            className="pointer-events-auto inline-flex items-center rounded-md border border-emerald-600/60 bg-emerald-950/90 px-3.5 py-1.5 text-xs text-emerald-100 shadow-md transition-colors hover:bg-emerald-800/80"
            style={{ backgroundColor: 'rgba(16, 28, 24, 0.92)' }}
          >
            Take Off
          </button>
        )}

        {/* Quiet Hover Readout */}
        {hoveredHeadphoneExhibit && !activeHeadphoneExhibit ? (
          <div
            className="pointer-events-none inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md border border-emerald-500/50 text-xs text-stone-100 shadow-md"
            style={{ backgroundColor: 'rgba(20, 24, 22, 0.92)' }}
          >
            <Headphones className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span className="font-medium">
              Wired Headphones · {hoveredHeadphoneExhibit.title}
            </span>
            <span className="text-emerald-200/90">
              · Click to listen
            </span>
          </div>
        ) : (
          hoveredExhibit &&
          !selectedExhibit && (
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
          )
        )}

        {/* Walk Hint when in Walk mode */}
        {navigationMode === 'walk' && !hudCollapsed && (
          <div
            className="pointer-events-none px-3 py-1 rounded-md border border-stone-700/60 text-[11px] text-stone-300"
            style={{ backgroundColor: 'rgba(22, 20, 18, 0.85)' }}
          >
            WASD or Arrow keys to walk · Drag to look around · Click any work to inspect
          </div>
        )}

        {/* Collapse / Expand Drawer Handle */}
        <div className="pointer-events-auto flex flex-col items-center">
          {!walkthroughMode && (
            <button
              type="button"
              onClick={onToggleHud}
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
            </button>
          )}

          {(!hudCollapsed || walkthroughMode) && (
            <nav
              aria-label="Gallery navigation and controls"
              className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 px-3 py-2 rounded-xl border border-stone-700/80 shadow-2xl max-w-[min(960px,96vw)]"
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

              {/* Navigation Mode: Orbit vs Walk */}
              {!walkthroughMode && (
                <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-900/90 border border-stone-800">
                  <button
                    type="button"
                    onClick={() => onChangeNavMode('orbit')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      navigationMode === 'orbit'
                        ? 'bg-slate-200 text-stone-950'
                        : 'text-stone-300 hover:text-stone-100 hover:bg-stone-800'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    Orbit
                  </button>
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
            <div className="p-2 flex items-center justify-center bg-stone-950 max-h-[calc(92vh-3.5rem)] overflow-auto">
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
