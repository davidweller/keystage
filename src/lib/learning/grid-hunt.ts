import type { DemoTopic } from "@/lib/demo-data";
import type { GeneratedQuestion } from "@/lib/types";

export type GridHuntMode =
  | "coordinates"
  | "line_plotter"
  | "transformations"
  | "os_grid_4"
  | "os_grid_6";

export interface CartesianProbe {
  id: string;
  label: string;
  x: number;
  y: number;
  clue: string;
  /** Optional visible origin point for transformations mode */
  sourcePoint?: { x: number; y: number };
  /** Optional mirror line descriptor for SVG visual */
  mirrorLine?: "x-axis" | "y-axis" | "y=x" | "x=1";
  /** Optional translation vector for SVG visual */
  vector?: { dx: number; dy: number };
}

export interface CartesianMission {
  id: string;
  mode: "coordinates" | "line_plotter" | "transformations";
  subjectSlug: "ks3-maths";
  topicSlug: string;
  yearGroup: 7 | 8 | 9;
  title: string;
  briefing: string;
  /** For line_plotter mode: y = m*x + c */
  lineEquation?: {
    display: string;
    m: number;
    c: number;
  };
  probes: CartesianProbe[];
}

export interface OsMapSymbol {
  id: string;
  name: string;
  icon: "lighthouse" | "church" | "campsite" | "viewpoint" | "pier" | "stack" | "centre";
  /** Easting square 90..94 and tenths 1..9 */
  eastingSquare: number;
  eastingTenth: number;
  /** Northing square 62..66 and tenths 1..9 */
  northingSquare: number;
  northingTenth: number;
  clue4: string;
  clue6: string;
}

export interface OsMission {
  id: string;
  mode: "os_grid_4" | "os_grid_6";
  subjectSlug: "ks3-geography";
  topicSlug: string;
  yearGroup: 7 | 8;
  title: string;
  briefing: string;
  eastingStart: number; // 90
  northingStart: number; // 62
  gridSize: number; // 5 (squares 90..94 and 62..66)
  targets: OsMapSymbol[];
}

export interface ScanFeedback {
  hit: boolean;
  probeId: string | null;
  distance: number;
  heat: "hit" | "hot" | "warm" | "cool";
  message: string;
}

export interface OsScanFeedback {
  hit: boolean;
  nearMiss: boolean;
  targetId: string | null;
  message: string;
  parsedEasting?: number;
  parsedNorthing?: number;
}

