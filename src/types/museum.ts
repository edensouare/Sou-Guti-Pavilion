export type RoomId =
  | 'rotunda'
  | 'east_salon'
  | 'west_vault'
  | 'media_room'
  | 'courtyard';

export type ExhibitKind =
  | 'painting'
  | 'artifact_open'
  | 'artifact_glass'
  | 'media_screen';

export type ArtifactVariant =
  | 'guadalajara_cathedral'
  | 'orchid_mantis'
  | 'strawberry_figurine'
  | 'mobius'
  | 'chalk_heart_stone'
  | 'butterfly_specimen'
  | 'portrait_plaque'
  | 'stele'
  | 'sundial_spire'
  | 'bagel_lump'
  | 'frog_seats'
  | 'demie_poupee'
  | 'chessboard'
  | 'xenomorph';

export type LightingPreset = 'twilight' | 'candlelit' | 'overcast';

export type NavigationMode = 'orbit' | 'walk';

export interface RoomDefinition {
  id: RoomId;
  code: string;
  name: string;
  subtitle: string;
  environment: 'Indoor' | 'Outdoor';
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  walkSpawn: [number, number, number];
  walkLookAt: [number, number, number];
}

export interface ExhibitItem {
  id: string;
  roomId: RoomId;
  kind: ExhibitKind;
  accessionNumber: string;
  title: string;
  artist?: string;
  originLocation: string;
  year: string;
  medium: string;
  dimensions: string;
  description: string;
  isPlaceholder: boolean;
  position: [number, number, number];
  rotationY: number;
  // Wall artwork properties
  artworkSize?: [number, number];
  frameStyle?: 'walnut' | 'bronze' | 'ebony' | 'stone';
  placeholderMotif?: number;
  customImageUrl?: string;
  customVideoUrl?: string;
  easelDisplay?: boolean;
  // 3D artifact properties
  artifactVariant?: ArtifactVariant;
  vitrineSize?: [number, number, number];
  plinthSize?: [number, number, number];
  plinthHeight?: number;
  referenceImageUrl?: string;
  referenceImageRightUrl?: string;
  // Camera framing when inspecting this exhibit
  inspectOffset: [number, number, number];
  inspectLookOffset: [number, number, number];
}

export interface MediaScreenStatus {
  exhibitId: string;
  src: string | null;
  fileName: string | null;
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
  loop: boolean;
  currentTime: number;
  duration: number;
  videoWidth: number;
  videoHeight: number;
  error: string | null;
}

export interface MediaPlayerState extends MediaScreenStatus {
  activeHeadphoneExhibitId: string | null;
  screens: Record<string, MediaScreenStatus>;
}

export const ROOMS: RoomDefinition[] = [
  {
    id: 'rotunda',
    code: 'Gallery I',
    name: 'Gothic Rotunda',
    subtitle: 'Weathered limestone arches, celestial instruments & reliquaries',
    environment: 'Indoor',
    cameraPosition: [0, 3.1, -3.2],
    cameraTarget: [0, 1.8, 6.84],
    walkSpawn: [0, 1.7, -2.4],
    walkLookAt: [0, 1.7, 6.84],
  },
  {
    id: 'east_salon',
    code: 'Gallery II',
    name: 'Crimson Salon',
    subtitle: 'Chiaroscuro canvases, smoked oak & crystalline curiosities',
    environment: 'Indoor',
    cameraPosition: [9.4, 2.7, 4.5],
    cameraTarget: [15.5, 1.9, -0.5],
    walkSpawn: [9.2, 1.7, 0],
    walkLookAt: [14, 1.7, 0],
  },
  {
    id: 'west_vault',
    code: 'Gallery III',
    name: 'Obsidian Vault',
    subtitle: 'Glass-encased relics, porcelain & carved basalt monoliths',
    environment: 'Indoor',
    cameraPosition: [-9.4, 2.7, 4.5],
    cameraTarget: [-15.5, 1.8, -0.4],
    walkSpawn: [-9.2, 1.7, 0],
    walkLookAt: [-14, 1.7, 0],
  },
  {
    id: 'media_room',
    code: 'Gallery IV',
    name: 'Screening Room',
    subtitle: 'Dark Gothic gallery with angled partition wall, back projections & listening headphones',
    environment: 'Indoor',
    cameraPosition: [21.7, 2.22, 2.45],
    cameraTarget: [26.2, 1.82, -0.35],
    walkSpawn: [21.85, 1.7, 0.35],
    walkLookAt: [25.1, 1.8, -0.8],
  },
  {
    id: 'courtyard',
    code: 'Space V',
    name: 'Nocturne Cloister',
    subtitle: 'Gothic rose garden, weeping willows, reflecting pool & conservatory',
    environment: 'Outdoor',
    cameraPosition: [0, 4.4, -7.8],
    cameraTarget: [0, 1.35, -17.5],
    walkSpawn: [0, 1.7, -8.5],
    walkLookAt: [0, 1.7, -16.5],
  },
];

