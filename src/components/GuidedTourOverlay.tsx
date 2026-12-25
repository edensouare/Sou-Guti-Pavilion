import { useScrollIndicator } from '../utils/useScrollIndicator';
import { useMobileLayout } from '../utils/mobileOrientation';
import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Home, Maximize2, X } from 'lucide-react';
import guideImage from '../images/curator.png';
import { ExhibitItem, ROOMS } from '../types/museum';
import { assetUrl } from '../utils/assets';

interface GuidedTourOverlayProps {
  exhibits: ExhibitItem[];
  currentIndex: number;
  onSelectIndex: (index: number) => void;
  onExitTour: () => void;
  onReturnToLanding: () => void;
}

const CURATOR_NARRATIONS: Record<string, string> = {
  'art-astrolabe':
    'During our trip to Guadalajara in January, Jay and I had dinner in Jalisco overlooking this historical piece of Guadalajaran architecture. I found it neccessary to bring this miniature rendition into the heart of the rotunda!',
  'glass-amphora':
    'The orchid mantis almost disappears among the blossoms, turning camouflage into a form of display. Notice how the glass vitrine gives the orchid mantis it’s own small world full of one of Jay’s favorite plants.',
  'glass-orrery':
    'The strawberry mascot (Jay calls it a strawberry vape) greets you with bright colors, tiny seeds, and two peace signs. Its playful expression brings a note of everyday joy to the formal gallery.',
  'paint-rotunda-s':
    'Warm light filters through the oak trees as Jay and I frame our faces with our hands. The golden hour makes this sirene moment in Missouri feel suspended in time.',
  'paint-rotunda-sw':
    'A mirror turns a simple portrait into a study of framing and reflection... look for the second border formed by the warm wood around the glass. Jay and I took this mirror-selfie when she came to Texas during the last date of the PVRC Death Race Tour.',
  'paint-rotunda-se':
    'The portrait brings the Rivercrest Strawberry mascot into the gallery once again. Shared gestures and the strawberry festival setting give this image the feel of a sweet, yummy celebration.',
  'paint-rotunda-w':
    'Jay’s orange Pochita hat selfie was taken during our first time hanging out.',
  'glass-geode':
    'Follow the natural fissures toward the carved basin, then find the pink chalk heart and our initials. The work makes a small personal inscription feel precious enough to preserve!',
  'glass-demie-poupee':
    'Hans Bellmer is one of my favorite artists! Jay surprised me with a visit to the New Museum in New York to see this piece for my birthday. Notice how the wooden figure and soft fabric ribbons balance delicacy with unease.',
  'paint-east-nara':
    'The sideways glance and bold red words hold two feelings at once: longing and defiance. Take in how the distressed background keeps the message from feeling polished. This is a portrait of a moment, not a finished product, and it reminds me of the feeling of being in a long-distance relationship.',
  'paint-east-n':
    'Amber stalactites and limestone folds surround this flash portrait in the cave. The underground setting turns a direct photograph into a scene of discovery.',
  'paint-east-s':
    'Jay commissioned Michael to create this art piece of me inspired by the artstyle of one of my favorite mangaka, Hirohiko Araki.',
  'paint-east-ne':
    'Four frames turn a single sitting into a small sequence of changing expressions. The dark curtain keeps your attention on the affectionate shifts between poses.',
  'paint-east-se':
    'This rooftop Polaroid catches an embrace at the edge of dusk. The distant spire and palm fronds place a private moment against a broad horizon.',
  'paint-east-nw':
    'The silver-and-black mirror border echoes the portrait’s reflective setting. Notice how the peek of greenery and iron railing carry the scene beyond the frame.',
  'paint-east-n-right':
    'A flash-lit parking lot becomes an unexpectedly intimate portrait setting.',
  'paint-east-sw':
    'The high viewpoint brings the viewer close to the subject. This is the first selfie Jay and I took together, sent to my sibling. The direct flash and close framing make the moment feel immediate and personal.',
  'glass-bust':
    'This was taken during the "Machine Behind the Art: Inside JR’s Printing Press" art installation at The Momentary in Bentonville, AR. Visitors take a photobooth portrait and leave with a 4.5‑ft × 3‑ft print! Much larger in real life, this small black-and-white rendition is given the weight of a sculptural plaque, turing this miniture version of our keepsake into an object for close looking.',
  'glass-porcelain':
    'H.R. Giger is one of Jay’s favorite artists. The drone’s elongated cranium, ribbed body, and sweeping tail create a silhouette that seems to keep unfolding. Walk around it to see how the skeletal forms connect.',
  'paint-west-giger':
    'Three serene metallic faces emerge from a dense network of ribs and conduits. Look between the figures to see how the repeated forms make the portrait feel continuous.',
  'paint-west-n':
    'Painted columns lead the eye through a sunlit promenade. The banners and palms add a welcoming scale to the grand architecture within the Foco Tonal.',
  'paint-west-s':
    'Direct flash catches a dinner table, plated food, wine, and a carved tiki mug in one bright moment. The timestamp gives this personal moment during our 5 month anniversary the feeling of an entry in a visual diary.',
  'paint-west-w':
    'A hillside cross glows above the city as Jay and I lean together in silhouette. The fading lights draw the eye from their closeness out toward the twilight horizon.',
  'paint-west-en':
    'The matching sheet masks and cute headband make this portrait feel like a shared evening ritual. The direct flash preserves the spontaneity of the moment.',
  'paint-west-es':
    'A Polaroid of me rests beside Jay and I’s alien-pig son on Prius #3’s glowing dashboard. This was taken during one (of several) of Jay’s late-night drives back to Arkansas after visiting me in Texas.',
  'paint-west-se':
    'Tortillas, limes, radishes, hibiscus drinks, and soju spread across a tablecloth. The wide composition turns the meal into a portrait of those gathered around the table.',
  'paint-west-easel':
    'A seated portrait pairs Jay and bear on an autumn bench among fallen oak leaves. The easel presentation makes this outdoor memory feel freshly brought into the room.',
  'screen-media-main':
    'This projection is designed to be watched in motion rather than at a glance. Settle into the dark room, and use the nearby headphones if you would like to listen. Jay made this edit of us for our one month anniversary. My Tamagotchi :3',
  'screen-media-back-left':
    'Mallards cross a lake in the blue light of dusk. Let the repeating movement slow your pace before continuing through the screening room. Shot during a picnic in the park and edited by Jay.',
  'screen-media-back-right':
    'You may notice that this is a video edit of the RetroGraphy Four-Frame Strip. Monochrome photobooth frames meet drifting sakura blossoms in this animated collage. Watch how the moving petals soften the crisp grid of portraits.',
  'art-sundial':
    'The shadows of the large sculpture shift with the light. Imagine the sculpture marking time across the courtyard.',
  'glass-bonsai':
    'The Bagel Lump invites a second look: a carved, fur-like surface surrounds a striking circular opening. Follow the amber rope light as it curves behind the unusual figure.',
  'art-cairn':
    'The smooth backs and tucked hind legs turn a playful animal into part of the courtyard landscape.',
  'paint-courtyard-w':
    'Fairy lights and evergreens surround a crouching portrait beside a Santa-hatted Minion. The flash freezes a lively holiday scene in the winter garden.',
  'paint-courtyard-e':
    'In this companion view, glowing lights frame a second encounter with the holiday Minion.',
  'art-chessboard':
    'Descend into the game court and take in the scale of the marble-and-basalt board. The monumental setting turns a familiar game into a place to explore.',
};

