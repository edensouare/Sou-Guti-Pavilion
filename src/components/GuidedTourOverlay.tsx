import React, { useState, useEffect } from 'react';
import { ArrowLeft, ArrowRight, X, Compass, Volume2, Home } from 'lucide-react';
import { ExhibitItem, ROOMS } from '../types/museum';

interface GuidedTourOverlayProps {
  exhibits: ExhibitItem[];
  currentIndex: number;
  onSelectIndex: (index: number) => void;
  onExitTour: () => void;
  onReturnToLanding: () => void;
}

export const GuidedTourOverlay: React.FC<GuidedTourOverlayProps> = ({
  exhibits,
  currentIndex,
  onSelectIndex,
  onExitTour,
  onReturnToLanding,
}) => {
  const [guideAvatarSrc] = useState<string>('/assets/aistudio/IMG_7712_e442da7b.jpg');
  const currentExhibit = exhibits[currentIndex] ?? exhibits[0];
  const currentRoom = ROOMS.find((r) => r.id === currentExhibit?.roomId) ?? ROOMS[0];

  useEffect(() => {
    onSelectIndex(currentIndex);
  }, [currentIndex, onSelectIndex]);

  const handlePrev = () => {
    const nextIdx = (currentIndex - 1 + exhibits.length) % exhibits.length;
    onSelectIndex(nextIdx);
  };

  const handleNext = () => {
    const nextIdx = (currentIndex + 1) % exhibits.length;
    onSelectIndex(nextIdx);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between w-full">
        <div
          className="pointer-events-auto px-4 py-2 rounded-lg border border-stone-700/80 text-stone-100 shadow-xl backdrop-blur-md flex items-center gap-3"
          style={{ backgroundColor: 'rgba(20, 19, 17, 0.92)' }}
        >
          <Compass className="w-4 h-4 text-amber-400" />
          <div>
            <div className="text-xs font-semibold text-amber-200">
              Guided Tour in Progress ({currentIndex + 1} of {exhibits.length})
            </div>
            <div className="text-[11px] text-stone-400">
              {currentRoom.code} · {currentRoom.name}
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onReturnToLanding}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-700 bg-stone-900/90 text-xs font-medium text-stone-200 hover:bg-stone-800 transition-colors shadow-lg"
          >
            <Home className="w-3.5 h-3.5" />
            Home
          </button>
          <button
            type="button"
            onClick={onExitTour}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-700 bg-stone-900/90 text-xs font-medium text-stone-200 hover:bg-stone-800 transition-colors shadow-lg"
          >
            <X className="w-3.5 h-3.5" />
            Free Roam
          </button>
        </div>
      </div>

      {/* Bottom Tour Guide Narration Card */}
      <div className="self-center w-full max-w-3xl pointer-events-auto mb-2">
        <div
          className="rounded-2xl border border-stone-700/90 p-5 shadow-2xl backdrop-blur-md flex flex-col sm:flex-row items-center gap-5 text-stone-100"
          style={{ backgroundColor: 'rgba(18, 17, 15, 0.96)' }}
        >
          {/* Guide Avatar */}
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden border border-stone-700 bg-stone-900 shrink-0 shadow-md">
            <img
              src={guideAvatarSrc}
              alt="Museum Tour Guide Curator"
              className="w-full h-full object-cover object-top"
            />
          </div>

          {/* Narration Content */}
          <div className="flex-1 min-w-0 text-center sm:text-left">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5" /> Curator Narration
              </span>
              <span className="text-xs font-mono-tabular text-stone-400">
                {currentExhibit.accessionNumber}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-stone-50 truncate mb-1">
              {currentExhibit.title}
            </h2>
            <p className="text-xs text-stone-300 line-clamp-2 leading-relaxed mb-3">
              "{currentExhibit.description}"
            </p>

            <div className="flex items-center justify-between pt-2 border-t border-stone-800">
              <button
                type="button"
                onClick={handlePrev}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-stone-700 bg-stone-900 text-xs font-medium text-stone-200 hover:bg-stone-800 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Previous Exhibit
              </button>
              <span className="text-xs font-mono-tabular text-stone-400 hidden sm:inline">
                {currentIndex + 1} / {exhibits.length}
              </span>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-stone-100 text-stone-950 text-xs font-medium hover:bg-white transition-colors"
              >
                Next Exhibit <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
