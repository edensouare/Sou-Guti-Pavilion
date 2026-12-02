import React, { useEffect, useState } from 'react';
import { Compass, BookOpen, Footprints, Sparkles, Volume2, ArrowRight } from 'lucide-react';
import { RoomId, ROOMS } from '../types/museum';

interface LandingPageProps {
  onSelectMode: (mode: 'free_roam' | 'guided_walkthrough' | 'artifact_catalog') => void;
  onSelectRoomAndGuide: (roomId: RoomId) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onSelectMode,
}) => {
  const [guideAvatarSrc, setGuideAvatarSrc] = useState<string>('/assets/aistudio/IMG_7712_e442da7b.jpg');
  const [isProcessingBg, setIsProcessingBg] = useState(true);
  const [activeSpeechIndex, setActiveSpeechIndex] = useState(0);

  const speechLines = [
    "Hello! Welcome to the Sou-Guti Pavilion & Museum. I am your personal curator and guide.",
    "Would you like me to walk you room-by-room through our curated collection?",
    "You can also browse our complete artifact catalog, or dive straight into Free Roam mode!"
  ];

  // Process tour guide image to remove white/off-white background
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = '/assets/aistudio/IMG_7712_e442da7b.jpg';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setIsProcessingBg(false);
        return;
      }
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      ctx.drawImage(img, 0, 0);

      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;

      // Simple chroma / luminance keying for white / off-white background
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        // If pixel is very bright / near white (background wall)
        if (r > 200 && g > 200 && b > 200 && Math.abs(r - g) < 25 && Math.abs(g - b) < 25) {
          data[i + 3] = 0; // Make transparent
        } else if (r > 185 && g > 185 && b > 185) {
          // Soft edge feathering
          const factor = (255 - Math.max(r, g, b)) / 70;
          data[i + 3] = Math.min(255, Math.max(0, data[i + 3] * factor));
        }
      }

      ctx.putImageData(imgData, 0, 0);
      try {
        const dataUrl = canvas.toDataURL('image/png');
        setGuideAvatarSrc(dataUrl);
      } catch {
        // Fallback to original
      } finally {
        setIsProcessingBg(false);
      }
    };
    img.onerror = () => {
      setIsProcessingBg(false);
    };
  }, []);

  return (
    <div className="relative min-h-screen w-screen overflow-x-hidden bg-stone-950 text-stone-100 flex flex-col justify-between selection:bg-stone-800 selection:text-stone-100">
      {/* Background ambient lighting glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-gradient-to-tr from-amber-950/20 via-stone-900/30 to-slate-900/20 rounded-full blur-3xl opacity-60" />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 sm:px-12 py-6 border-b border-stone-800/80 backdrop-blur-md bg-stone-950/80">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-stone-900 border border-stone-700 flex items-center justify-center text-stone-200">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-stone-50">
              Sou-Guti Pavilion
            </h1>
            <p className="text-xs text-stone-400">Digital Immersive Art Museum & Sanctuary</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectMode('free_roam')}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-stone-100 text-stone-950 hover:bg-white transition-colors shadow-lg flex items-center gap-2"
          >
            <Footprints className="w-4 h-4" />
            Enter Free Roam
          </button>
        </div>
      </header>

      {/* Main Hero & Options Grid */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-12 max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center w-full mb-12">
          
          {/* Tour Guide Persona Card & Speech Bubble */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-start text-center lg:text-left">
            <div className="relative mb-6 group">
              <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-amber-600/30 to-slate-600/30 blur-lg opacity-75 group-hover:opacity-100 transition duration-500" />
              <div className="relative w-48 h-48 sm:w-56 sm:h-56 rounded-2xl overflow-hidden border border-stone-700 bg-stone-900/90 shadow-2xl flex items-center justify-center">
                <img
                  src={guideAvatarSrc}
                  alt="Museum Tour Guide Curator"
                  className={`w-full h-full object-cover object-top transition-all duration-700 ${
                    isProcessingBg ? 'opacity-70 scale-95' : 'opacity-100 scale-100'
                  }`}
                />
                <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-stone-950/90 border border-stone-700 text-[10px] text-emerald-300 font-medium flex items-center gap-1 shadow">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Guide Active
                </div>
              </div>
            </div>

            {/* Speech Bubble */}
            <div className="relative w-full max-w-md rounded-2xl border border-stone-700/80 bg-stone-900/90 p-5 shadow-2xl backdrop-blur-md">
              <div className="absolute -top-2.5 left-8 w-4 h-4 rotate-45 border-t border-l border-stone-700 bg-stone-900" />
              <div className="flex items-start justify-between gap-3 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-200/90 flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5" /> Curator Narration
                </span>
                <span className="text-[11px] text-stone-400 font-mono-tabular">
                  {activeSpeechIndex + 1} / {speechLines.length}
                </span>
              </div>
              <p className="text-sm text-stone-200 leading-relaxed min-h-[4rem]">
                "{speechLines[activeSpeechIndex]}"
              </p>
              <div className="flex items-center justify-between mt-4 pt-3 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setActiveSpeechIndex((prev) => (prev > 0 ? prev - 1 : speechLines.length - 1))}
                  className="text-xs text-stone-400 hover:text-stone-100 transition-colors"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSpeechIndex((prev) => (prev < speechLines.length - 1 ? prev + 1 : 0))}
                  className="inline-flex items-center gap-1 text-xs font-medium text-amber-200 hover:text-white transition-colors"
                >
                  Next quote <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Three Explore Option Cards */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
            
            {/* Option 1: Guided Walkthrough */}
            <button
              type="button"
              onClick={() => onSelectMode('guided_walkthrough')}
              className="group relative rounded-2xl border border-stone-700/80 bg-stone-900/80 p-6 text-left transition-all duration-300 hover:border-amber-500/80 hover:bg-stone-900 shadow-xl flex flex-col justify-between hover:-translate-y-1"
            >
              <div className="absolute top-0 right-0 p-4 text-stone-600 group-hover:text-amber-400 transition-colors">
                <Compass className="w-8 h-8" />
              </div>
              <div>
                <div className="w-10 h-10 rounded-xl bg-amber-950/80 border border-amber-600/40 flex items-center justify-center text-amber-300 mb-4 shadow-inner">
                  <Compass className="w-5 h-5" />
                </div>
                <h2 className="font-display text-lg font-semibold text-stone-50 mb-2 group-hover:text-amber-200 transition-colors">
                  Guided Walkthrough
                </h2>
                <p className="text-xs text-stone-400 leading-relaxed mb-6">
                  Let your tour guide walk you room-by-room, narrating and showcasing each artifact and painting with curated insights.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 text-xs font-medium text-amber-300 group-hover:translate-x-1 transition-transform">
                Start Guided Tour <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>

            {/* Option 2: Artifact Catalog Explorer */}
            <button
              type="button"
              onClick={() => onSelectMode('artifact_catalog')}
              className="group relative rounded-2xl border border-stone-700/80 bg-stone-900/80 p-6 text-left transition-all duration-300 hover:border-blue-500/80 hover:bg-stone-900 shadow-xl flex flex-col justify-between hover:-translate-y-1"
            >
              <div className="absolute top-0 right-0 p-4 text-stone-600 group-hover:text-blue-400 transition-colors">
                <BookOpen className="w-8 h-8" />
              </div>
              <div>
                <div className="w-10 h-10 rounded-xl bg-blue-950/80 border border-blue-600/40 flex items-center justify-center text-blue-300 mb-4 shadow-inner">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h2 className="font-display text-lg font-semibold text-stone-50 mb-2 group-hover:text-blue-200 transition-colors">
                  Artifact Explorer
                </h2>
                <p className="text-xs text-stone-400 leading-relaxed mb-6">
                  Visit any specific artifact or painting in an image-rich visual catalog with detailed stories and field photography.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-300 group-hover:translate-x-1 transition-transform">
                Open Catalog <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>

            {/* Option 3: Free Roam */}
            <button
              type="button"
              onClick={() => onSelectMode('free_roam')}
              className="group relative rounded-2xl border border-stone-700/80 bg-stone-900/80 p-6 text-left transition-all duration-300 hover:border-emerald-500/80 hover:bg-stone-900 shadow-xl flex flex-col justify-between hover:-translate-y-1"
            >
              <div className="absolute top-0 right-0 p-4 text-stone-600 group-hover:text-emerald-400 transition-colors">
                <Footprints className="w-8 h-8" />
              </div>
              <div>
                <div className="w-10 h-10 rounded-xl bg-emerald-950/80 border border-emerald-600/40 flex items-center justify-center text-emerald-300 mb-4 shadow-inner">
                  <Footprints className="w-5 h-5" />
                </div>
                <h2 className="font-display text-lg font-semibold text-stone-50 mb-2 group-hover:text-emerald-200 transition-colors">
                  Free Roam
                </h2>
                <p className="text-xs text-stone-400 leading-relaxed mb-6">
                  Directly enter the 3D museum game mode to explore Gothic rotundas, crimson salons, screening rooms, and cloisters at your own pace.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-300 group-hover:translate-x-1 transition-transform">
                Enter Free Roam <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>

          </div>

        </div>

        {/* Room Quick Jump Pills */}
        <div className="w-full pt-8 border-t border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-xs text-stone-400">Featured Museum Galleries:</span>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {ROOMS.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => {
                  onSelectMode('free_roam');
                }}
                className="px-3 py-1.5 rounded-lg border border-stone-800 bg-stone-900/80 text-xs text-stone-300 hover:text-stone-100 hover:border-stone-700 transition-colors flex items-center gap-1.5"
              >
                <span className="font-mono-tabular text-stone-400">{room.code}</span>
                <span>·</span>
                <span>{room.name}</span>
              </button>
            ))}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-6 px-6 sm:px-12 border-t border-stone-900 text-center text-xs text-stone-500">
        Sou-Guti Pavilion & Museum · Immersive Virtual Gallery & Research Archive
      </footer>
    </div>
  );
};