const GuidedTourOverlayComponent: React.FC<GuidedTourOverlayProps> = ({
  exhibits,
  currentIndex,
  onSelectIndex,
  onExitTour,
  onReturnToLanding,
}) => {
  const mobile = useMobileLayout();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const detailsPanelRef = useScrollIndicator<HTMLElement>(mobile, 'y', currentIndex);
  const speechRef = useScrollIndicator<HTMLParagraphElement>(mobile, 'y', currentIndex);
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);
  useEffect(() => {
    detailsPanelRef.current?.scrollTo({ top: 0 });
    speechRef.current?.scrollTo({ top: 0 });
  }, [currentIndex]);

  const currentExhibit = exhibits[currentIndex] ?? exhibits[0];
  if (!currentExhibit) return null;

  const currentRoom = ROOMS.find((room) => room.id === currentExhibit.roomId) ?? ROOMS[0];
  const isPhotographicExhibit =
    currentExhibit.kind === 'painting' ||
    currentExhibit.id === 'glass-bust' ||
    currentExhibit.id === 'glass-orrery';
  const artworkImage = isPhotographicExhibit
    ? undefined
    : currentExhibit.customImageUrl ??
      currentExhibit.referenceImageUrl ??
      currentExhibit.referenceImageRightUrl;
  const curatorNarration =
    CURATOR_NARRATIONS[currentExhibit.id] ?? currentExhibit.description;

  const handlePrev = () => {
    onSelectIndex((currentIndex - 1 + exhibits.length) % exhibits.length);
  };

  const handleNext = () => {
    onSelectIndex((currentIndex + 1) % exhibits.length);
  };

  return (
    <div className="pavilion-tour pointer-events-none fixed inset-0 z-40">
      <header className="pointer-events-auto absolute inset-x-0 top-0 flex items-center justify-between border-b border-white/10 bg-stone-950/55 px-4 py-3 text-stone-100 backdrop-blur-md sm:px-7">
        <div className="flex items-center gap-3">
          <div>
            <p className="text-xs font-semibold text-white">
              Museum walkthrough
            </p>
            <p className="text-[10px] text-stone-300">
              {currentRoom.code} · {currentRoom.name}
            </p>
          </div>
          <span className="ml-1 rounded-full border border-white/15 bg-white/10 px-2 py-1 font-mono-tabular text-[10px] text-stone-200">
            {currentIndex + 1} / {exhibits.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Home"
            onClick={onReturnToLanding}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/25 px-3 py-2 text-[11px] text-stone-200 transition hover:bg-white/10"
          >
            <Home className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Home</span>
          </button>
          <button
            type="button"
            aria-label="Free roam"
            onClick={onExitTour}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/25 px-3 py-2 text-[11px] text-stone-200 transition hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Free roam</span>
          </button>
        </div>
      </header>

      <section
        ref={detailsPanelRef}
        className="tour-details pointer-events-auto museum-scroll absolute left-4 top-[4.5rem] max-h-[45dvh] w-[min(390px,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-white/20 bg-stone-950/75 p-4 text-stone-100 shadow-2xl backdrop-blur-xl sm:bottom-auto sm:left-7 sm:top-1/2 sm:max-h-[min(72dvh,700px)] sm:-translate-y-1/2 sm:p-5"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-200">
            {currentRoom.code} · {currentRoom.name}
          </span>
          <span className="font-mono-tabular text-[10px] text-stone-400">
            {currentExhibit.accessionNumber}
          </span>
        </div>

        {artworkImage ? (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={`Enlarge photo of ${currentExhibit.title}`}
            className="tour-photo group relative mb-4 block w-full overflow-hidden rounded-xl border border-white/15 bg-stone-900 text-left focus:outline-none focus:ring-2 focus:ring-amber-300"
          >
            <img
              src={artworkImage ? assetUrl(artworkImage) : undefined}
              alt={currentExhibit.title}
              className="h-36 w-full object-cover sm:h-48"
            />
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-1.5 bg-gradient-to-t from-black/80 to-transparent px-2 pb-2 pt-6 text-[10px] text-stone-200">
              <Maximize2 className="h-3 w-3" />
              Click photo to enlarge
            </span>
          </button>
        ) : null}

        <h1 className="font-display text-xl font-semibold leading-tight text-white sm:text-2xl">
          {currentExhibit.title}
        </h1>
        <div className="mt-2 space-y-1 text-xs text-stone-300">
          {currentExhibit.artist && (
            <p>
              <span className="font-medium text-stone-100">Artist</span>{' '}
              {currentExhibit.artist}
            </p>
          )}
          <p>
            <span className="font-medium text-stone-100">Origin / Location</span>{' '}
            {currentExhibit.originLocation}
          </p>
          <p>
            <span className="font-medium text-stone-100">Year</span>{' '}
            {currentExhibit.year}
          </p>
        </div>
        <p className="tour-description mt-3 text-xs leading-5 text-stone-200">
          {currentExhibit.description}
        </p>
        <p className="mt-3 border-t border-white/10 pt-3 text-[10px] leading-4 text-stone-400">
          {currentExhibit.medium}
          {currentExhibit.dimensions ? ` · ${currentExhibit.dimensions}` : ''}
        </p>

      </section>

      <aside
        className={mobile ? "tour-guide pointer-events-none absolute bottom-0 right-4 z-30 flex flex-col items-end gap-1 sm:bottom-0 sm:right-6" : `pointer-events-none absolute bottom-4 right-4 flex w-[min(calc(100vw-2rem),360px)] items-end sm:bottom-0 sm:right-0 ${
          currentRoom.id === 'media_room'
            ? 'sm:flex-col sm:gap-3'
            : 'sm:w-[min(60vw,640px)] sm:flex-row sm:justify-end sm:gap-2'
        }`}
      >
        <div
          className={mobile ? "tour-speech museum-scroll pointer-events-auto w-[min(calc(100vw-2rem),340px)] rounded-2xl border border-white/20 bg-stone-950/85 p-4 shadow-2xl backdrop-blur-xl sm:w-[min(30vw,320px)]" : `pointer-events-auto w-full rounded-2xl border border-white/20 bg-stone-950/75 p-4 shadow-xl backdrop-blur-xl sm:w-[min(30vw,300px)] ${
            currentRoom.id === 'media_room'
              ? 'sm:translate-y-[50px]'
              : 'sm:mb-3 sm:shrink-0 sm:translate-x-[78px] sm:-translate-y-20'
          }`}
        >
          <p ref={speechRef} className="text-xs leading-5 text-stone-200">
            {curatorNarration}
          </p>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={handlePrev}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[11px] text-stone-200 transition hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <div
              className="h-1 flex-1 overflow-hidden rounded-full bg-white/10"
              role="progressbar"
              aria-label="Walkthrough progress"
              aria-valuemin={1}
              aria-valuemax={exhibits.length}
              aria-valuenow={currentIndex + 1}
            >
              <div
                className="h-full rounded-full bg-amber-300 transition-[width] duration-500"
                style={{
                  width: `${((currentIndex + 1) / exhibits.length) * 100}%`,
                }}
              />
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-3 py-2 text-[11px] font-medium text-stone-950 transition hover:bg-white"
            >
              Next
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div
          className={mobile ? "tour-portrait pointer-events-auto hidden h-[min(28vh,220px)] w-[min(20vw,200px)] sm:block" : `hidden h-[min(46vh,360px)] w-[min(26vw,270px)] sm:block ${
            currentRoom.id === 'media_room' ? '' : 'shrink-0'
          }`}
        >
          <img
            src={guideImage}
            alt="Your Souare-Gutierrez Pavilion curator"
            className="h-full w-full object-contain object-bottom drop-shadow-[0_8px_24px_rgba(0,0,0,0.75)]"
          />
        </div>
      </aside>

      {lightboxOpen && artworkImage && (
        <div
          data-pavilion-lightbox=""
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative flex max-h-[92vh] max-w-4xl flex-col overflow-hidden rounded-xl border border-stone-700 bg-stone-950 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-800 bg-stone-900/90 px-4 py-2.5 text-stone-200">
              <span className="text-xs font-medium tracking-wide">
                {currentExhibit.title}
              </span>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="rounded p-1 text-stone-400 transition-colors hover:bg-stone-800 hover:text-stone-100"
                aria-label="Close photo preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="museum-scroll flex max-h-[calc(92vh-3.5rem)] items-center justify-center overflow-auto bg-stone-950 p-2">
              <img
                src={artworkImage ? assetUrl(artworkImage) : undefined}
                alt={currentExhibit.title}
                className="max-h-[calc(92vh-4.5rem)] max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const GuidedTourOverlay = React.memo(GuidedTourOverlayComponent);