export const CARTESIAN_MISSIONS: CartesianMission[] = [
  // =========================================================================
  // 1. 4-QUADRANT COORDINATES
  // =========================================================================
  {
    id: "gh-coord-constellation-1",
    mode: "coordinates",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-sequences-graphs",
    yearGroup: 7,
    title: "Orion Relay (4 Quadrants)",
    briefing:
      "3 constellation probes are hidden across all 4 quadrants. Decode each clue and fire a scan at (x, y) — remember: along the corridor (x), up/down the stairs (y)!",
    probes: [
      {
        id: "p1",
        label: "Probe Alpha",
        x: 3,
        y: -2,
        clue: "3 units right of the y-axis and 2 units below the x-axis.",
      },
      {
        id: "p2",
        label: "Probe Beta",
        x: -4,
        y: 3,
        clue: "Start at (0, 0), move 4 left and 3 up.",
      },
      {
        id: "p3",
        label: "Probe Gamma",
        x: -1,
        y: -4,
        clue: "The midpoint of (−4, −2) and (2, −6).",
      },
    ],
  },
  {
    id: "gh-coord-constellation-2",
    mode: "coordinates",
    subjectSlug: "ks3-maths",
    topicSlug: "y7-maths-sequences-graphs",
    yearGroup: 7,
    title: "Vega Midpoints & Squares",
    briefing:
      "Locate 4 hidden probes using midpoint and rectangle geometry clues on the coordinate plane.",
    probes: [
      {
        id: "p1",
        label: "Probe 1",
        x: 2,
        y: 4,
        clue: "Midpoint of (0, 2) and (4, 6).",
      },
      {
        id: "p2",
        label: "Probe 2",
        x: -3,
        y: 1,
        clue: "Start at (1, 1) and move 4 units left.",
      },
      {
        id: "p3",
        label: "Probe 3",
        x: 4,
        y: -3,
        clue: "Fourth corner of a rectangle with corners (1, 0), (4, 0), and (1, −3).",
      },
      {
        id: "p4",
        label: "Probe 4",
        x: -2,
        y: -3,
        clue: "Same x-coordinate as (−2, 5) and same y-coordinate as (4, −3).",
      },
    ],
  },

  // =========================================================================
  // 2. LINE PLOTTER (y = mx + c)
  // =========================================================================
  {
    id: "gh-line-2x-minus-1",
    mode: "line_plotter",
    subjectSlug: "ks3-maths",
    topicSlug: "y8-maths-straight-line-graphs-transformations",
    yearGroup: 8,
    title: "Beam Lock: y = 2x − 1",
    briefing:
      "3 stealth probes are travelling along the line y = 2x − 1. Substitute each radar x-value to calculate y and fire!",
    lineEquation: { display: "y = 2x − 1", m: 2, c: -1 },
    probes: [
      {
        id: "l1",
        label: "Probe at x = −2",
        x: -2,
        y: -5,
        clue: "On y = 2x − 1 where x = −2.",
      },
      {
        id: "l2",
        label: "Probe at x = 0",
        x: 0,
        y: -1,
        clue: "The y-intercept of y = 2x − 1 (where x = 0).",
      },
      {
        id: "l3",
        label: "Probe at x = 3",
        x: 3,
        y: 5,
        clue: "On y = 2x − 1 where x = 3.",
      },
    ],
  },
  {
    id: "gh-line-neg-x-plus-2",
    mode: "line_plotter",
    subjectSlug: "ks3-maths",
    topicSlug: "y8-maths-straight-line-graphs-transformations",
    yearGroup: 8,
    title: "Negative Gradient: y = −x + 2",
    briefing:
      "Lock onto 3 probes lying on the downward-sloping line y = −x + 2.",
    lineEquation: { display: "y = −x + 2", m: -1, c: 2 },
    probes: [
      {
        id: "l1",
        label: "Probe at x = −3",
        x: -3,
        y: 5,
        clue: "On y = −x + 2 where x = −3 (watch the double negative!).",
      },
      {
        id: "l2",
        label: "Probe at x = 1",
        x: 1,
        y: 1,
        clue: "On y = −x + 2 where x = 1.",
      },
      {
        id: "l3",
        label: "Probe at x = 4",
        x: 4,
        y: -2,
        clue: "On y = −x + 2 where x = 4.",
      },
    ],
  },
  {
    id: "gh-line-half-x-plus-1",
    mode: "line_plotter",
    subjectSlug: "ks3-maths",
    topicSlug: "y9-maths-linear-graphs-equations",
    yearGroup: 9,
    title: "Fractional Gradient: y = ½x + 1",
    briefing:
      "Calculate coordinates on y = ½x + 1 at even x-values to intercept all 3 probes.",
    lineEquation: { display: "y = ½x + 1", m: 0.5, c: 1 },
    probes: [
      {
        id: "l1",
        label: "Probe at x = −4",
        x: -4,
        y: -1,
        clue: "On y = ½x + 1 where x = −4.",
      },
      {
        id: "l2",
        label: "Probe at x = 0",
        x: 0,
        y: 1,
        clue: "The y-intercept of y = ½x + 1 (x = 0).",
      },
      {
        id: "l3",
        label: "Probe at x = 4",
        x: 4,
        y: 3,
        clue: "On y = ½x + 1 where x = 4.",
      },
    ],
  },

  // =========================================================================
  // 3. TRANSFORMATIONS (REFLECTIONS & TRANSLATIONS)
  // =========================================================================
  {
    id: "gh-trans-mirror-shift",
    mode: "transformations",
    subjectSlug: "ks3-maths",
    topicSlug: "y8-maths-straight-line-graphs-transformations",
    yearGroup: 8,
    title: "Mirror & Vector Decoys",
    briefing:
      "Each glowing decoy beacon hides a real probe after a reflection or translation. Apply the transformation to the decoy's coordinates and fire!",
    probes: [
      {
        id: "t1",
        label: "Probe A (y-axis reflection)",
        x: -3,
        y: 2,
        sourcePoint: { x: 3, y: 2 },
        mirrorLine: "y-axis",
        clue: "Reflect decoy (3, 2) in the y-axis.",
      },
      {
        id: "t2",
        label: "Probe B (x-axis reflection)",
        x: 2,
        y: -4,
        sourcePoint: { x: 2, y: 4 },
        mirrorLine: "x-axis",
        clue: "Reflect decoy (2, 4) in the x-axis.",
      },
      {
        id: "t3",
        label: "Probe C (Translation)",
        x: -2,
        y: 1,
        sourcePoint: { x: 2, y: -2 },
        vector: { dx: -4, dy: 3 },
        clue: "Translate decoy (2, −2) by column vector (−4, 3) [4 left, 3 up].",
      },
    ],
  },
  {
    id: "gh-trans-diagonal-y9",
    mode: "transformations",
    subjectSlug: "ks3-maths",
    topicSlug: "y9-maths-transformations-constructions",
    yearGroup: 9,
    title: "Diagonal Mirror & Precision Shift",
    briefing:
      "Master reflections in y = x and vertical mirror line x = 1, plus vector translations.",
    probes: [
      {
        id: "t1",
        label: "Probe A (Reflect in y = x)",
        x: 4,
        y: -1,
        sourcePoint: { x: -1, y: 4 },
        mirrorLine: "y=x",
        clue: "Reflect decoy (−1, 4) in the diagonal line y = x (swap x and y!).",
      },
      {
        id: "t2",
        label: "Probe B (Reflect in x = 1)",
        x: -2,
        y: 3,
        sourcePoint: { x: 4, y: 3 },
        mirrorLine: "x=1",
        clue: "Reflect decoy (4, 3) in the vertical mirror line x = 1.",
      },
      {
        id: "t3",
        label: "Probe C (Translation)",
        x: 3,
        y: -3,
        sourcePoint: { x: -2, y: 2 },
        vector: { dx: 5, dy: -5 },
        clue: "Translate decoy (−2, 2) by vector (5, −5) [5 right, 5 down].",
      },
    ],
  },
];

