import { useScrollIndicator } from '../utils/useScrollIndicator';
import { useMobileLayout } from '../utils/mobileOrientation';
import React, { useState } from 'react';
import guideImage from '../images/curator.png';
import { RoomId, ROOMS } from '../types/museum';
import { InstallPavilion } from './InstallPavilion';
import { RotundaBackdrop } from './RotundaBackdrop';
import { assetUrl } from '../utils/assets';

interface LandingPageProps {
  onSelectMode: (mode: 'free_roam' | 'guided_walkthrough' | 'artifact_catalog') => void;
  onSelectRoomAndGuide: (roomId: RoomId) => void;
}

const speechLines = [
  'Hello, welcome to the Souare-Gutierrez Pavilion! I’ll be your guide today.',
  'Choose a guided walkthrough and I’ll journey through my year of loving Jay!',
  'Or explore the galleries on your own and follow whatever catches your eye :)',
];

const highlights = [
  {
    title: 'Golden Hour Courtyard Portrait',
    subtitle: 'Archival Photograph · South Rotunda Wall',
    image: assetUrl('/assets/gallery/rotunda-paint-rotunda-s.webp'),
  },
  {
    title: 'Subterranean Cavern Portrait',
    subtitle: 'Archival Photograph · East Salon North',
    image: assetUrl('/assets/gallery/crimson-paint-east-n.webp'),
  },
  {
    title: 'Autumn Bench beside Blue Clothed Bear',
    subtitle: 'Contemporary Photograph · West Vault',
    image: assetUrl('/assets/gallery/photo-DSCF9289_66e74c13.webp'),
    objectPosition: 'center 30%',
  },
];

