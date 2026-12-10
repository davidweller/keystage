import type { DemoTopic } from "@/lib/demo-data";
import type { GeneratedQuestion } from "@/lib/types";

export type MatchUpSubjectFilter =
  | "all"
  | "ks3-maths"
  | "ks3-science"
  | "ks3-english"
  | "ks3-history"
  | "ks3-geography"
  | "ks3-rpe"
  | "ks3-computing";

export type MatchUpYearFilter = "all" | 7 | 8 | 9;
export type MatchUpPlayMode = "memory_pairs" | "domino_chain";

export interface MatchUpPair {
  id: string;
  subjectSlug: Exclude<MatchUpSubjectFilter, "all">;
  topicSlug: string;
  yearGroup: 7 | 8 | 9;
  categoryLabel: string;
  leftText: string;
  rightText: string;
  /** Gentle reinforcement takeaway shown once matched */
  note: string;
}

export interface MemoryCard {
  cardId: string;
  pairId: string;
  side: "left" | "right";
  text: string;
  subjectSlug: Exclude<MatchUpSubjectFilter, "all">;
  categoryLabel: string;
}

export interface DominoTile {
  dominoId: string;
  /** Left half answers the previous pair's prompt */
  leftText: string;
  leftPairId: string;
  leftCategory: string;
  /** Right half poses the next pair's prompt */
  rightText: string;
  rightPairId: string;
  rightCategory: string;
}

