import type { DemoTopic } from "@/lib/demo-data";
import { generateFromTemplate } from "@/lib/math/templates";
import { formatMathDisplay } from "@/lib/math/display";
import type {
  DifficultyTier,
  GeneratedQuestion,
  ReviewStateRecord,
  YearGroup,
} from "@/lib/types";

export type ScrambleSubjectFilter =
  | "mixed"
  | "ks3-maths"
  | "ks3-science"
  | "ks3-computing"
  | "ks3-history"
  | "ks3-geography";

export type ScrambleYearFilter = "all" | YearGroup;

export interface ScrambleStep {
  id: string;
  /** 1-based true chronological / logical sequence order */
  order: number;
  text: string;
  /** Revealed after locking (e.g. "1066", "Stage 2", "Step 3") */
  revealTag: string;
}

export interface StepScramblePuzzle {
  id: string;
  topicId: string;
  topicSlug: string;
  topicTitle: string;
  subjectSlug: string;
  subjectName: string;
  yearGroup: YearGroup;
  kindLabel: string;
  title: string;
  prompt: string;
  directionLabel: string;
  source: "live_worked_steps" | "curated_process" | "history_timeline";
  steps: ScrambleStep[];
  scrambledSteps: ScrambleStep[];
  takeawayNote: string;
}

export interface StepScrambleDeck {
  id: string;
  seed: number;
  subjectFilter: ScrambleSubjectFilter;
  yearFilter: ScrambleYearFilter;
  puzzles: StepScramblePuzzle[];
  relaxedFilters: boolean;
}

export interface ScrambleEvaluation {
  isExactOrder: boolean;
  exactPositions: boolean[];
  exactCount: number;
  totalCount: number;
}

export interface TimelineEvent {
  id: string;
  year: number;
  title: string;
}

/**
 * Single source of truth for all 7 TGGS KS3 History unit timelines,
 * shared between Step Scramble (Games Hub) and MultiSubjectPractice.tsx.
 */
export const HISTORY_TIMELINES_BY_TOPIC: Record<string, TimelineEvent[]> = {
  "y7-hist-skills-medieval-england": [
    { id: "hastings", year: 1066, title: "Battle of Hastings & Norman Conquest" },
    { id: "becket", year: 1170, title: "Murder of Archbishop Thomas Becket" },
    { id: "magna", year: 1215, title: "King John seals Magna Carta at Runnymede" },
    { id: "black-death", year: 1348, title: "The Black Death arrives in England" },
    { id: "peasants", year: 1381, title: "The Peasants' Revolt marches on London" },
  ],
  "y7-hist-tudors": [
    { id: "bosworth", year: 1485, title: "Battle of Bosworth — Henry VII becomes King" },
    { id: "supremacy", year: 1534, title: "Act of Supremacy (Henry VIII breaks with Rome)" },
    { id: "torre", year: 1539, title: "Dissolution of Torre Abbey & monasteries" },
    { id: "settlement", year: 1559, title: "Elizabeth I's Religious Settlement (Middle Way)" },
    { id: "armada", year: 1588, title: "Defeat of the Spanish Armada" },
  ],
  "y8-hist-stuarts-hanoverians": [
    { id: "gunpowder", year: 1605, title: "The Gunpowder Plot uncovered" },
    { id: "civil-war", year: 1642, title: "Outbreak of the English Civil War" },
    { id: "regicide", year: 1649, title: "Trial and execution of King Charles I" },
    { id: "brixham", year: 1688, title: "Glorious Revolution — William of Orange lands at Brixham" },
    { id: "union", year: 1707, title: "Act of Union joins England and Scotland" },
  ],
  "y8-hist-victorian-empire-slavery": [
    { id: "slave-trade-act", year: 1807, title: "Abolition of the British Slave Trade Act" },
    { id: "slavery-abolition", year: 1833, title: "Slavery Abolition Act & Factory Act" },
    { id: "victoria", year: 1837, title: "Queen Victoria ascends the throne" },
    { id: "chartists", year: 1848, title: "Peak of the Chartist mass petition for democracy" },
    { id: "morwellham", year: 1858, title: "Copper & industrial boom at Morwellham Quay" },
  ],
  "y8-hist-ww1": [
    { id: "outbreak", year: 1914, title: "Assassination of Franz Ferdinand & outbreak of WWI" },
    { id: "conscription", year: 1916, title: "Military Service Act & Battle of the Somme" },
    { id: "passchendaele", year: 1917, title: "US enters WWI & Battle of Passchendaele" },
    { id: "rationing", year: 1918, title: "UK food rationing & Representation of the People Act" },
    { id: "versailles", year: 1919, title: "Treaty of Versailles signed after Armistice" },
  ],
  "y9-hist-ww2-20th-century": [
    { id: "suffrage", year: 1918, title: "Women over 30 win the vote in Britain" },
    { id: "ww2-start", year: 1939, title: "Invasion of Poland — Second World War begins" },
    { id: "slapton-dday", year: 1944, title: "Slapton Sands rehearsals & D-Day Normandy Landings" },
    { id: "rosa-parks", year: 1955, title: "Montgomery Bus Boycott (Rosa Parks & Jo Ann Robinson)" },
    { id: "civil-rights-act", year: 1964, title: "US Civil Rights Act outlaws segregation" },
  ],
  "y9-hist-gcse-richard-and-john": [
    { id: "richard-crown", year: 1189, title: "Coronation of King Richard I" },
    { id: "acre", year: 1191, title: "Siege of Acre during the Third Crusade" },
    { id: "normandy-lost", year: 1204, title: "King John loses Normandy to Philip II of France" },
    { id: "interdict", year: 1208, title: "Pope Innocent III places England under Interdict" },
    { id: "magna-carta", year: 1215, title: "Baronial rebellion forces King John to seal Magna Carta" },
  ],
};