export const TORBAY_OS_SYMBOLS: OsMapSymbol[] = [
  {
    id: "os-lighthouse",
    name: "Berry Head Lighthouse",
    icon: "lighthouse",
    eastingSquare: 94,
    eastingTenth: 5,
    northingSquare: 64,
    northingTenth: 7,
    clue4: "Find the 4-figure grid square containing Berry Head Lighthouse.",
    clue6: "Give the 6-figure grid reference for Berry Head Lighthouse.",
  },
  {
    id: "os-campsite",
    name: "Cliffside Campsite",
    icon: "campsite",
    eastingSquare: 91,
    eastingTenth: 3,
    northingSquare: 65,
    northingTenth: 6,
    clue4: "Find the 4-figure grid square for Cliffside Campsite.",
    clue6: "Pinpoint Cliffside Campsite with a 6-figure grid reference.",
  },
  {
    id: "os-church",
    name: "St Mary's Church",
    icon: "church",
    eastingSquare: 90,
    eastingTenth: 7,
    northingSquare: 63,
    northingTenth: 4,
    clue4: "Find the 4-figure grid square containing St Mary's Church.",
    clue6: "Give the 6-figure grid reference for St Mary's Church.",
  },
  {
    id: "os-stack",
    name: "Torbay Sea Stack",
    icon: "stack",
    eastingSquare: 93,
    eastingTenth: 8,
    northingSquare: 62,
    northingTenth: 3,
    clue4: "Locate the 4-figure grid square for Torbay Sea Stack offshore.",
    clue6: "Give the 6-figure grid reference for Torbay Sea Stack.",
  },
  {
    id: "os-viewpoint",
    name: "Headland Viewpoint",
    icon: "viewpoint",
    eastingSquare: 92,
    eastingTenth: 6,
    northingSquare: 66,
    northingTenth: 2,
    clue4: "Locate the 4-figure grid square containing Headland Viewpoint.",
    clue6: "Pinpoint Headland Viewpoint with a 6-figure grid reference.",
  },
  {
    id: "os-centre",
    name: "Coastal Visitor Centre",
    icon: "centre",
    eastingSquare: 92,
    eastingTenth: 2,
    northingSquare: 63,
    northingTenth: 8,
    clue4: "Find the 4-figure grid square for the Coastal Visitor Centre.",
    clue6: "Give the 6-figure grid reference for the Coastal Visitor Centre.",
  },
];