// Single source of truth for all exhibit names, metadata, and descriptions.
// Edit any painting or artifact's `title` and `description` directly in this list.
export const INITIAL_EXHIBITS: ExhibitItem[] = [
  // ================= ROOM 1: GRAND ROTUNDA =================
  {
    id: 'art-astrolabe',
    roomId: 'rotunda',
    kind: 'artifact_open',
    accessionNumber: 'VP-101',
    title: 'Catedral de la Asunción de María Santísima',
    artist: 'Martín Casillas and Manuel Gómez Ibarra',
    originLocation: 'Guadalajara, Jalisco, Mexico · Rotunda Centerpiece',
    year: '1561–1618',
    medium: 'Illuminated cantera sandstone architectural scale model, gilt-bronze finials & stone base',
    dimensions: '104 × 92 × 103 cm',
    description:
      'Architectural scale model of the Catedral de la Asunción de María Santísima (Cathedral of the Assumption of Our Lady) in Guadalajara, Jalisco, capturing its Renaissance portals, semicircular arched pediment, ribbed crossing dome, and twin golden-lit Neo-Gothic pyramidal spires against the beautiful night sky.',
    isPlaceholder: false,
    position: [0, 0, 0],
    rotationY: 0.42,
    artifactVariant: 'guadalajara_cathedral',
    plinthSize: [1.2, 0.95, 1.08],
    plinthHeight: 0.95,
    referenceImageUrl: '/assets/images/IMG_0058_4490604d.JPG',
    inspectOffset: [1.85, 2.05, 2.2],
    inspectLookOffset: [0, 1.48, 0],
  },
  {
    id: 'glass-amphora',
    roomId: 'rotunda',
    kind: 'artifact_glass',
    accessionNumber: 'VP-102',
    title: 'Pink Orchid Mantis in Bloom',
    originLocation: 'Perot Museum of Nature and Science, Dallas, Texas, USA · Botanical Sculpture · Glass Vitrine',
    year: 'Contemporary Installation · January 2026',
    medium: 'Sculpted pearlescent resin, veined Phalaenopsis orchid blossoms, optical glass case',
    dimensions: '108 × 88 × 86 cm',
    description:
      'A sculpted pink orchid mantis (Hymenopus coronatus) poised with raised spiny raptorial forelegs inside a luminous sanctuary of giant pink orchids in an airtight glass vitrine.',
    isPlaceholder: false,
    position: [-4.0, 0, 3.6],
    rotationY: 2.28,
    artifactVariant: 'orchid_mantis',
    plinthHeight: 1.0,
    vitrineSize: [1.16, 1.32, 1.16],
    referenceImageUrl: '/assets/images/Bazaart_B0A47770-F938-46E1-B90A-AAB41BDFA87E_0356a9f9.JPEG',
    inspectOffset: [1.85, 1.92, -1.85],
    inspectLookOffset: [0, 1.56, 0],
  },
  {
    id: 'glass-orrery',
    roomId: 'rotunda',
    kind: 'artifact_glass',
    accessionNumber: 'VP-103',
    title: 'Rivercrest Strawberry Figurine',
    originLocation: 'Orchard Mascot Sculpture · Glass Vitrine',
    year: 'Contemporary Collectible · May 2026',
    medium: 'Polychrome sculpted plush-finish resin, painted felt & ceramic glaze inside glass vitrine',
    dimensions: '62 × 48 × 42 cm',
    description:
      'A cheerful scarlet strawberry figurine topped with a tall green stem hat and white shoulder blossoms, featuring yellow teardrop seeds, wide green-irised eyes, a bright smile, and dual green peace-sign hands.',
    isPlaceholder: false,
    position: [4.0, 0, 3.6],
    rotationY: -2.36,
    artifactVariant: 'strawberry_figurine',
    plinthHeight: 1.0,
    vitrineSize: [0.95, 1.05, 0.95],
    referenceImageUrl: '/assets/images/IMG_2665_4e4c4879.JPG',
    inspectOffset: [-1.65, 1.72, -1.65],
    inspectLookOffset: [0, 1.48, 0],
  },
  {
    id: 'paint-rotunda-s',
    roomId: 'rotunda',
    kind: 'painting',
    accessionNumber: 'VP-104',
    title: 'Golden Hour Courtyard Portrait',
    originLocation: 'Missouri, USA · South Rotunda Wall',
    year: 'Contemporary Photograph · May 2026',
    medium: 'Chromogenic archival print on cotton rag in bronze gallery frame',
    dimensions: '210 × 280 cm',
    description:
      'Sunlit late-afternoon portrait beneath tall oaks, with both subjects framing their faces in their palms as warm golden light filters through the trees.',
    isPlaceholder: false,
    position: [0, 2.65, 6.84],
    rotationY: Math.PI,
    artworkSize: [2.8, 2.1],
    frameStyle: 'bronze',
    placeholderMotif: 0,
    customImageUrl: '/assets/rotunda/paint-rotunda-s.jpg',
    inspectOffset: [0, 2.55, -3.5],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-rotunda-sw',
    roomId: 'rotunda',
    kind: 'painting',
    accessionNumber: 'VP-105',
    title: 'Atelier Mirror Self-Portrait',
    originLocation: 'Rubber Gloves Rehearsal Studio, Denton, Texas, USA · South-West Rotunda Wall',
    year: 'Contemporary Photograph · January 2026',
    medium: 'Chromogenic print of wood-framed mirror portrait in walnut frame',
    dimensions: '208 × 156 cm',
    description:
      'Candid mirror self-portrait framed inside a warm wood-bordered glass reflection along the corridor.',
    isPlaceholder: false,
    position: [-4.2, 2.6, 6.84],
    rotationY: Math.PI,
    artworkSize: [1.56, 2.08],
    frameStyle: 'walnut',
    placeholderMotif: 1,
    customImageUrl: '/assets/rotunda/paint-rotunda-sw.jpg',
    inspectOffset: [0, 2.5, -3.0],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-rotunda-se',
    roomId: 'rotunda',
    kind: 'painting',
    accessionNumber: 'VP-106',
    title: 'Rivercrest Orchard Trio',
    originLocation: 'Fayetteville, Arkansas, USA · South-East Rotunda Wall',
    year: 'Contemporary Photograph · May 2026',
    medium: 'Chromogenic archival print in walnut gallery frame',
    dimensions: '208 × 156 cm',
    description:
      'Pavilion portrait posing beside the Rivercrest Orchard Strawberry Festival mascot with peace signs beneath the timber rafters and bakery sign.',
    isPlaceholder: false,
    position: [4.2, 2.6, 6.84],
    rotationY: Math.PI,
    artworkSize: [1.56, 2.08],
    frameStyle: 'walnut',
    placeholderMotif: 2,
    customImageUrl: '/assets/rotunda/paint-rotunda-se.jpg',
    inspectOffset: [0, 2.5, -3.0],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-rotunda-w',
    roomId: 'rotunda',
    kind: 'painting',
    accessionNumber: 'VP-107',
    title: 'Orange Hood & Red Rosary Selfie',
    originLocation: 'Fayetteville, Arkansas · West Rotunda Wall',
    year: 'Archival Photograph · August 2024',
    medium: 'Color photograph in bronze gallery frame',
    dimensions: '192 × 144 cm',
    description:
      'Thrift store selfie wearing an oversized orange Pochita plush hat, black open-weave knit over a striped cami, red beaded necklaces, and a red rosary cross.',
    isPlaceholder: false,
    position: [-6.83, 2.6, 4.15],
    rotationY: Math.PI / 2,
    artworkSize: [1.44, 1.92],
    frameStyle: 'bronze',
    placeholderMotif: 3,
    customImageUrl: '/assets/aistudio/IMG_8733_68463f0a.jpeg',
    inspectOffset: [2.65, 2.52, 0.95],
    inspectLookOffset: [0, 2.58, 0],
  },

  // ================= ROOM 2: EAST CHROMATIC SALON =================
  {
    id: 'glass-geode',
    roomId: 'east_salon',
    kind: 'artifact_glass',
    accessionNumber: 'VP-202',
    title: 'Chalk Heart Basalt Basin ("J + E")',
    originLocation: 'Terra Studios, Durham, Arkansas · Crimson Salon Vitrine',
    year: 'Contemporary Relic · December 2025 ',
    medium: 'Carved weathered slate stone basin, pastel pink chalk inscription, obsidian & brass cradle',
    dimensions: '88 × 68 × 34 cm',
    description:
      'A weathered dark stone wall bearing natural mineral fissures above a hand-carved oval basin, housing a pastel pink chalk heart encircling the initials "J + E" inside an optical glass vitrine.',
    isPlaceholder: false,
    position: [14.6, 0, 0],
    rotationY: -Math.PI / 2,
    artifactVariant: 'chalk_heart_stone',
    plinthHeight: 0.96,
    vitrineSize: [1.16, 1.34, 1.16],
    referenceImageUrl: '/assets/images/IMG_2787_b5e65e40.jpeg',
    inspectOffset: [-1.95, 1.88, 0.85],
    inspectLookOffset: [0, 1.56, 0],
  },
  {
    id: 'glass-demie-poupee',
    roomId: 'east_salon',
    kind: 'artifact_open',
    accessionNumber: 'VP-207',
    title: 'La Demie-Poupée',
    artist: 'Hans Bellmer',
    originLocation: 'Rachel and Jean-Pierre Lehmann Collection',
    year: 'c. 1971',
    medium: 'Painted wood and fabric on matte basalt plinth',
    dimensions: '78 × 54 × 104 cm',
    description:
      'Articulated half-figure sculpture crafted in painted wood, plaid fabric ribbons, white ribbed sock, and black patent Mary Jane shoe by Hans Bellmer. Part of the Rachel and Jean-Pierre Lehmann Collection.',
    isPlaceholder: false,
    position: [10.4, 0, -3.6],
    rotationY: 0.48,
    artifactVariant: 'demie_poupee',
    plinthHeight: 0.72,
    plinthSize: [1.15, 0.72, 1.45],
    referenceImageUrl: '/assets/images/IMG_6988.jpeg',
    inspectOffset: [1.45, 1.6, 1.55],
    inspectLookOffset: [0, 1.05, 0],
  },
  {
    id: 'paint-east-nara',
    roomId: 'east_salon',
    kind: 'painting',
    accessionNumber: 'VP-208',
    title: 'OH! MY GOD! I MISS YOU.',
    artist: 'Yoshitomo Nara (b. 1959)',
    originLocation: 'Crimson Salon',
    year: '2001',
    medium: 'Acrylic, colored pencil & collage on paper in walnut gallery easel frame',
    dimensions: '194 × 156 cm',
    description:
      'Painting by Yoshitomo Nara depicting a sideways-glancing girl in a mustard-ochre dress against a distressed slate-and-cream collage ground beneath bold hand-painted red lettering reading "OH! MY GOD! I MISS YOU." Presented on a freestanding walnut and basalt gallery easel in the right corner of the Crimson Salon.',
    isPlaceholder: false,
    position: [18.6, 1.6, 4.65],
    rotationY: -2.35,
    artworkSize: [1.56, 1.94],
    frameStyle: 'walnut',
    placeholderMotif: 8,
    customImageUrl: '/assets/aistudio/IMG_7707_cb57a4e2.jpg',
    easelDisplay: true,
    inspectOffset: [-2.1, 1.62, -2.07],
    inspectLookOffset: [0, 1.62, 0],
  },
  {
    id: 'paint-east-n',
    roomId: 'east_salon',
    kind: 'painting',
    accessionNumber: 'VP-203',
    title: 'Subterranean Cavern Portrait',
    originLocation: 'Onyx Cave, Eureka Springs, Arkansas · East Salon North',
    year: 'Contemporary Photograph · May 2026',
    medium: 'Chromogenic wide-format print in ebony gallery frame',
    dimensions: '198 × 352 cm',
    description:
      'Wide-format flash portrait beneath illuminated amber stalactites and limestone drapery inside an underground cavern.',
    isPlaceholder: false,
    position: [14.0, 2.6, -6.84],
    rotationY: 0,
    artworkSize: [3.52, 1.98],
    frameStyle: 'ebony',
    placeholderMotif: 3,
    customImageUrl: '/assets/crimson/paint-east-n.jpg',
    inspectOffset: [0, 2.5, 3.8],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-east-s',
    roomId: 'east_salon',
    kind: 'painting',
    accessionNumber: 'VP-204',
    title: 'Michael Chen & Hirohiko Araki & Eden Souare',
    artist: 'Michael Chen',
    originLocation: 'Illustration on Paper · East Salon South',
    year: 'Contemporary Drawing · December 2025',
    medium: 'Ink, fineliner, and watercolor wash in bronze gallery frame',
    dimensions: '230 × 174 cm',
    description:
      'Hand-drawn portrait in a charcoal zip hoodie, light denim, and raised sunglasses resting in locs.',
    isPlaceholder: false,
    position: [14.0, 2.6, 6.84],
    rotationY: Math.PI,
    artworkSize: [1.74, 2.3],
    frameStyle: 'bronze',
    placeholderMotif: 4,
    customImageUrl: '/assets/crimson/paint-east-s.jpg',
    inspectOffset: [0, 2.5, -3.2],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-east-ne',
    roomId: 'east_salon',
    kind: 'painting',
    accessionNumber: 'VP-205',
    title: 'RetroGraphy Four-Frame Strip',
    originLocation: 'RetroGraphy Photobooth, New York City, USA · East Wall North',
    year: 'Contemporary Archival Print · August 2026',
    medium: 'Four-panel silver-toned photobooth sheet in ebony frame',
    dimensions: '220 × 148 cm',
    description:
      'Four-frame RetroGraphy studio strip capturing candid, affectionate, and playful poses against a dark pleated curtain.',
    isPlaceholder: false,
    position: [20.84, 2.55, -3.4],
    rotationY: -Math.PI / 2,
    artworkSize: [1.48, 2.2],
    frameStyle: 'ebony',
    placeholderMotif: 5,
    customImageUrl: '/assets/crimson/paint-east-ne.jpg',
    inspectOffset: [-3.1, 2.5, 0],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-east-se',
    roomId: 'east_salon',
    kind: 'painting',
    accessionNumber: 'VP-206',
    title: 'Rooftop Polaroid at Dusk',
    originLocation: 'Guadalajara, Jalisco, Mexico · East Wall South',
    year: 'Contemporary Instant Print · January 2026',
    medium: 'Instant color film photograph in walnut gallery frame',
    dimensions: '220 × 138 cm',
    description:
      'Instant Polaroid print of an embrace on a white rooftop terrace beneath cloudy skies, with a distant stone spire and palm fronds on the horizon.',
    isPlaceholder: false,
    position: [20.84, 2.55, 3.4],
    rotationY: -Math.PI / 2,
    artworkSize: [1.38, 2.2],
    frameStyle: 'walnut',
    placeholderMotif: 6,
    customImageUrl: '/assets/crimson/paint-east-se.jpg',
    inspectOffset: [-3.1, 2.5, 0],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-east-nw',
    roomId: 'east_salon',
    kind: 'painting',
    accessionNumber: 'VP-209',
    title: 'Mirror Portrait in Ornate Frame',
    originLocation: 'Guadalajara, Jalisco, Mexico · North Wall West',
    year: 'January 2026',
    medium: 'Color photograph in ebony gallery frame',
    dimensions: '192 × 144 cm',
    description:
      'Full-length mirror portrait outdoors beside a wrought-iron railing and potted greenery, framed within a vintage ornate silver-and-black carved mirror border.',
    isPlaceholder: false,
    position: [9.7, 2.55, -6.84],
    rotationY: 0,
    artworkSize: [1.44, 1.92],
    frameStyle: 'ebony',
    placeholderMotif: 9,
    customImageUrl: '/assets/aistudio/IMG_9998_c00bf221.JPG',
    inspectOffset: [-0.85, 2.5, 2.6],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-east-n-right',
    roomId: 'east_salon',
    kind: 'painting',
    accessionNumber: 'VP-210',
    title: 'Night Parking Lot Portrait',
    originLocation: 'Richardson, Texas, USA · North Wall East',
    year: 'February 2026',
    medium: 'Color flash photograph in ebony gallery frame',
    dimensions: '192 × 144 cm',
    description:
      'Close nighttime flash selfie taken in an illuminated parking lot, framed in matching collars.',
    isPlaceholder: false,
    position: [18.3, 2.55, -6.84],
    rotationY: 0,
    artworkSize: [1.44, 1.92],
    frameStyle: 'ebony',
    placeholderMotif: 10,
    customImageUrl: '/assets/aistudio/IMG_0871_8be11beb.JPEG',
    inspectOffset: [0, 2.5, 3.1],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-east-sw',
    roomId: 'east_salon',
    kind: 'painting',
    accessionNumber: 'VP-211',
    title: 'High-Angle Close Portrait',
    originLocation: 'Fayetteville, Arkansas, USA · South Wall West',
    year: 'December 2025',
    medium: 'Color photograph in bronze gallery frame',
    dimensions: '192 × 144 cm',
    description:
      'Intimate high-angle indoor portrait in a black leather jacket and knitwear against warm pale plaster walls.',
    isPlaceholder: false,
    position: [10.2, 2.55, 6.84],
    rotationY: Math.PI,
    artworkSize: [1.44, 1.92],
    frameStyle: 'bronze',
    placeholderMotif: 11,
    customImageUrl: '/assets/aistudio/IMG_2762_746eba29.jpeg',
    inspectOffset: [0, 2.5, -3.1],
    inspectLookOffset: [0, 2.55, 0],
  },

  // ================= ROOM 3: WEST ARTIFACT VAULT =================
  {
    id: 'glass-bust',
    roomId: 'west_vault',
    kind: 'artifact_glass',
    accessionNumber: 'VP-301',
    title: "Photobooth Portrait Plaque",
    originLocation: "The Momentary, Bentonville, Arkansas · Southwest Vault Corner",
    year: 'Contemporary Archival Print · March 2026',
    medium: 'Silver-gelatin photobooth print mounted on beveled bronze & obsidian tabletop plaque inside glass vitrine',
    dimensions: '84 × 58 × 28 cm',
    description:
      "Black-and-white photobooth portrait printed by JR's Printing Press, mounted on a tilted bronze-trimmed tabletop plaque with brass corner studs inside the southwest Obsidian Vault vitrine.",
    isPlaceholder: false,
    position: [-18.0, 0, 3.6],
    rotationY: 2.35,
    artifactVariant: 'portrait_plaque',
    plinthHeight: 0.95,
    vitrineSize: [1.3, 1.15, 1.05],
    referenceImageUrl: '/assets/images/IMG_1340_1a1d9369.JPG',
    inspectOffset: [1.75, 1.78, -1.75],
    inspectLookOffset: [0, 1.48, 0],
  },
  {
    id: 'glass-porcelain',
    roomId: 'west_vault',
    kind: 'artifact_open',
    accessionNumber: 'VP-302',
    title: 'Xenomorph Drone',
    originLocation: 'H.R. Giger Tradition · Obsidian Vault',
    year: 'Contemporary Biomechanical Sculpture',
    medium: 'Full-scale sculpted obsidian & dark metallic composite on matte basalt plinth',
    dimensions: '215 × 100 × 295 cm',
    description:
      'Monumental open-air standing Xenomorph Drone sculpture displayed without glass vitrine encasement, featuring an elongated ribbed cranium, inner pharyngeal jaw, skeletal dorsal spine and ribcage, clawed biomechanical limbs, and an extended sweeping vertebrate tail.',
    isPlaceholder: false,
    position: [-18.0, 0, -3.6],
    rotationY: 0.88,
    artifactVariant: 'xenomorph',
    plinthSize: [1.55, 0.56, 1.85],
    plinthHeight: 0.56,
    inspectOffset: [2.85, 1.95, 2.05],
    inspectLookOffset: [0, 1.68, 0],
  },
  {
    id: 'paint-west-giger',
    roomId: 'west_vault',
    kind: 'painting',
    accessionNumber: 'VP-307',
    title: 'Work No. 345: Biomechanoid Triptych (Vlad Tepes)',
    artist: 'H.R. Giger (1940–2014)',
    originLocation: 'North Obsidian Wall',
    year: '1977',
    medium: 'Airbrush and acrylic on paper mounted on wood in ebony gallery frame',
    dimensions: '280 × 175 cm',
    description:
      'Monumental biomechanoid mural portraying three serene metallic faces emerging from ribbed cervical conduits, skeletal vertebrae, and biometric craniums in H.R. Giger\'s seminal 1977 masterwork.',
    isPlaceholder: false,
    position: [-17.6, 2.55, -6.84],
    rotationY: 0,
    artworkSize: [2.8, 1.75],
    frameStyle: 'ebony',
    placeholderMotif: 7,
    customImageUrl: '/assets/vault/paint-giger.jpg',
    inspectOffset: [0, 2.5, 3.8],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-west-n',
    roomId: 'west_vault',
    kind: 'painting',
    accessionNumber: 'VP-304',
    title: 'Colonnade of Painted Pillars',
    originLocation: 'Foco Tonal Saint Germain, Poncitlán, Mexico · West Vault North',
    year: 'Contemporary Photograph · January 2026',
    medium: 'Color 35mmfilm print in bronze gallery frame',
    dimensions: '180 × 270 cm',
    description:
      'Sunlit courtyard promenade flanked by brightly painted columns, palm trees, and "Entrar Sin Zapatos" banners.',
    isPlaceholder: false,
    position: [-11.4, 2.55, -6.84],
    rotationY: 0,
    artworkSize: [2.7, 1.8],
    frameStyle: 'bronze',
    placeholderMotif: 7,
    customImageUrl: '/assets/vault/paint-west-n.jpg',
    inspectOffset: [0, 2.5, 3.3],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-west-s',
    roomId: 'west_vault',
    kind: 'painting',
    accessionNumber: 'VP-305',
    title: 'Tiki Dinner by Flash (May 5, 2026)',
    originLocation: 'Fayetteville, AR · West Vault South',
    year: 'May 2026',
    medium: 'Direct-flash color print in walnut gallery frame',
    dimensions: '192 × 256 cm',
    description:
      'Timestamped evening dinner portrait beside a white brick wall with plated dishes, wine, and a carved ceramic tiki mug.',
    isPlaceholder: false,
    position: [-14.0, 2.55, 6.84],
    rotationY: Math.PI,
    artworkSize: [2.56, 1.92],
    frameStyle: 'walnut',
    placeholderMotif: 8,
    customImageUrl: '/assets/vault/paint-west-s.jpg',
    inspectOffset: [0, 2.5, -3.3],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-west-w',
    roomId: 'west_vault',
    kind: 'painting',
    accessionNumber: 'VP-306',
    title: 'Illuminated Cross Overlook at Twilight',
    originLocation: 'Southwest Sequoyah, Fayetteville, AR · West Headwall',
    year: 'Contemporary Photograph · December 2025',
    medium: 'Chromogenic twilight print in monumental bronze frame',
    dimensions: '260 × 195 cm',
    description:
      'Silhouette portrait leaning together beneath a radiant hillside cross overlooking city lights fading into the dusk horizon.',
    isPlaceholder: false,
    position: [-20.84, 2.65, 0],
    rotationY: Math.PI / 2,
    artworkSize: [1.95, 2.6],
    frameStyle: 'bronze',
    placeholderMotif: 9,
    customImageUrl: '/assets/vault/paint-west-w.jpg',
    inspectOffset: [3.5, 2.55, 0],
    inspectLookOffset: [0, 2.6, 0],
  },
  {
    id: 'paint-west-en',
    roomId: 'west_vault',
    kind: 'painting',
    accessionNumber: 'VP-308',
    title: 'Face Mask Duo Portrait',
    originLocation: 'Jalisco, Mexico · East Vault North',
    year: 'January 2026',
    medium: 'Color flash photograph in ebony gallery frame',
    dimensions: '192 × 144 cm',
    description:
      'Candid indoor selfie wearing sheet face masks side by side, featuring a Kuromi headband and bold graphic EVOLLLL red tee.',
    isPlaceholder: false,
    position: [-7.17, 2.55, -4.45],
    rotationY: -Math.PI / 2,
    artworkSize: [1.44, 1.92],
    frameStyle: 'ebony',
    placeholderMotif: 10,
    customImageUrl: '/assets/aistudio/IMG_0167_626a68a2.JPG',
    inspectOffset: [-3.1, 2.5, 0],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-west-es',
    roomId: 'west_vault',
    kind: 'painting',
    accessionNumber: 'VP-309',
    title: 'Polaroid on Hybrid Dash at Night',
    originLocation: 'Melissa, Texas · East Vault South',
    year: 'January 2026',
    medium: 'Color night photograph in bronze gallery frame',
    dimensions: '192 × 144 cm',
    description:
      'Instant Polaroid portrait resting beside a green alien-pig miniature figure inside a car parked beneath gas station floodlights.',
    isPlaceholder: false,
    position: [-7.17, 2.55, 4.45],
    rotationY: -Math.PI / 2,
    artworkSize: [1.44, 1.92],
    frameStyle: 'bronze',
    placeholderMotif: 11,
    customImageUrl: '/assets/aistudio/IMG_9382_c0a99c79.JPEG',
    inspectOffset: [-3.1, 2.5, 0],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-west-se',
    roomId: 'west_vault',
    kind: 'painting',
    accessionNumber: 'VP-310',
    title: 'Evening Taco & Soju Table',
    originLocation: 'Jalisco, Mexico · South Vault East',
    year: 'January 2026',
    medium: 'Wide-angle color photograph in walnut gallery frame',
    dimensions: '144 × 192 cm',
    description:
      'Warm indoor family supper spread across a tablecloth with fresh corn tortillas, various types of meat, limes, radishes, hibiscus drinks, and green soju bottles.',
    isPlaceholder: false,
    position: [-9.9, 2.55, 6.84],
    rotationY: Math.PI,
    artworkSize: [1.92, 1.44],
    frameStyle: 'walnut',
    placeholderMotif: 12,
    customImageUrl: '/assets/aistudio/IMG_0191_ff016be8.JPEG',
    inspectOffset: [0, 2.5, -3.1],
    inspectLookOffset: [0, 2.55, 0],
  },
  {
    id: 'paint-west-easel',
    roomId: 'west_vault',
    kind: 'painting',
    accessionNumber: 'VP-311',
    title: 'Autumn Bench beside Blue Clothed Bear',
    originLocation: 'Terra Studios, Durham, Arkansas · Vault Floor Easel',
    year: 'Contemporary Photograph · December 2025',
    medium: 'Digital print in walnut gallery easel frame',
    dimensions: '132 × 176 cm',
    description:
      'Sunlit outdoor portrait seated on a low moss-weathered garden bench beside a painted blue-clothed bear figure surrounded by crisp oak leaves beneath a wide tree trunk, presented on a freestanding walnut and basalt gallery easel.',
    isPlaceholder: false,
    position: [-14.2, 1.42, -4.6],
    rotationY: 0.48,
    artworkSize: [1.76, 1.32],
    frameStyle: 'walnut',
    placeholderMotif: 1,
    customImageUrl: '/assets/aistudio/DSCF9289_66e74c13.JPG',
    easelDisplay: true,
    inspectOffset: [1.13, 1.46, 2.17],
    inspectLookOffset: [0, 1.42, 0],
  },

  // ================= ROOM 4: SCREENING MEDIA ROOM =================
  {
    id: 'screen-media-main',
    roomId: 'media_room',
    kind: 'media_screen',
    accessionNumber: 'VP-501',
    title: 'Screening Room Projection I',
    originLocation: 'Dark Projection Gallery · Angled Middle Partition Wall',
    year: 'Active Loop',
    medium: '9:16 Vertical projection screen with wall-mounted wired listening headphones',
    dimensions: '240 × 135 cm (9:16)',
    description:
      'Vertical projection loop mounted on the angled central partition wall inside the darkened Gothic gallery. Click the wired headphones beside the screen to listen, or click again / walk away to unselect.',
    isPlaceholder: false,
    position: [24.805, 1.84, -1.094],
    rotationY: -Math.PI / 2 + 0.28,
    artworkSize: [1.35, 2.4],
    customVideoUrl: '/assets/aistudio/E757C705-71B5-4945-AAF5-49F4796B697D_20be53f1.mp4',
    inspectOffset: [-2.64, 1.84, 0.76],
    inspectLookOffset: [0, 1.84, 0],
  },
  {
    id: 'screen-media-back-left',
    roomId: 'media_room',
    kind: 'media_screen',
    accessionNumber: 'VP-502',
    title: 'Lakeside Dusk & Mallards',
    originLocation: 'Dark Projection Gallery · Back Wall Left',
    year: 'Active Loop',
    medium: '9:16 Vertical video display with wall-mounted wired listening headphones',
    dimensions: '240 × 135 cm (9:16)',
    description:
      'Repeating lakeside twilight video framed in cobalt ornament on the left bay of the rear gallery wall. Click the wired headphones beside the frame to listen privately.',
    isPlaceholder: false,
    position: [30.6, 1.84, -2.05],
    rotationY: -Math.PI / 2,
    artworkSize: [1.35, 2.4],
    customVideoUrl: '/assets/aistudio/StorySaver.net-jarelyguti-Video-1796176346328_63ba3d28.mp4',
    inspectOffset: [-2.75, 1.84, 0],
    inspectLookOffset: [0, 1.84, 0],
  },
  {
    id: 'screen-media-back-right',
    roomId: 'media_room',
    kind: 'media_screen',
    accessionNumber: 'VP-503',
    title: 'Photobooth Blossoms Edit',
    originLocation: 'Dark Projection Gallery · Back Wall Right',
    year: 'Active Loop',
    medium: '9:16 Vertical video display with wall-mounted wired listening headphones',
    dimensions: '240 × 135 cm (9:16)',
    description:
      'Eight-panel monochrome photobooth collage animated with drifting sakura blossoms on the right bay of the rear gallery wall. Click the wired headphones beside the frame to listen privately.',
    isPlaceholder: false,
    position: [30.6, 1.84, 2.05],
    rotationY: -Math.PI / 2,
    artworkSize: [1.35, 2.4],
    customVideoUrl: '/assets/aistudio/StorySaver.net-jarelyguti-Video-1796176358495_fe025443.mp4',
    inspectOffset: [-2.75, 1.84, 0],
    inspectLookOffset: [0, 1.84, 0],
  },

  // ================= SPACE 5: OUTDOOR SCULPTURE COURTYARD =================
  {
    id: 'art-sundial',
    roomId: 'courtyard',
    kind: 'artifact_open',
    accessionNumber: 'VP-401',
    title: 'Solstice Crescent & Gnomon Spire',
    originLocation: 'Monument · Reflecting Pool',
    year: 'Contemporary Installation',
    medium: 'Weathered Corten steel, brushed brass & granite base',
    dimensions: '420 × 210 × 140 cm',
    description:
      'Monumental outdoor sculpture rising from the courtyard reflecting pool, casting shifting shadows across the water.',
    isPlaceholder: true,
    position: [0, 0, -16.5],
    rotationY: 0.3,
    artifactVariant: 'sundial_spire',
    plinthHeight: 0.45,
    inspectOffset: [3.8, 2.6, 4.4],
    inspectLookOffset: [0, 2.1, 0],
  },
  {
    id: 'glass-bonsai',
    roomId: 'courtyard',
    kind: 'artifact_glass',
    accessionNumber: 'VP-402',
    title: 'The Bagel Lump',
    originLocation: 'Terra Studios, Durham, Arkansas · Outdoor Glass Conservatory',
    year: 'Contemporary Installation',
    medium: 'Hand-carved terracotta resin, warm amber rope light, concrete slab inside glass vitrine',
    dimensions: '88 × 68 × 56 cm',
    description:
      'A fur-carved, bear-like clay sculpture whose round head frames a clean circular void where the face should be—flanked by hollowed eyes, cupped round ears, a smiling button snout below the opening, and a warm amber rope light curving behind its base.',
    isPlaceholder: false,
    position: [-7.2, 0, -14.5],
    rotationY: 0.68,
    artifactVariant: 'bagel_lump',
    plinthHeight: 0.9,
    vitrineSize: [1.15, 1.25, 1.15],
    referenceImageUrl: '/assets/images/100_0178_13d99eda.JPG',
    inspectOffset: [1.85, 1.72, 2.05],
    inspectLookOffset: [0, 1.42, 0],
  },
  {
    id: 'art-cairn',
    roomId: 'courtyard',
    kind: 'artifact_open',
    accessionNumber: 'VP-403',
    title: 'Emerald Frog Seat Statues',
    originLocation: 'Perot Museum of Nature and Science, Dallas, Texas · East Terrace',
    year: 'Contemporary Installation',
    medium: 'Bright green lacquered fiberglass, bronze anchors, mossy turf pad',
    dimensions: '108 × 225 × 235 cm',
    description:
      'A pair of oversized bright green frog statues along the eastern terrace whose wide, smooth-contoured backs and tucked hind thighs double as sculptural outdoor seats.',
    isPlaceholder: false,
    position: [7.0, 0, -14.5],
    rotationY: -0.25,
    artifactVariant: 'frog_seats',
    plinthSize: [2.1, 0.05, 3.4],
    plinthHeight: 0.05,
    referenceImageUrl: '/assets/images/IMG_9398_6106abd5.JPG',
    inspectOffset: [-3.1, 2.2, 3.3],
    inspectLookOffset: [0, 0.65, 0],
  },
  {
    id: 'paint-courtyard-w',
    roomId: 'courtyard',
    kind: 'painting',
    accessionNumber: 'VP-404',
    title: 'Winter Lights & Holiday Minion I',
    originLocation: 'Fayetteville, Arkansas · West Loggia',
    year: 'Contemporary Photograph · December 2025',
    medium: 'Kiln-mounted nocturnal print in carved stone exterior frame',
    dimensions: '192 × 256 cm',
    description:
      'Late-night flash portrait crouching beside a Santa-hatted holiday Minion lawn figure amid fairy lights and evergreens.',
    isPlaceholder: false,
    position: [-7.0, 2.5, -7.24],
    rotationY: Math.PI,
    artworkSize: [2.56, 1.92],
    frameStyle: 'stone',
    placeholderMotif: 1,
    customImageUrl: '/assets/cloister/paint-courtyard-w.jpg',
    inspectOffset: [0, 2.4, -3.5],
    inspectLookOffset: [0, 2.45, 0],
  },
  {
    id: 'paint-courtyard-e',
    roomId: 'courtyard',
    kind: 'painting',
    accessionNumber: 'VP-405',
    title: 'Winter Lights & Holiday Minion II',
    originLocation: 'Fayetteville, Arkansas · East Loggia',
    year: 'Contemporary Photograph · December 2025',
    medium: 'Kiln-mounted nocturnal print in carved stone exterior frame',
    dimensions: '192 × 256 cm',
    description:
      'Companion night flash portrait leaning over the Santa-hatted Minion sculpture with glowing string lights and striped gloves.',
    isPlaceholder: false,
    position: [7.0, 2.5, -7.24],
    rotationY: Math.PI,
    artworkSize: [2.56, 1.92],
    frameStyle: 'stone',
    placeholderMotif: 3,
    customImageUrl: '/assets/cloister/paint-courtyard-e.jpg',
    inspectOffset: [0, 2.4, -3.5],
    inspectLookOffset: [0, 2.45, 0],
  },
  {
    id: 'art-chessboard',
    roomId: 'courtyard',
    kind: 'artifact_open',
    accessionNumber: 'VP-406',
    title: 'Nocturne Staunton Chessboard',
    originLocation: 'Terra Studio, Durham, Arkansas · Marble & Basalt',
    year: 'Contemporary Installation',
    medium: 'Carved ivory marble, honed obsidian basalt, sunken stone court',
    dimensions: '504 × 504 × 98 cm (pieces 50–84 cm)',
    description:
      'Monumental sunken Gothic chess court set behind the Solstice Crescent & Gnomon Spire, accessed via 3-step stone corner staircases descending to a 5-meter marble and slate board at the bottom.',
    isPlaceholder: true,
    position: [0, -0.6, -24.4],
    rotationY: 0,
    artifactVariant: 'chessboard',
    plinthSize: [5.04, 0.14, 5.04],
    referenceImageUrl: '/assets/images/IMG_2795_e95a36e2.jpeg',
    referenceImageRightUrl: '/assets/images/DSCF9297_84920fec.JPG',
    inspectOffset: [4.9, 3.9, 5.0],
    inspectLookOffset: [0, 0.4, 0],
  },
];