interface CuratedProcessBlueprint {
  id: string;
  topicSlug: string;
  subjectSlug: Exclude<ScrambleSubjectFilter, "mixed" | "ks3-history">;
  kindLabel: string;
  title: string;
  prompt: string;
  directionLabel: string;
  takeawayNote: string;
  steps: Array<{ text: string; revealTag: string }>;
}

const CURATED_PROCESS_BANK: CuratedProcessBlueprint[] = [
  // === SCIENCE PROCESSES (Digestion, Osmosis, Rock Cycle, Practical Methods) ===
  {
    id: "sci-digestion-journey",
    topicSlug: "y8-bio-digestion-health",
    subjectSlug: "ks3-science",
    kindLabel: "Biology Process",
    title: "The Journey of Food Through the Digestive System",
    prompt: "Order the 5 organs food passes through from ingestion to water reabsorption.",
    directionLabel: "Start of Digestion → Final Absorption",
    takeawayNote:
      "Digestion breaks large insoluble molecules into small soluble nutrients absorbed by villi in the small intestine.",
    steps: [
      { text: "Mouth: teeth chew food and salivary amylase starts digesting starch.", revealTag: "1. Mouth" },
      { text: "Oesophagus: muscular peristalsis squeezes the food bolus downwards.", revealTag: "2. Oesophagus" },
      { text: "Stomach: hydrochloric acid kills bacteria and protease churns proteins.", revealTag: "3. Stomach" },
      { text: "Small intestine: enzymes finish digestion and villi absorb nutrients into blood.", revealTag: "4. Small Intestine" },
      { text: "Large intestine: excess water is absorbed back into the body before egestion.", revealTag: "5. Large Intestine" },
    ],
  },
  {
    id: "sci-osmosis-potato-practical",
    topicSlug: "y9-bio-gcse-cell-biology",
    subjectSlug: "ks3-science",
    kindLabel: "Required Practical",
    title: "Osmosis in Potato Cylinders (GCSE Practical Method)",
    prompt: "Sequence the 5 practical steps to measure percentage change in mass by osmosis.",
    directionLabel: "Setup → Final Calculation",
    takeawayNote:
      "Always blot surface water gently before re-weighing and calculate % change in mass so different starting masses compare fairly.",
    steps: [
      { text: "Use a cork borer to cut equal-sized potato cylinders and trim off any skin.", revealTag: "Step 1: Cut" },
      { text: "Blot each cylinder dry and record its starting mass on a balance.", revealTag: "Step 2: Weigh Start" },
      { text: "Place cylinders into boiling tubes of distilled water and different sugar concentrations.", revealTag: "Step 3: Immerse" },
      { text: "Leave for 30 minutes, remove, gently blot off surface water, and measure final mass.", revealTag: "Step 4: Re-weigh" },
      { text: "Calculate percentage change in mass and plot against sugar concentration.", revealTag: "Step 5: Analyse" },
    ],
  },
  {
    id: "sci-rock-cycle",
    topicSlug: "y8-chem-earth-resources",
    subjectSlug: "ks3-science",
    kindLabel: "Earth Science Cycle",
    title: "The Rock Cycle (From Mountain to Magma)",
    prompt: "Trace the 5-stage rock cycle from surface weathering all the way to igneous rock.",
    directionLabel: "Weathering → New Igneous Rock",
    takeawayNote:
      "Sedimentary rocks form by compaction/cementation; metamorphic by heat & pressure (without melting); igneous by melting & cooling.",
    steps: [
      { text: "Weathering & erosion break exposed surface rock into small sediment fragments.", revealTag: "Stage 1: Weathering" },
      { text: "Rivers or wind transport sediments and deposit them in layers on the seabed.", revealTag: "Stage 2: Deposition" },
      { text: "Compaction & cementation squeeze buried layers into sedimentary rock.", revealTag: "Stage 3: Sedimentary" },
      { text: "Deep underground, intense heat and pressure transform it into metamorphic rock.", revealTag: "Stage 4: Metamorphic" },
      { text: "Rock melts into magma, rises, and cools into solid igneous rock.", revealTag: "Stage 5: Igneous" },
    ],
  },
  {
    id: "sci-chromatography-practical",
    topicSlug: "y7-chem-separating-mixtures",
    subjectSlug: "ks3-science",
    kindLabel: "Chemistry Practical",
    title: "Paper Chromatography & Rf Practical Method",
    prompt: "Put the 5 chromatography lab steps in the exact right order so the ink doesn't wash off!",
    directionLabel: "Prepare Paper → Calculate Rf",
    takeawayNote:
      "Pencil is insoluble so it won't run up the paper, and the solvent level MUST stay below the pencil baseline.",
    steps: [
      { text: "Draw a horizontal baseline near the bottom of the filter paper in PENCIL.", revealTag: "Step 1: Pencil Line" },
      { text: "Place small spots of each unknown ink sample onto the pencil baseline.", revealTag: "Step 2: Spot Inks" },
      { text: "Stand the paper in a beaker with shallow solvent BELOW the pencil line.", revealTag: "Step 3: Shallow Solvent" },
      { text: "Wait for the solvent to carry dyes upward, then remove and mark the solvent front.", revealTag: "Step 4: Solvent Front" },
      { text: "Measure spot distance and solvent distance to compute Rf = spot ÷ solvent.", revealTag: "Step 5: Compute Rf" },
    ],
  },
  {
    id: "sci-microscope-practical",
    topicSlug: "y7-bio-cells",
    subjectSlug: "ks3-science",
    kindLabel: "Biology Practical",
    title: "Viewing Onion Cells Under a Light Microscope",
    prompt: "Order the 5 steps to prepare a stained slide and bring cells into crisp focus safely.",
    directionLabel: "Prepare Slide → Sharp Focus",
    takeawayNote:
      "Always start on the lowest-power objective lens so you don't crack the slide, then refine with the fine focus wheel.",
    steps: [
      { text: "Peel a single thin layer of onion epidermis and lay it flat on a glass slide.", revealTag: "Step 1: Thin Layer" },
      { text: "Add a drop of iodine stain and lower the coverslip at an angle to avoid air bubbles.", revealTag: "Step 2: Stain & Slip" },
      { text: "Clip the slide onto the stage and select the LOWEST-power objective lens.", revealTag: "Step 3: Low Power" },
      { text: "Turn the coarse focus wheel while moving the lens away until cells appear.", revealTag: "Step 4: Coarse Focus" },
      { text: "Switch to a higher lens if needed and sharpen the image using the fine focus wheel.", revealTag: "Step 5: Fine Focus" },
    ],
  },
  {
    id: "sci-making-pure-salt",
    topicSlug: "y7-chem-acids-bases",
    subjectSlug: "ks3-science",
    kindLabel: "Chemistry Practical",
    title: "Making Pure Dry Copper Sulfate Salt Crystals",
    prompt: "Sequence the 5 neutralisation & crystallisation steps.",
    directionLabel: "React Acid → Dry Crystals",
    takeawayNote:
      "Adding excess insoluble copper oxide guarantees ALL acid is neutralised, and filtration removes the leftover unreacted solid.",
    steps: [
      { text: "Gently warm dilute sulfuric acid in a beaker (do not boil).", revealTag: "Step 1: Warm Acid" },
      { text: "Stir in insoluble copper oxide powder until EXCESS solid remains unreacted.", revealTag: "Step 2: Excess Base" },
      { text: "Filter the mixture through filter paper and a funnel to remove unreacted solid.", revealTag: "Step 3: Filter" },
      { text: "Gently heat the blue filtrate in an evaporating basin until half the water evaporates.", revealTag: "Step 4: Evaporate" },
      { text: "Leave the warm solution to cool slowly so pure crystals form, then pat dry.", revealTag: "Step 5: Crystallise" },
    ],
  },
  // === COMPUTING ALGORITHMS ===
  {
    id: "cs-binary-search-algo",
    topicSlug: "y9-cs-python-functions-lists",
    subjectSlug: "ks3-computing",
    kindLabel: "Computing Algorithm",
    title: "Binary Search Algorithm",
    prompt: "Order the 5 logical steps of a Binary Search to locate a target value efficiently.",
    directionLabel: "Start Search → Target Found",
    takeawayNote:
      "Binary search halves the remaining list on every comparison — but ONLY works if the list is already sorted!",
    steps: [
      { text: "Confirm the list is already sorted in ascending order.", revealTag: "Step 1: Precondition" },
      { text: "Find the midpoint item halfway between the current start and end indexes.", revealTag: "Step 2: Midpoint" },
      { text: "Compare the midpoint item against the target value you are searching for.", revealTag: "Step 3: Compare" },
      { text: "If target is smaller, discard the right half; if larger, discard the left half.", revealTag: "Step 4: Halve List" },
      { text: "Repeat with the remaining half until the target is found or the list is empty.", revealTag: "Step 5: Repeat" },
    ],
  },
  {
    id: "cs-fetch-decode-execute",
    topicSlug: "y7-cs-devices-systems",
    subjectSlug: "ks3-computing",
    kindLabel: "CPU Architecture",
    title: "The Fetch–Decode–Execute Cycle",
    prompt: "Put the 5 steps of one CPU instruction cycle in exact execution order.",
    directionLabel: "Program Counter → Next Instruction",
    takeawayNote:
      "Millions of times per second, the CPU fetches from RAM, decodes in the Control Unit, and executes arithmetic/logic in the ALU.",
    steps: [
      { text: "The Program Counter (PC) holds the memory address of the next instruction.", revealTag: "1. Address" },
      { text: "FETCH: the instruction is copied from RAM into the CPU across the data bus.", revealTag: "2. Fetch" },
      { text: "DECODE: the Control Unit interprets the binary opcode and operands.", revealTag: "3. Decode" },
      { text: "EXECUTE: the ALU performs the calculation or logic operation.", revealTag: "4. Execute" },
      { text: "Store the result in a register/RAM and increment the Program Counter.", revealTag: "5. Store & Next" },
    ],
  },
  {
    id: "cs-packet-switching",
    topicSlug: "y8-cs-networks",
    subjectSlug: "ks3-computing",
    kindLabel: "Networking Algorithm",
    title: "Packet Switching Across the Internet",
    prompt: "Order how a photo travels across routers via packet switching.",
    directionLabel: "Sender Device → Reassembled File",
    takeawayNote:
      "Packets can take totally different routes and arrive out of order — sequence numbers in each header let the receiver rebuild the file!",
    steps: [
      { text: "Split the file into small equal-sized data chunks called packets.", revealTag: "Step 1: Split" },
      { text: "Attach a header to each packet with source IP, destination IP, and sequence number.", revealTag: "Step 2: Header" },
      { text: "Routers forward each packet independently along the fastest available path.", revealTag: "Step 3: Route" },
      { text: "The receiving device checks headers and reassembles packets in sequence order.", revealTag: "Step 4: Reassemble" },
      { text: "Send an acknowledgement or request retransmission if any packet is missing.", revealTag: "Step 5: Verify" },
    ],
  },
  {
    id: "cs-python-validation-loop",
    topicSlug: "y8-cs-python-loops-turtle",
    subjectSlug: "ks3-computing",
    kindLabel: "Python Algorithm",
    title: "Input Validation Loop in Python",
    prompt: "Sequence the 4 algorithmic steps of a Python score-validation program.",
    directionLabel: "First Line → Final Output",
    takeawayNote:
      "Always cast `input()` with `int()` before comparing numerically, and ask again inside the `while` loop to avoid an infinite loop!",
    steps: [
      { text: "Ask the user for a test score and cast the text to an integer: `score = int(input(...))`.", revealTag: "Line 1: Input" },
      { text: "Check if it is invalid with a condition-controlled loop: `while score < 0 or score > 100:`.", revealTag: "Line 2: Condition" },
      { text: "Print an error message and prompt for a new `int(input(...))` inside the loop.", revealTag: "Line 3: Re-prompt" },
      { text: "Once valid, exit the loop and print the confirmed score using an f-string.", revealTag: "Line 4: Output" },
    ],
  },
  // === GEOGRAPHY PROCESSES ===
  {
    id: "geog-oxbow-lake",
    topicSlug: "y8-geog-challenging-coastline",
    subjectSlug: "ks3-geography",
    kindLabel: "Physical Geography",
    title: "How an Oxbow Lake Forms",
    prompt: "Order the 5 fluvial stages from a curved meander to a sealed oxbow lake.",
    directionLabel: "Early Meander → Oxbow Lake",
    takeawayNote:
      "Fast water erodes the outside bend (river cliff) while slow water deposits sediment on the inside bend (slip-off slope).",
    steps: [
      { text: "Faster flow erodes the outer bend of a meander while deposition builds the inner bend.", revealTag: "Stage 1: Erosion" },
      { text: "Continued lateral erosion makes the meander loop tighter and narrows the neck.", revealTag: "Stage 2: Narrow Neck" },
      { text: "During a high-energy flood, the river cuts straight across the narrow neck.", revealTag: "Stage 3: Breakthrough" },
      { text: "The river now follows the faster straight course, leaving slow water in the old loop.", revealTag: "Stage 4: Cut-off" },
      { text: "Deposition seals both ends of the abandoned bend, forming a curved oxbow lake.", revealTag: "Stage 5: Oxbow Lake" },
    ],
  },
  {
    id: "geog-composite-volcano",
    topicSlug: "y9-geog-gcse-tectonic-hazards",
    subjectSlug: "ks3-geography",
    kindLabel: "Tectonic Sequence",
    title: "Destructive Plate Margin & Volcanic Eruption",
    prompt: "Trace the 5 tectonic steps that create a composite volcano at a subduction zone.",
    directionLabel: "Plate Convergence → Volcanic Cone",
    takeawayNote:
      "Denser oceanic crust always subducts beneath less dense continental crust, generating sticky silica-rich magma.",
    steps: [
      { text: "An oceanic plate and a continental plate move towards each other.", revealTag: "Stage 1: Converge" },
      { text: "The denser oceanic plate subducts (sinks) beneath the lighter continental plate.", revealTag: "Stage 2: Subduction" },
      { text: "Friction and mantle heat melt the subducting slab into viscous magma.", revealTag: "Stage 3: Melting" },
      { text: "Rising magma builds pressure in a magma chamber and erupts explosively through cracks.", revealTag: "Stage 4: Eruption" },
      { text: "Alternating layers of thick lava and ash cool to build a steep composite volcano.", revealTag: "Stage 5: Cone Builds" },
    ],
  },
  // === MATHS MULTI-STEP DERIVATIONS (Curated 4–5 step classics) ===
  {
    id: "maths-derivation-linear-brackets",
    topicSlug: "y8-maths-algebra-expanding-equations-context",
    subjectSlug: "ks3-maths",
    kindLabel: "Maths Derivation",
    title: "Solve: 3(2x − 5) = 21",
    prompt: "Order the 5 algebraic steps to solve 3(2x − 5) = 21 cleanly.",
    directionLabel: "Original Equation → Checked Solution",
    takeawayNote:
      "Multiply BOTH terms inside the bracket by 3 first (or divide both sides by 3), then undo subtraction before division.",
    steps: [
      { text: "Expand the single bracket: 3 × 2x − 3 × 5 = 21  →  6x − 15 = 21.", revealTag: "Step 1: Expand" },
      { text: "Add 15 to both sides to isolate the x-term: 6x = 21 + 15.", revealTag: "Step 2: Add 15" },
      { text: "Simplify the right-hand side: 6x = 36.", revealTag: "Step 3: Simplify" },
      { text: "Divide both sides by 6: x = 36 ÷ 6 = 6.", revealTag: "Step 4: Divide by 6" },
      { text: "Check by substituting x = 6 back in: 3(12 − 5) = 3 × 7 = 21 ✓.", revealTag: "Step 5: Check" },
    ],
  },
  {
    id: "maths-derivation-pythagoras-shorter",
    topicSlug: "y8-maths-pythagoras-problems",
    subjectSlug: "ks3-maths",
    kindLabel: "Maths Derivation",
    title: "Pythagoras: Find Shorter Side (Hypotenuse 13 cm, Base 5 cm)",
    prompt: "Order the 4 derivation steps to find the unknown shorter side a.",
    directionLabel: "Formula → Final Side Length",
    takeawayNote:
      "Finding a SHORTER side always subtracts the squares (c² − b²); only the hypotenuse adds them!",
    steps: [
      { text: "Write Pythagoras' Theorem with hypotenuse c = 13 and b = 5: a² + 5² = 13².", revealTag: "Step 1: Substitute" },
      { text: "Evaluate both squares: a² + 25 = 169.", revealTag: "Step 2: Square" },
      { text: "Subtract 25 from both sides because you are finding a shorter side: a² = 144.", revealTag: "Step 3: Subtract" },
      { text: "Take the square root to finish: a = √144 = 12 cm.", revealTag: "Step 4: Square Root" },
    ],
  },
  {
    id: "maths-derivation-fractions-unlike",
    topicSlug: "y7-maths-fractions-decimals-percentages",
    subjectSlug: "ks3-maths",
    kindLabel: "Maths Derivation",
    title: "Calculate: 2/3 + 1/4",
    prompt: "Order the 4 steps to add two fractions with different denominators.",
    directionLabel: "Find LCM → Simplified Sum",
    takeawayNote:
      "Never add denominators directly! Convert both fractions to their Lowest Common Denominator first.",
    steps: [
      { text: "Find the Lowest Common Multiple (LCM) of denominators 3 and 4, which is 12.", revealTag: "Step 1: LCM = 12" },
      { text: "Convert both fractions to twelfths: 2/3 = 8/12 and 1/4 = 3/12.", revealTag: "Step 2: Equivalent" },
      { text: "Add the numerators while keeping the common denominator: (8 + 3) / 12.", revealTag: "Step 3: Add Tops" },
      { text: "Write the final simplified answer: 11/12.", revealTag: "Step 4: Simplify" },
    ],
  },
  {
    id: "maths-derivation-quadratic-expand",
    topicSlug: "y9-maths-quadratics-algebra",
    subjectSlug: "ks3-maths",
    kindLabel: "Maths Derivation",
    title: "Expand & Simplify: (x + 4)(x − 3)",
    prompt: "Order the 4 steps to expand double brackets into standard quadratic form.",
    directionLabel: "Double Brackets → ax² + bx + c",
    takeawayNote:
      "Every term in the first bracket multiplies every term in the second (4 products), then collect the middle x-terms carefully!",
    steps: [
      { text: "Multiply the First terms (x × x = x²) and Outer terms (x × −3 = −3x).", revealTag: "Step 1: First & Outer" },
      { text: "Multiply the Inner terms (4 × x = +4x) and Last terms (4 × −3 = −12).", revealTag: "Step 2: Inner & Last" },
      { text: "List all four terms together: x² − 3x + 4x − 12.", revealTag: "Step 3: Combine All 4" },
      { text: "Collect the like x-terms (−3x + 4x = +x) to finish: x² + x − 12.", revealTag: "Step 4: Collect Terms" },
    ],
  },
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Guarantees the scrambled step sequence is NOT already in exact sorted order.
 */
export function scrambleSteps(
  steps: readonly ScrambleStep[],
  seed: number
): ScrambleStep[] {
  if (steps.length <= 1) return [...steps];
  const rng = mulberry32(seed * 4099 + 13);
  let candidate = seededShuffle(steps, rng);

  const isAlreadyOrdered = (arr: ScrambleStep[]) =>
    arr.every((s, idx) => s.order === idx + 1);

  let guard = 0;
  while (isAlreadyOrdered(candidate) && guard < 12) {
    candidate = seededShuffle(steps, rng);
    guard++;
  }

  // Deterministic fallback swap if still accidentally ordered
  if (isAlreadyOrdered(candidate)) {
    const copy = [...candidate];
    [copy[0], copy[copy.length - 1]] = [copy[copy.length - 1], copy[0]];
    return copy;
  }

  return candidate;
}

export function evaluateScrambleOrder(
  orderedSteps: readonly ScrambleStep[]
): ScrambleEvaluation {
  const exactPositions = orderedSteps.map((s, idx) => s.order === idx + 1);
  const exactCount = exactPositions.filter(Boolean).length;
  return {
    isExactOrder: exactCount === orderedSteps.length && orderedSteps.length > 0,
    exactPositions,
    exactCount,
    totalCount: orderedSteps.length,
  };
}

/**
 * Builds a live 4-step Maths derivation puzzle directly from a template's
 * `worked_solution_steps` + `hint_principle` + verified `answer_spec`!
 */
export function buildLiveMathsDerivationPuzzle(
  topic: DemoTopic,
  tier: DifficultyTier,
  seed: number
): StepScramblePuzzle | null {
  if (!topic.template_id) return null;
  let q: GeneratedQuestion;
  try {
    q = generateFromTemplate(topic.template_id, tier, seed);
  } catch {
    return null;
  }

  if (q.worked_solution_steps.length < 2) return null;

  const formattedAnswer = `${formatMathDisplay(q.answer_spec.expected_latex)}${
    q.answer_spec.unit ? ` ${q.answer_spec.unit}`.replace(" °", "°") : ""
  }`;

  const ruleText =
    q.hint_principle?.trim() ||
    topic.key_principles[0]?.rule ||
    `Recall the key rule for ${topic.title}.`;

  const rawSteps: Array<{ text: string; revealTag: string }> = [
    {
      text: `Recall the key rule & setup: ${ruleText}`,
      revealTag: "Step 1: Rule",
    },
    ...q.worked_solution_steps.map((s, idx) => ({
      text: s.explanation,
      revealTag: `Step ${idx + 2}: Working`,
    })),
    {
      text: `State and double-check the final answer: ${formattedAnswer}.`,
      revealTag: `Step ${q.worked_solution_steps.length + 2}: Final Answer`,
    },
  ];

  // Keep cleanly within 4–5 steps
  const trimmed = rawSteps.slice(0, 5);
  const steps: ScrambleStep[] = trimmed.map((s, idx) => ({
    id: `live-${topic.slug}-${seed}-s${idx + 1}`,
    order: idx + 1,
    text: s.text,
    revealTag: s.revealTag,
  }));

  return {
    id: `scramble-live-${topic.slug}-${seed}`,
    topicId: topic.id,
    topicSlug: topic.slug,
    topicTitle: topic.title,
    subjectSlug: topic.subject_slug,
    subjectName: topic.subject_name,
    yearGroup: topic.year_group,
    kindLabel: "Live Worked Derivation",
    title: topic.title,
    prompt: `Order the derivation steps to crack: "${q.prompt_markdown}"`,
    directionLabel: "Key Rule → Verified Final Answer",
    source: "live_worked_steps",
    steps,
    scrambledSteps: scrambleSteps(steps, seed),
    takeawayNote: `Verified final answer: ${formattedAnswer}.`,
  };
}

function buildHistoryPuzzle(topic: DemoTopic, seed: number): StepScramblePuzzle | null {
  const events = HISTORY_TIMELINES_BY_TOPIC[topic.slug];
  if (!events || events.length < 4) return null;
  const sorted = [...events].sort((a, b) => a.year - b.year);
  const steps: ScrambleStep[] = sorted.map((ev, idx) => ({
    id: `hist-${topic.slug}-${ev.id}`,
    order: idx + 1,
    text: ev.title,
    revealTag: String(ev.year),
  }));

  return {
    id: `scramble-hist-${topic.slug}-${seed}`,
    topicId: topic.id,
    topicSlug: topic.slug,
    topicTitle: topic.title,
    subjectSlug: topic.subject_slug,
    subjectName: topic.subject_name,
    yearGroup: topic.year_group,
    kindLabel: "History Timeline",
    title: topic.title,
    prompt: "Put these 5 historical turning points into exact chronological order.",
    directionLabel: "Earliest Event → Latest Event",
    source: "history_timeline",
    steps,
    scrambledSteps: scrambleSteps(steps, seed),
    takeawayNote: `Timeline spans ${sorted[0].year} to ${sorted[sorted.length - 1].year}.`,
  };
}

function buildCuratedProcessPuzzle(
  bp: CuratedProcessBlueprint,
  topic: DemoTopic,
  seed: number
): StepScramblePuzzle {
  const steps: ScrambleStep[] = bp.steps.map((s, idx) => ({
    id: `proc-${bp.id}-s${idx + 1}`,
    order: idx + 1,
    text: s.text,
    revealTag: s.revealTag,
  }));

  return {
    id: `scramble-${bp.id}-${seed}`,
    topicId: topic.id,
    topicSlug: topic.slug,
    topicTitle: topic.title,
    subjectSlug: topic.subject_slug,
    subjectName: topic.subject_name,
    yearGroup: topic.year_group,
    kindLabel: bp.kindLabel,
    title: bp.title,
    prompt: bp.prompt,
    directionLabel: bp.directionLabel,
    source: "curated_process",
    steps,
    scrambledSteps: scrambleSteps(steps, seed),
    takeawayNote: bp.takeawayNote,
  };
}

/**
 * Returns a topic-matched Step Scramble puzzle for MultiSubjectPractice.tsx
 * (generalises the History Timeline widget across History, Science, Computing & Geography).
 */
export function getTopicScramblePuzzle(
  topic: DemoTopic,
  seed = 1
): StepScramblePuzzle | null {
  if (topic.subject_slug === "ks3-history") {
    const hist = buildHistoryPuzzle(topic, seed);
    if (hist) return hist;
  }

  const exactCurated = CURATED_PROCESS_BANK.find(
    (bp) => bp.topicSlug === topic.slug
  );
  if (exactCurated) {
    return buildCuratedProcessPuzzle(exactCurated, topic, seed);
  }

  if (topic.template_id && topic.subject_slug === "ks3-maths") {
    return buildLiveMathsDerivationPuzzle(topic, 2, seed);
  }

  return null;
}

export interface BuildStepScrambleDeckOptions {
  topics: DemoTopic[];
  reviewStates?: Record<string, ReviewStateRecord>;
  subjectFilter?: ScrambleSubjectFilter;
  yearFilter?: ScrambleYearFilter;
  unlockedOnly?: boolean;
  seed?: number;
  deckSize?: number;
}

/**
 * Builds a 4-puzzle cross-subject Step Scramble deck spanning:
 * - Maths derivations (both curated 4–5 step classics & live template worked_solution_steps)
 * - Science processes (digestion, osmosis, rock cycle, chromatography, microscope, salts)
 * - Computing algorithms (Binary Search, FDE cycle, Packet Switching, Python loops)
 * - History timelines (all 7 TGGS units)
 * - Geography processes (Oxbow lake, Destructive margin volcano)
 */
export function buildStepScrambleDeck(
  options: BuildStepScrambleDeckOptions
): StepScrambleDeck {
  const {
    topics,
    reviewStates,
    subjectFilter = "mixed",
    yearFilter = "all",
    unlockedOnly = false,
    seed = 1,
    deckSize = 4,
  } = options;

  const rng = mulberry32(seed * 5381 + 29);
  const topicBySlug = new Map(topics.map((t) => [t.slug, t]));

  const allCandidates: StepScramblePuzzle[] = [];

  // 1. All 7 History timelines
  for (const slug of Object.keys(HISTORY_TIMELINES_BY_TOPIC)) {
    const topic = topicBySlug.get(slug);
    if (!topic) continue;
    const p = buildHistoryPuzzle(topic, seed + slug.length);
    if (p) allCandidates.push(p);
  }

  // 2. All curated Science, Computing, Geography & Maths processes
  for (const bp of CURATED_PROCESS_BANK) {
    const topic = topicBySlug.get(bp.topicSlug);
    if (!topic) continue;
    allCandidates.push(buildCuratedProcessPuzzle(bp, topic, seed + bp.id.length));
  }

  // 3. Live template-driven Maths worked_solution_steps derivations
  const liveMathsTopics = seededShuffle(
    topics.filter(
      (t) =>
        t.subject_slug === "ks3-maths" &&
        Boolean(t.template_id) &&
        !CURATED_PROCESS_BANK.some((bp) => bp.topicSlug === t.slug)
    ),
    rng
  ).slice(0, 6);

  for (let i = 0; i < liveMathsTopics.length; i++) {
    const t = liveMathsTopics[i];
    const tier: DifficultyTier = reviewStates?.[t.skill_id]?.difficulty_tier ?? 2;
    const live = buildLiveMathsDerivationPuzzle(t, tier, seed * 31 + i * 17);
    if (live) allCandidates.push(live);
  }

  let pool = allCandidates.filter((p) => {
    const topic = topicBySlug.get(p.topicSlug);
    if (subjectFilter !== "mixed" && p.subjectSlug !== subjectFilter) {
      return false;
    }
    if (yearFilter !== "all" && p.yearGroup !== yearFilter) {
      return false;
    }
    if (unlockedOnly && topic?.unlock_state === "locked") {
      return false;
    }
    return true;
  });

  let relaxedFilters = false;
  if (pool.length < Math.min(deckSize, 2)) {
    relaxedFilters = true;
    pool = allCandidates.filter((p) =>
      subjectFilter === "mixed" ? true : p.subjectSlug === subjectFilter
    );
  }
  if (pool.length === 0) {
    pool = allCandidates;
  }

  // Ensure subject variety in Mixed mode
  let picked: StepScramblePuzzle[] = [];
  const target = Math.min(deckSize, pool.length);

  if (subjectFilter === "mixed") {
    const bySubj = new Map<string, StepScramblePuzzle[]>();
    for (const p of seededShuffle(pool, rng)) {
      const list = bySubj.get(p.subjectSlug) ?? [];
      list.push(p);
      bySubj.set(p.subjectSlug, list);
    }
    const order = seededShuffle(
      ["ks3-maths", "ks3-science", "ks3-computing", "ks3-history", "ks3-geography"],
      rng
    );
    let idx = 0;
    while (picked.length < target) {
      const s = order[idx % order.length];
      const bucket = bySubj.get(s);
      if (bucket && bucket.length > 0) {
        picked.push(bucket.shift()!);
      } else {
        const anyNext = seededShuffle(pool, rng).find(
          (cand) => !picked.some((x) => x.id === cand.id)
        );
        if (!anyNext) break;
        picked.push(anyNext);
      }
      idx++;
    }
  } else {
    picked = seededShuffle(pool, rng).slice(0, target);
  }

  return {
    id: `step-scramble-deck-${subjectFilter}-${yearFilter}-${seed}`,
    seed,
    subjectFilter,
    yearFilter,
    puzzles: picked,
    relaxedFilters,
  };
}

export function createStepScrambleAttemptQuestion(
  puzzle: StepScramblePuzzle
): GeneratedQuestion {
  return {
    id: `scramble-q-${puzzle.id}`,
    primary_skill_slug: puzzle.topicSlug,
    secondary_skill_slugs: [],
    question_type: "worked_problem",
    difficulty: 2,
    calculator_allowed: false,
    command_word: "Order",
    mark_value: 2,
    template_id: null,
    template_params_json: {
      scramble_source: puzzle.source,
      step_count: puzzle.steps.length,
    },
    prompt_markdown: `${puzzle.title} — ${puzzle.prompt}`,
    diagram_spec: null,
    answer_spec: {
      check_mode: "numeric",
      expected_latex: puzzle.steps.map((s) => s.revealTag).join(" → "),
      unit: null,
      require_unit: false,
    },
    worked_solution_steps: puzzle.steps.map((s) => ({
      step_number: s.order,
      explanation: `${s.revealTag}: ${s.text}`,
    })),
    faded_step_indices: [],
    distractors_json: [],
    hint_principle: puzzle.takeawayNote,
    source: "seed",
    status: "verified_auto",
  };
}