export const OS_MISSIONS: OsMission[] = [
  {
    id: "gh-os-torbay-4fig",
    mode: "os_grid_4",
    subjectSlug: "ks3-geography",
    topicSlug: "y7-geog-kenya-and-torquay",
    yearGroup: 7,
    title: "Torbay OS Map: 4-Figure Grid Refs",
    briefing:
      "Scan 4 coastal landmarks using 4-figure Ordnance Survey grid references. Always read the BOTTOM-LEFT corner of the square: Easting first (along the corridor), then Northing (up the stairs)!",
    eastingStart: 90,
    northingStart: 62,
    gridSize: 5,
    targets: [
      TORBAY_OS_SYMBOLS[0],
      TORBAY_OS_SYMBOLS[1],
      TORBAY_OS_SYMBOLS[2],
      TORBAY_OS_SYMBOLS[3],
    ],
  },
  {
    id: "gh-os-torbay-6fig",
    mode: "os_grid_6",
    subjectSlug: "ks3-geography",
    topicSlug: "y8-geog-challenging-coastline",
    yearGroup: 8,
    title: "Torbay Coast Survey: 6-Figure Precision",
    briefing:
      "Pinpoint 4 coastal features to the nearest 100m using 6-figure OS grid references (EEe NNn). Split each square into 10 tenths across and 10 tenths up!",
    eastingStart: 90,
    northingStart: 62,
    gridSize: 5,
    targets: [
      TORBAY_OS_SYMBOLS[0],
      TORBAY_OS_SYMBOLS[4],
      TORBAY_OS_SYMBOLS[5],
      TORBAY_OS_SYMBOLS[1],
    ],
  },
];

export function evaluateCartesianScan(
  x: number,
  y: number,
  probes: CartesianProbe[],
  foundIds: Set<string>
): ScanFeedback {
  const remaining = probes.filter((p) => !foundIds.has(p.id));
  const exact = remaining.find((p) => p.x === x && p.y === y);
  if (exact) {
    return {
      hit: true,
      probeId: exact.id,
      distance: 0,
      heat: "hit",
      message: `Direct lock on ${exact.label} at (${x}, ${y})!`,
    };
  }

  if (remaining.length === 0) {
    return {
      hit: false,
      probeId: null,
      distance: 0,
      heat: "cool",
      message: "All probes in this sector are already locked!",
    };
  }

  let minDist = Infinity;
  for (const p of remaining) {
    const d = Math.abs(p.x - x) + Math.abs(p.y - y);
    if (d < minDist) minDist = d;
  }

  const heat: ScanFeedback["heat"] =
    minDist <= 1 ? "hot" : minDist <= 3 ? "warm" : "cool";

  // Check common sign-swap or x/y-swap misconception to give super helpful feedback
  const swapped = remaining.find((p) => p.x === y && p.y === x);
  if (swapped) {
    return {
      hit: false,
      probeId: null,
      distance: minDist,
      heat,
      message: `Close! Check your order — you swapped x and y (along the corridor first, then up/down!).`,
    };
  }

  const heatText =
    heat === "hot"
      ? `Red-hot sonar! Just ${minDist} grid step from a hidden probe.`
      : heat === "warm"
        ? `Warm sonar: ${minDist} steps away from the nearest probe.`
        : `Cool sonar: ${minDist} steps from the nearest probe.`;

  return {
    hit: false,
    probeId: null,
    distance: minDist,
    heat,
    message: heatText,
  };
}

export function formatOsRef(symbol: OsMapSymbol, digits: 4 | 6): string {
  const ee = String(symbol.eastingSquare).padStart(2, "0");
  const nn = String(symbol.northingSquare).padStart(2, "0");
  if (digits === 4) return `${ee}${nn}`;
  return `${ee}${symbol.eastingTenth}${nn}${symbol.northingTenth}`;
}