export interface MatchUpBoard {
  pairs: MatchUpPair[];
  memoryCards: MemoryCard[];
  starterDomino: DominoTile;
  dominoHand: DominoTile[];
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Curated Match-Up pairs across all 7 TGGS KS3 subjects (Years 7–9):
 * - Maths: Expression ↔ Simplified/Factorised, Fraction ↔ Decimal ↔ %
 * - Science: Quantity ↔ Formula/SI Unit, Organelle ↔ Function
 * - English: Quote ↔ Theme/Technique
 * - History: Event ↔ Year
 * - Geography: Landform ↔ Process
 * - RPE: Key Term ↔ Definition
 * - Computing: Binary ↔ Denary ↔ Hex
 */
export const MATCH_UP_BANK: MatchUpPair[] = [
  // =========================================================================
  // MATHS: Algebra & Fractions/Decimals/Percentages
  // =========================================================================
  {
    id: "mu-math-exp-1",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-algebra-basics",
    yearGroup: 7,
    categoryLabel: "Expand ↔ Factorise",
    leftText: "$3(2x + 4)$",
    rightText: "$6x + 12$",
    note: "Multiply every term inside the bracket by 3.",
  },
  {
    id: "mu-math-exp-2",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-algebra-basics",
    yearGroup: 7,
    categoryLabel: "Collect Like Terms",
    leftText: "$5x + 3y - 2x + y$",
    rightText: "$3x + 4y$",
    note: "Combine x terms (5x − 2x) and y terms (3y + y) separately.",
  },
  {
    id: "mu-math-exp-3",
    subjectSlug: "ks3-maths",
    topicSlug: "y8-maths-algebra-expanding-equations-context",
    yearGroup: 8,
    categoryLabel: "Factorise",
    leftText: "$4x^{2} + 8x$",
    rightText: "$4x(x + 2)$",
    note: "Take out the highest common factor: 4x.",
  },
  {
    id: "mu-math-exp-4",
    subjectSlug: "ks3-maths",
    topicSlug: "y9-maths-quadratics-algebra",
    yearGroup: 9,
    categoryLabel: "Difference of Squares",
    leftText: "$x^{2} - 9$",
    rightText: "$(x + 3)(x - 3)$",
    note: "a² − b² always factorises to (a + b)(a − b).",
  },
  {
    id: "mu-math-fdp-1",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-fractions-decimals-percentages",
    yearGroup: 7,
    categoryLabel: "FDP",
    leftText: "$\\frac{3}{8}$",
    rightText: "0.375 (37.5%)",
    note: "1/8 is 0.125, so 3/8 = 3 × 0.125 = 0.375.",
  },
  {
    id: "mu-math-fdp-2",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-fractions-decimals-percentages",
    yearGroup: 7,
    categoryLabel: "FDP",
    leftText: "$\\frac{5}{8}$",
    rightText: "62.5%",
    note: "Half (50%) + an eighth (12.5%) = 62.5%.",
  },
  {
    id: "mu-math-fdp-3",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-fractions-decimals-percentages",
    yearGroup: 7,
    categoryLabel: "FDP",
    leftText: "$\\frac{3}{20}$",
    rightText: "15%",
    note: "Multiply top & bottom by 5 to get 15/100 = 15%.",
  },
  {
    id: "mu-math-fdp-4",
    subjectSlug: "ks3-maths",
    topicSlug: "y8-maths-indices-standard-form",
    yearGroup: 8,
    categoryLabel: "Standard Form",
    leftText: "$4.2 \\times 10^{4}$",
    rightText: "42,000",
    note: "Multiply 4.2 by 10 four times (shift 4 places).",
  },

  // =========================================================================
  // SCIENCE: Quantity ↔ Formula/SI Unit & Organelle ↔ Function
  // =========================================================================
  {
    id: "mu-sci-phys-1",
    subjectSlug: "ks3-science",
    topicSlug: "y7-phys-forces-1",
    yearGroup: 7,
    categoryLabel: "Formula & SI Unit",
    leftText: "Speed",
    rightText: "distance ÷ time (m/s)",
    note: "v = d / t measured in metres per second (m/s).",
  },
  {
    id: "mu-sci-phys-2",
    subjectSlug: "ks3-science",
    topicSlug: "y8-phys-forces-2",
    yearGroup: 8,
    categoryLabel: "Formula & SI Unit",
    leftText: "Pressure",
    rightText: "Force ÷ Area (Pa)",
    note: "1 Pascal (Pa) = 1 N/m².",
  },
  {
    id: "mu-sci-phys-3",
    subjectSlug: "ks3-science",
    topicSlug: "y8-phys-forces-2",
    yearGroup: 8,
    categoryLabel: "Formula & SI Unit",
    leftText: "Moment of a force",
    rightText: "Force × perpendicular distance (Nm)",
    note: "Turning effect measured in newton-metres (Nm).",
  },
  {
    id: "mu-sci-phys-4",
    subjectSlug: "ks3-science",
    topicSlug: "y8-phys-electricity-thermal-2",
    yearGroup: 8,
    categoryLabel: "Formula & SI Unit",
    leftText: "Potential Difference (V)",
    rightText: "Current × Resistance (Volts)",
    note: "Ohm's Law: V = I × R.",
  },
  {
    id: "mu-sci-phys-5",
    subjectSlug: "ks3-science",
    topicSlug: "y8-phys-sound",
    yearGroup: 8,
    categoryLabel: "Formula & SI Unit",
    leftText: "Wave Speed",
    rightText: "Frequency × Wavelength (m/s)",
    note: "v = f × λ (Hz × m = m/s).",
  },
  {
    id: "mu-sci-bio-1",
    subjectSlug: "ks3-science",
    topicSlug: "y7-bio-cells",
    yearGroup: 7,
    categoryLabel: "Organelle ↔ Function",
    leftText: "Mitochondria",
    rightText: "Site of aerobic respiration",
    note: "Releases energy from glucose for cell processes.",
  },
  {
    id: "mu-sci-bio-2",
    subjectSlug: "ks3-science",
    topicSlug: "y9-bio-gcse-cell-biology",
    yearGroup: 9,
    categoryLabel: "Organelle ↔ Function",
    leftText: "Ribosome",
    rightText: "Site of protein synthesis",
    note: "Builds proteins from amino acids.",
  },
  {
    id: "mu-sci-bio-3",
    subjectSlug: "ks3-science",
    topicSlug: "y7-bio-cells",
    yearGroup: 7,
    categoryLabel: "Organelle ↔ Function",
    leftText: "Chloroplast",
    rightText: "Absorbs light for photosynthesis",
    note: "Contains green pigment chlorophyll (plant cells).",
  },
  {
    id: "mu-sci-bio-4",
    subjectSlug: "ks3-science",
    topicSlug: "y7-bio-cells",
    yearGroup: 7,
    categoryLabel: "Organelle ↔ Function",
    leftText: "Cell Membrane",
    rightText: "Controls what enters & leaves the cell",
    note: "Partially permeable boundary around cytoplasm.",
  },
  {
    id: "mu-sci-bio-5",
    subjectSlug: "ks3-science",
    topicSlug: "y7-bio-cells",
    yearGroup: 7,
    categoryLabel: "Organelle ↔ Function",
    leftText: "Permanent Vacuole",
    rightText: "Stores cell sap & keeps plant cell turgid",
    note: "Helps support plant cell structure.",
  },

  // =========================================================================
  // ENGLISH: Quote ↔ Theme / Technique
  // =========================================================================
  {
    id: "mu-eng-1",
    subjectSlug: "ks3-english",
    topicSlug: "y8-eng-the-tempest",
    yearGroup: 8,
    categoryLabel: "Quote ↔ Theme",
    leftText: "“Hell is empty and all the devils are here”",
    rightText: "Chaos & Betrayal (The Tempest)",
    note: "Ferdinand's cry during the storm mirrors the court's treachery.",
  },
  {
    id: "mu-eng-2",
    subjectSlug: "ks3-english",
    topicSlug: "y8-eng-the-tempest",
    yearGroup: 8,
    categoryLabel: "Quote ↔ Theme",
    leftText: "“This island's mine, by Sycorax my mother”",
    rightText: "Colonialism & Power (Caliban)",
    note: "Caliban challenges Prospero's claim to ownership of the island.",
  },
  {
    id: "mu-eng-3",
    subjectSlug: "ks3-english",
    topicSlug: "y9-eng-romeo-and-juliet",
    yearGroup: 9,
    categoryLabel: "Quote ↔ Technique",
    leftText: "“Parting is such sweet sorrow”",
    rightText: "Oxymoron (conflicting emotions)",
    note: "Juxtaposes opposite words to show bittersweet love.",
  },
  {
    id: "mu-eng-4",
    subjectSlug: "ks3-english",
    topicSlug: "y9-eng-romeo-and-juliet",
    yearGroup: 9,
    categoryLabel: "Quote ↔ Technique",
    leftText: "“Juliet is the sun”",
    rightText: "Metaphor (light imagery & devotion)",
    note: "Places Juliet at the centre of Romeo's universe.",
  },
  {
    id: "mu-eng-5",
    subjectSlug: "ks3-english",
    topicSlug: "y7-eng-frankenstein",
    yearGroup: 7,
    categoryLabel: "Quote ↔ Theme",
    leftText: "“I ought to be thy Adam, but I am rather the fallen angel”",
    rightText: "Isolation & Rejection (Frankenstein)",
    note: "Biblical allusion highlighting Victor's abandonment of the Creature.",
  },
  {
    id: "mu-eng-6",
    subjectSlug: "ks3-english",
    topicSlug: "y9-eng-great-gatsby",
    yearGroup: 9,
    categoryLabel: "Quote ↔ Symbol",
    leftText: "The green light at the end of Daisy's dock",
    rightText: "Symbol of the unreachable American Dream",
    note: "Represents Gatsby's longing and illusions about the future.",
  },
  {
    id: "mu-eng-7",
    subjectSlug: "ks3-english",
    topicSlug: "y8-eng-bone-sparrow",
    yearGroup: 8,
    categoryLabel: "Quote ↔ Theme",
    leftText: "Subhi's Night Sea",
    rightText: "Imagination as hope in detention",
    note: "Magic realism softening the harsh reality of the refugee camp.",
  },

  // =========================================================================
  // HISTORY: Event ↔ Year
  // =========================================================================
  {
    id: "mu-hist-1",
    subjectSlug: "ks3-history",
    topicSlug: "y7-hist-skills-medieval-england",
    yearGroup: 7,
    categoryLabel: "Event ↔ Year",
    leftText: "Battle of Hastings",
    rightText: "1066",
    note: "William of Normandy defeated Harold Godwinson.",
  },
  {
    id: "mu-hist-2",
    subjectSlug: "ks3-history",
    topicSlug: "y9-hist-gcse-richard-and-john",
    yearGroup: 9,
    categoryLabel: "Event ↔ Year",
    leftText: "Magna Carta sealed at Runnymede",
    rightText: "1215",
    note: "Limited King John's arbitrary royal power.",
  },
  {
    id: "mu-hist-3",
    subjectSlug: "ks3-history",
    topicSlug: "y7-hist-tudors",
    yearGroup: 7,
    categoryLabel: "Event ↔ Year",
    leftText: "Battle of Bosworth (Tudors begin)",
    rightText: "1485",
    note: "Henry VII defeated Richard III to end the Wars of the Roses.",
  },
  {
    id: "mu-hist-4",
    subjectSlug: "ks3-history",
    topicSlug: "y7-hist-tudors",
    yearGroup: 7,
    categoryLabel: "Event ↔ Year",
    leftText: "Defeat of the Spanish Armada",
    rightText: "1588",
    note: "Fireships & storms helped England repel Philip II's fleet.",
  },
  {
    id: "mu-hist-5",
    subjectSlug: "ks3-history",
    topicSlug: "y8-hist-stuarts-hanoverians",
    yearGroup: 8,
    categoryLabel: "Event ↔ Year",
    leftText: "English Civil War breaks out",
    rightText: "1642",
    note: "Parliamentarians vs Royalists under Charles I.",
  },
  {
    id: "mu-hist-6",
    subjectSlug: "ks3-history",
    topicSlug: "y8-hist-ww1",
    yearGroup: 8,
    categoryLabel: "Event ↔ Year",
    leftText: "Outbreak of First World War",
    rightText: "1914",
    note: "Triggered after the assassination of Archduke Franz Ferdinand.",
  },
  {
    id: "mu-hist-7",
    subjectSlug: "ks3-history",
    topicSlug: "y9-hist-ww2-20th-century",
    yearGroup: 9,
    categoryLabel: "Event ↔ Year",
    leftText: "Outbreak of Second World War",
    rightText: "1939",
    note: "Britain & France declared war after the invasion of Poland.",
  },

  // =========================================================================
  // GEOGRAPHY: Landform ↔ Process
  // =========================================================================
  {
    id: "mu-geog-1",
    subjectSlug: "ks3-geography",
    topicSlug: "y8-geog-challenging-coastline",
    yearGroup: 8,
    categoryLabel: "Landform ↔ Process",
    leftText: "Sea Stack",
    rightText: "Collapse of a coastal arch roof",
    note: "Crack → Cave → Arch → Stack → Stump.",
  },
  {
    id: "mu-geog-2",
    subjectSlug: "ks3-geography",
    topicSlug: "y8-geog-challenging-coastline",
    yearGroup: 8,
    categoryLabel: "Landform ↔ Process",
    leftText: "Wave-Cut Platform",
    rightText: "Cliff retreat leaving rocky shelf at low tide",
    note: "Formed by repeated wave-cut notch erosion & cliff collapse.",
  },
  {
    id: "mu-geog-3",
    subjectSlug: "ks3-geography",
    topicSlug: "y8-geog-challenging-coastline",
    yearGroup: 8,
    categoryLabel: "Landform ↔ Process",
    leftText: "Coastal Spit",
    rightText: "Deposition via longshore drift past a bend",
    note: "Curved hook often forms when prevailing wind shifts.",
  },
  {
    id: "mu-geog-4",
    subjectSlug: "ks3-geography",
    topicSlug: "y9-geog-gcse-tectonic-hazards",
    yearGroup: 9,
    categoryLabel: "Landform ↔ Process",
    leftText: "Composite Volcano",
    rightText: "Subduction at a destructive plate boundary",
    note: "Steep-sided with alternating ash and viscous lava layers.",
  },
  {
    id: "mu-geog-5",
    subjectSlug: "ks3-geography",
    topicSlug: "y9-geog-gcse-living-world",
    yearGroup: 9,
    categoryLabel: "Adaptation ↔ Purpose",
    leftText: "Buttress Roots",
    rightText: "Support tall rainforest trees in shallow soil",
    note: "Wide above-ground roots anchor emergent trees.",
  },
  {
    id: "mu-geog-6",
    subjectSlug: "ks3-geography",
    topicSlug: "y8-geog-challenging-coastline",
    yearGroup: 8,
    categoryLabel: "Process ↔ Mechanism",
    leftText: "Hydraulic Action",
    rightText: "Waves trap & compress air inside rock cracks",
    note: "Pressure widens cracks until chunks break away.",
  },

  // =========================================================================
  // RPE: Key Term ↔ Definition
  // =========================================================================
  {
    id: "mu-rpe-1",
    subjectSlug: "ks3-rpe",
    topicSlug: "y7-rpe-a-to-z-and-sikhi",
    yearGroup: 7,
    categoryLabel: "Term ↔ Definition",
    leftText: "Seva (Sikhi)",
    rightText: "Selfless service to others without reward",
    note: "Central Sikh duty practised in the community and Gurdwara.",
  },
  {
    id: "mu-rpe-2",
    subjectSlug: "ks3-rpe",
    topicSlug: "y7-rpe-a-to-z-and-sikhi",
    yearGroup: 7,
    categoryLabel: "Term ↔ Definition",
    leftText: "Langar (Sikhi)",
    rightText: "Free community kitchen open to everyone",
    note: "Everyone sits on the floor together to show equality.",
  },
  {
    id: "mu-rpe-3",
    subjectSlug: "ks3-rpe",
    topicSlug: "y8-rpe-buddhism-god-arguments",
    yearGroup: 8,
    categoryLabel: "Term ↔ Definition",
    leftText: "Anicca (Buddhism)",
    rightText: "Impermanence — everything constantly changes",
    note: "One of the Three Marks of Existence.",
  },
  {
    id: "mu-rpe-4",
    subjectSlug: "ks3-rpe",
    topicSlug: "y8-rpe-islam-uk-environment",
    yearGroup: 8,
    categoryLabel: "Term ↔ Definition",
    leftText: "Zakah (Islam)",
    rightText: "Obligatory charity (2.5% of savings)",
    note: "One of the Five Pillars of Islam.",
  },
  {
    id: "mu-rpe-5",
    subjectSlug: "ks3-rpe",
    topicSlug: "y8-rpe-islam-uk-environment",
    yearGroup: 8,
    categoryLabel: "Term ↔ Definition",
    leftText: "Khalifah (Islam)",
    rightText: "Stewardship — duty to care for Earth",
    note: "Humans are trustees of Allah's creation.",
  },
  {
    id: "mu-rpe-6",
    subjectSlug: "ks3-rpe",
    topicSlug: "y9-rpe-gcse-crime-and-christianity",
    yearGroup: 9,
    categoryLabel: "Term ↔ Definition",
    leftText: "Agape (Christianity)",
    rightText: "Unconditional, selfless love for all",
    note: "Guided Jesus's teachings on forgiveness and compassion.",
  },
  {
    id: "mu-rpe-7",
    subjectSlug: "ks3-rpe",
    topicSlug: "y9-rpe-gcse-human-rights-judaism",
    yearGroup: 9,
    categoryLabel: "Term ↔ Definition",
    leftText: "Tikkun Olam (Judaism)",
    rightText: "Healing and repairing the world",
    note: "Inspires social justice and charitable action.",
  },

  // =========================================================================
  // COMPUTING: Binary ↔ Denary ↔ Hex
  // =========================================================================
  {
    id: "mu-cs-1",
    subjectSlug: "ks3-computing",
    topicSlug: "y8-cs-binary-data-representation",
    yearGroup: 8,
    categoryLabel: "Binary ↔ Denary/Hex",
    leftText: "00001010₂",
    rightText: "10 (0x0A)",
    note: "8 + 2 = 10, which is 'A' in hexadecimal.",
  },
  {
    id: "mu-cs-2",
    subjectSlug: "ks3-computing",
    topicSlug: "y8-cs-binary-data-representation",
    yearGroup: 8,
    categoryLabel: "Binary ↔ Denary/Hex",
    leftText: "00001111₂",
    rightText: "15 (0x0F)",
    note: "8 + 4 + 2 + 1 = 15, the largest single hex digit (F).",
  },
  {
    id: "mu-cs-3",
    subjectSlug: "ks3-computing",
    topicSlug: "y8-cs-binary-data-representation",
    yearGroup: 8,
    categoryLabel: "Binary ↔ Denary/Hex",
    leftText: "00100000₂",
    rightText: "32 (0x20)",
    note: "Single bit in the 32s column = 2×16 = 0x20.",
  },
  {
    id: "mu-cs-4",
    subjectSlug: "ks3-computing",
    topicSlug: "y8-cs-binary-data-representation",
    yearGroup: 8,
    categoryLabel: "Binary ↔ Denary/Hex",
    leftText: "11111111₂",
    rightText: "255 (0xFF)",
    note: "Maximum unsigned 8-bit byte value (2⁸ − 1).",
  },
  {
    id: "mu-cs-5",
    subjectSlug: "ks3-computing",
    topicSlug: "y8-cs-binary-data-representation",
    yearGroup: 8,
    categoryLabel: "Binary ↔ Denary/Hex",
    leftText: "10101010₂",
    rightText: "170 (0xAA)",
    note: "Both 4-bit nibbles are 1010₂ = 10 = A → 0xAA.",
  },
  {
    id: "mu-cs-6",
    subjectSlug: "ks3-computing",
    topicSlug: "y8-cs-binary-data-representation",
    yearGroup: 8,
    categoryLabel: "Binary ↔ Denary/Hex",
    leftText: "01000001₂",
    rightText: "65 (0x41 · ASCII 'A')",
    note: "64 + 1 = 65, the ASCII code for capital 'A'.",
  },
];

export function buildMatchUpBoard(options: {
  subjectFilter: MatchUpSubjectFilter;
  yearFilter: MatchUpYearFilter;
  seed: number;
  pairCount?: number;
}): MatchUpBoard {
  const pairCount = options.pairCount ?? 6;
  let pool = MATCH_UP_BANK.filter((p) => {
    if (options.subjectFilter !== "all" && p.subjectSlug !== options.subjectFilter) {
      return false;
    }
    if (options.yearFilter !== "all" && p.yearGroup !== options.yearFilter) {
      return false;
    }
    return true;
  });

  // Fallback if yearFilter + subjectFilter yields fewer than 4 pairs
  if (pool.length < 4 && options.subjectFilter !== "all") {
    pool = MATCH_UP_BANK.filter((p) => p.subjectSlug === options.subjectFilter);
  }
  if (pool.length < 4) {
    pool = MATCH_UP_BANK;
  }

  const shuffledPool = seededShuffle(pool, options.seed * 7919 + 17);
  const chosen = shuffledPool.slice(0, Math.min(pairCount, shuffledPool.length));

  // Build Memory Pairs cards (2 cards per pair)
  const rawCards: MemoryCard[] = chosen.flatMap((pair) => [
    {
      cardId: `${pair.id}::L`,
      pairId: pair.id,
      side: "left",
      text: pair.leftText,
      subjectSlug: pair.subjectSlug,
      categoryLabel: pair.categoryLabel,
    },
    {
      cardId: `${pair.id}::R`,
      pairId: pair.id,
      side: "right",
      text: pair.rightText,
      subjectSlug: pair.subjectSlug,
      categoryLabel: pair.categoryLabel,
    },
  ]);
  const memoryCards = seededShuffle(rawCards, options.seed * 104729 + 31);

  // Build Looping Domino Chain:
  // Domino i has left = chosen[(i - 1 + N) % N].rightText (answer to previous domino)
  // and right = chosen[i].leftText (prompt for next domino).
  const n = chosen.length;
  const dominoes: DominoTile[] = chosen.map((pair, i) => {
    const prev = chosen[(i - 1 + n) % n];
    return {
      dominoId: `dom-${i}-${pair.id}`,
      leftText: prev.rightText,
      leftPairId: prev.id,
      leftCategory: prev.categoryLabel,
      rightText: pair.leftText,
      rightPairId: pair.id,
      rightCategory: pair.categoryLabel,
    };
  });

  const starterDomino = dominoes[0];
  const dominoHand = seededShuffle(dominoes.slice(1), options.seed * 31337 + 53);

  return {
    pairs: chosen,
    memoryCards,
    starterDomino,
    dominoHand,
  };
}

export function canSnapDomino(chainTail: DominoTile, candidate: DominoTile): boolean {
  return chainTail.rightPairId === candidate.leftPairId;
}

export function isDominoLoopClosed(chain: DominoTile[], totalDominoes: number): boolean {
  if (chain.length !== totalDominoes || chain.length < 2) return false;
  const first = chain[0];
  const last = chain[chain.length - 1];
  return last.rightPairId === first.leftPairId;
}

export function createMatchUpAttemptQuestion(
  pair: MatchUpPair,
  mode: MatchUpPlayMode,
  topics: DemoTopic[]
): { topicId: string; question: GeneratedQuestion } {
  const matchedTopic =
    topics.find((t) => t.slug === pair.topicSlug) ??
    topics.find((t) => t.subject_slug === pair.subjectSlug) ??
    topics[0];

  const question: GeneratedQuestion = {
    id: `mu-${mode}-${pair.id}`,
    primary_skill_slug: matchedTopic?.slug ?? pair.topicSlug,
    secondary_skill_slugs: [],
    question_type: "flashcard",
    difficulty: 1,
    calculator_allowed: false,
    command_word: "Match",
    mark_value: 1,
    template_id: `match_up:${mode}:${pair.id}`,
    template_params_json: { mode, category: pair.categoryLabel },
    prompt_markdown: `Wind-Down Match-Up (${pair.categoryLabel}): ${pair.leftText} ↔ ${pair.rightText}`,
    diagram_spec: null,
    answer_spec: {
      check_mode: "algebraic",
      expected_latex: pair.rightText,
    },
    worked_solution_steps: [
      { step_number: 1, explanation: pair.note },
    ],
    faded_step_indices: [],
    distractors_json: [],
    hint_principle: pair.note,
    source: "seed",
    status: "verified_auto",
  };

  return {
    topicId: matchedTopic?.id ?? `${pair.subjectSlug}::${pair.topicSlug}`,
    question,
  };
}