const exploreOptions = [
  {
    label: 'Walkthrough',
    mode: 'guided_walkthrough' as const,
    image: guideImage,
  },
  {
    label: 'Visit an artifact',
    mode: 'artifact_catalog' as const,
    image: assetUrl('/assets/gallery/vault-paint-giger.webp'),
  },
  {
    label: 'Free roam',
    mode: 'free_roam' as const,
    image: assetUrl('/assets/gallery/cloister-paint-courtyard-e.webp'),
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onSelectMode,
  onSelectRoomAndGuide,
}) => {
  const mobile = useMobileLayout();
  const galleries = useScrollIndicator<HTMLDivElement>(mobile, 'x');
  const [activeSpeechIndex, setActiveSpeechIndex] = useState(0);
  const [activeHighlight, setActiveHighlight] = useState(0);
  const feature = highlights[activeHighlight];

  return (
    <div className="pavilion-landing fixed inset-0 z-30 overflow-hidden bg-stone-950/30 text-white selection:bg-amber-900 selection:text-white">
      <RotundaBackdrop />
      <div
        className="pointer-events-none absolute inset-0 bg-stone-950/35"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-stone-950/35 via-transparent to-stone-950/25"
        aria-hidden="true"
      />

      <header className={mobile ? "absolute inset-x-0 top-0 z-10 flex items-center justify-start px-3 py-2.5 sm:px-5 sm:py-3" : "absolute inset-x-0 top-0 z-10 flex items-center justify-start px-5 py-4 sm:px-8"}>
        <div className={mobile ? "flex items-center gap-2.5 rounded-lg border border-white/15 bg-stone-950/35 px-3 py-1.5 backdrop-blur-md" : "flex items-center gap-2.5 rounded-lg border border-white/15 bg-stone-950/35 px-3 py-2 backdrop-blur-md"}>
          <span className="font-display text-base font-semibold tracking-wide sm:text-lg">
            Souare-Gutierrez Pavilion
          </span>
        </div>
        <InstallPavilion />
      </header>

      <main className="pointer-events-none absolute inset-0">
        <section className={mobile ? "pointer-events-auto museum-scroll absolute left-4 top-[max(4.25rem,calc(50%+1.5rem))] max-h-[calc(100dvh-5.5rem)] w-[calc(100vw-2rem)] -translate-y-1/2 overflow-y-auto rounded-[18px] border border-white/45 bg-stone-500/45 p-3 shadow-2xl shadow-black/40 backdrop-blur-2xl sm:left-[clamp(24px,15vw,190px)] sm:w-[min(44vw,560px)] sm:p-4" : "pointer-events-auto museum-scroll absolute left-4 top-[52%] max-h-[calc(100dvh-92px)] w-[calc(100vw-2rem)] -translate-y-1/2 overflow-y-auto rounded-[18px] border border-white/45 bg-stone-500/45 p-3 shadow-2xl shadow-black/40 backdrop-blur-2xl sm:left-[clamp(24px,15vw,190px)] sm:w-[min(44vw,560px)] sm:p-4"}>
          <div className="featured-work relative h-[clamp(165px,31vh,245px)] overflow-hidden rounded-[14px] border border-white/25 bg-stone-900">
            <img
              src={feature.image}
              alt={feature.title}
              className="h-full w-full object-cover"
              style={{ objectPosition: feature.objectPosition }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/20" />
            <span className="featured-badge absolute left-3 top-3 rounded-full border border-white/20 bg-black/35 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-stone-100 backdrop-blur-md">
              Curator’s pick
            </span>
            <div className="featured-caption absolute inset-x-0 bottom-0 p-4">
              <h1 className="font-display text-xl font-semibold leading-tight text-white sm:text-2xl">
                {feature.title}
              </h1>
              <p className="mt-1 text-[10px] text-stone-200 sm:text-xs">
                {feature.subtitle}
              </p>
            </div>
          </div>

          <div className="featured-choices museum-scroll mt-2 flex gap-1.5 overflow-x-auto px-1 py-1">
            {highlights.map((highlight, index) => (
              <button
                key={highlight.title}
                type="button"
                aria-label={`Show ${highlight.title}`}
                aria-pressed={activeHighlight === index}
                onClick={() => setActiveHighlight(index)}
                className={`h-10 w-14 shrink-0 overflow-hidden rounded-md border transition sm:h-12 sm:w-[4.25rem] ${
                  activeHighlight === index
                    ? 'border-white shadow-[0_0_0_1px_rgba(255,255,255,0.5)]'
                    : 'border-white/20 opacity-65 hover:opacity-100'
                }`}
              >
                <img
                  src={highlight.image}
                  alt=""
                  className="h-full w-full object-cover"
                  style={{ objectPosition: highlight.objectPosition }}
                />
              </button>
            ))}
            {!mobile && <div className="ml-auto flex items-center gap-1.5 pr-1" aria-hidden="true">
              {highlights.map((highlight, index) => (
                <span
                  key={highlight.title}
                  className={`h-1.5 rounded-full transition-all ${
                    activeHighlight === index
                      ? 'w-7 bg-white/90'
                      : 'w-1.5 bg-white/40'
                  }`}
                />
              ))}
            </div>}
          </div>

          <div className="mode-label mb-2 mt-3 px-1 text-[11px] font-semibold text-white/90">
            Choose one
          </div>
          <div className="entry-modes grid grid-cols-3 gap-2">
            {exploreOptions.map(({ label, mode, image }) => (
              <button
                key={mode}
                type="button"
                onClick={() => onSelectMode(mode)}
                className="group relative flex h-[82px] items-end overflow-hidden rounded-xl border border-white/20 bg-stone-900 text-left shadow-lg transition hover:-translate-y-0.5 hover:border-white/60 sm:h-[96px]"
              >
                <img
                  src={image}
                  alt=""
                  className={
                    mode === 'guided_walkthrough'
                      ? 'absolute bottom-0 left-1/2 h-[125%] w-auto max-w-none -translate-x-1/2 object-contain transition duration-500 group-hover:scale-105'
                      : 'absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105'
                  }
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/10" />
                <div className="relative w-full p-2.5 sm:p-3">
                  <span className="block truncate text-[11px] font-semibold text-white sm:text-xs">
                    {label}
                  </span>
                  <span className="hidden truncate text-[9px] text-stone-300 sm:block">
                  </span>
                </div>
              </button>
            ))}
          </div>

          <div ref={galleries} className="gallery-shortcuts museum-scroll mt-3 flex items-center gap-2 overflow-x-auto border-t border-white/20 px-1 pt-2 pb-1">
            <span className="shrink-0 text-[9px] font-medium uppercase tracking-wider text-white/65">
              Galleries
            </span>
            {ROOMS.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => onSelectRoomAndGuide(room.id)}
                className="shrink-0 rounded-full border border-white/20 bg-black/15 px-2 py-1 text-[9px] text-white/80 transition hover:border-white/60 hover:text-white"
              >
                {room.name}
              </button>
            ))}
          </div>
        </section>

        <aside className={mobile ? "landing-guide pointer-events-none absolute bottom-0 right-3 hidden h-[min(44vh,380px)] w-[min(31vw,340px)] flex-col items-end justify-end sm:right-4 md:flex" : "pointer-events-none absolute bottom-0 right-[2vw] hidden h-[min(56vh,480px)] w-[min(31vw,350px)] flex-col items-center justify-end md:flex"}>
          <div className={mobile ? "guide-speech museum-scroll pointer-events-auto absolute bottom-full right-0 z-20 mb-2 w-[min(30vw,320px)] rounded-2xl border border-white/25 bg-stone-800/75 p-4 shadow-2xl backdrop-blur-xl" : "pointer-events-auto absolute bottom-[58%] right-[18%] z-0 w-[min(34vw,340px)] rounded-2xl border border-white/25 bg-stone-800/75 p-4 shadow-2xl backdrop-blur-xl"}>
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/80">
              Welcome to the pavilion
            </div>
            <p className="text-xs leading-relaxed text-white sm:text-sm">
              {speechLines[activeSpeechIndex]}
            </p>
            <div className="mt-2 flex items-center justify-between">
              <span
                aria-live="polite"
                className="text-[10px] text-white/65"
              >
                {activeSpeechIndex + 1}/{speechLines.length}
              </span>
              <button
                type="button"
                aria-label="Next speech line"
                onClick={() =>
                  setActiveSpeechIndex((index) => (index + 1) % speechLines.length)
                }
                className="text-xl font-medium leading-none text-amber-200 transition hover:text-white"
              >
                →
              </button>
            </div>
          </div>

          <div className="guide-portrait pointer-events-none relative z-10 h-full w-full">
            <img
              src={guideImage}
              alt="Your Souare-Gutierrez Pavilion tour guide"
              className="absolute inset-x-0 bottom-0 h-full w-full object-contain object-bottom drop-shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-stone-950/80 to-transparent px-4 pb-4 pt-12">
              <p className="font-display text-lg font-semibold text-white">
                Eden Souare
              </p>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
};