export function evaluateOsGridScan(
  rawInput: string,
  target: OsMapSymbol,
  mode: "os_grid_4" | "os_grid_6"
): OsScanFeedback {
  const digitsOnly = rawInput.replace(/\D/g, "");
  const expectedLen = mode === "os_grid_4" ? 4 : 6;
  if (digitsOnly.length !== expectedLen) {
    return {
      hit: false,
      nearMiss: false,
      targetId: null,
      message: `Enter a ${expectedLen}-digit OS grid reference (e.g. ${
        mode === "os_grid_4" ? "9264" : "924647"
      }).`,
    };
  }

  if (mode === "os_grid_4") {
    const eSq = Number(digitsOnly.slice(0, 2));
    const nSq = Number(digitsOnly.slice(2, 4));
    if (eSq === target.eastingSquare && nSq === target.northingSquare) {
      return {
        hit: true,
        nearMiss: false,
        targetId: target.id,
        message: `Locked ${target.name} in grid square ${digitsOnly}!`,
        parsedEasting: eSq + 0.5,
        parsedNorthing: nSq + 0.5,
      };
    }
    if (eSq === target.northingSquare && nSq === target.eastingSquare) {
      return {
        hit: false,
        nearMiss: false,
        targetId: null,
        message: `You swapped Eastings and Northings! Always read along the bottom (${target.eastingSquare}) before up the side (${target.northingSquare}).`,
        parsedEasting: eSq + 0.5,
        parsedNorthing: nSq + 0.5,
      };
    }
    if (eSq === target.eastingSquare + 1 || nSq === target.northingSquare + 1) {
      return {
        hit: false,
        nearMiss: true,
        targetId: null,
        message: `Almost! Remember to read the BOTTOM-LEFT corner lines of the square, not the top-right.`,
        parsedEasting: eSq + 0.5,
        parsedNorthing: nSq + 0.5,
      };
    }
    return {
      hit: false,
      nearMiss: false,
      targetId: null,
      message: `Grid square ${digitsOnly} doesn't contain ${target.name}. Trace down to the Easting line and left to the Northing line.`,
      parsedEasting: eSq + 0.5,
      parsedNorthing: nSq + 0.5,
    };
  }

  // 6-figure OS reference: EEeNNn
  const eSq = Number(digitsOnly.slice(0, 2));
  const eTenth = Number(digitsOnly.slice(2, 3));
  const nSq = Number(digitsOnly.slice(3, 5));
  const nTenth = Number(digitsOnly.slice(5, 6));

  const dE = Math.abs(eSq * 10 + eTenth - (target.eastingSquare * 10 + target.eastingTenth));
  const dN = Math.abs(nSq * 10 + nTenth - (target.northingSquare * 10 + target.northingTenth));

  if (dE === 0 && dN === 0) {
    return {
      hit: true,
      nearMiss: false,
      targetId: target.id,
      message: `Pinpoint 6-figure lock on ${target.name} (${digitsOnly})!`,
      parsedEasting: eSq + eTenth / 10,
      parsedNorthing: nSq + nTenth / 10,
    };
  }

  // Real UK GCSE/KS3 OS map marking accepts ±1 tenth tolerance!
  if (dE <= 1 && dN <= 1) {
    return {
      hit: true,
      nearMiss: true,
      targetId: target.id,
      message: `Locked ${target.name}! (${digitsOnly} is within ±1 tenth of exact ${formatOsRef(target, 6)} — GCSE exam precision!)`,
      parsedEasting: eSq + eTenth / 10,
      parsedNorthing: nSq + nTenth / 10,
    };
  }

  if (eSq === target.eastingSquare && nSq === target.northingSquare) {
    return {
      hit: false,
      nearMiss: true,
      targetId: null,
      message: `Right grid square (${eSq} / ${nSq}), now refine your tenths: count tenths right from ${eSq} and tenths up from ${nSq}.`,
      parsedEasting: eSq + eTenth / 10,
      parsedNorthing: nSq + nTenth / 10,
    };
  }

  return {
    hit: false,
    nearMiss: false,
    targetId: null,
    message: `Scan at ${digitsOnly} missed ${target.name}. Check the 2-digit Easting along the bottom and 2-digit Northing up the side first.`,
    parsedEasting: eSq + eTenth / 10,
    parsedNorthing: nSq + nTenth / 10,
  };
}

export function createGridHuntAttemptQuestion(
  mission: CartesianMission | OsMission,
  topics: DemoTopic[]
): { topicId: string; question: GeneratedQuestion } {
  const matchedTopic =
    topics.find((t) => t.slug === mission.topicSlug) ??
    topics.find((t) => t.subject_slug === mission.subjectSlug) ??
    topics[0];

  const isOs = mission.mode === "os_grid_4" || mission.mode === "os_grid_6";
  const expected = isOs
    ? formatOsRef((mission as OsMission).targets[0], mission.mode === "os_grid_4" ? 4 : 6)
    : `(${(mission as CartesianMission).probes[0].x}, ${(mission as CartesianMission).probes[0].y})`;

  const question: GeneratedQuestion = {
    id: `gh-${mission.id}`,
    primary_skill_slug: matchedTopic?.slug ?? mission.topicSlug,
    secondary_skill_slugs: [],
    question_type: "free_response",
    difficulty: mission.yearGroup === 7 ? 1 : mission.yearGroup === 8 ? 2 : 3,
    calculator_allowed: false,
    command_word: isOs ? "Locate" : "Plot",
    mark_value: 3,
    template_id: `grid_hunt:${mission.id}`,
    template_params_json: { mode: mission.mode },
    prompt_markdown: `Grid Hunt (${mission.title}): ${mission.briefing}`,
    diagram_spec: null,
    answer_spec: {
      check_mode: isOs ? "numeric" : "coordinate",
      expected_latex: expected,
    },
    worked_solution_steps: [],
    faded_step_indices: [],
    distractors_json: [],
    source: "seed",
    status: "verified_auto",
  };

  return {
    topicId: matchedTopic?.id ?? `${mission.subjectSlug}::${mission.topicSlug}`,
    question,
  };
}
