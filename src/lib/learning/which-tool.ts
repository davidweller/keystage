import type { DemoTopic } from "@/lib/demo-data";
import { generateFromTemplate } from "@/lib/math/templates";
import type {
  DiagramSpec,
  DifficultyTier,
  GeneratedQuestion,
  ReviewStateRecord,
  YearGroup,
} from "@/lib/types";

export type TriageSubjectFilter =
  | "mixed"
  | "ks3-maths"
  | "ks3-science"
  | "ks3-geography"
  | "ks3-computing";

export type TriageYearFilter = "all" | YearGroup;

export interface ToolChoice {
  id: string;
  label: string;
  formulaHint?: string;
  isCorrect: boolean;
  trapReason: string;
}

export interface MethodTriageCard {
  id: string;
  cardNumber: number;
  topicId: string;
  topicSlug: string;
  topicTitle: string;
  subjectSlug: string;
  subjectName: string;
  yearGroup: YearGroup;
  categoryBadge: string;
  prompt: string;
  diagramSpec: DiagramSpec | null;
  choices: ToolChoice[];
  whyItCracksIt: string;
  confusableContrastNote: string;
  confusableTopicTitles: string[];
  /** Optional real template question so she can "Now solve 1 of them" for full mastery credit */
  solvableQuestion: GeneratedQuestion | null;
}

export interface MethodTriageRound {
  id: string;
  seed: number;
  subjectFilter: TriageSubjectFilter;
  yearFilter: TriageYearFilter;
  cards: MethodTriageCard[];
  relaxedFilters: boolean;
}

interface CuratedTriageBlueprint {
  id: string;
  topicSlug: string;
  subjectSlug: Exclude<TriageSubjectFilter, "mixed">;
  categoryBadge: string;
  prompt: string;
  diagramSpec?: DiagramSpec;
  correctTool: { label: string; formulaHint?: string };
  distractorTools: Array<{
    label: string;
    formulaHint?: string;
    trapReason: string;
  }>;
  whyItCracksIt: string;
  confusableContrastNote: string;
  /** Optional override template_id if we want the exact matching live solve problem */
  solveTemplateId?: string;
}

const CURATED_TRIAGE_BANK: CuratedTriageBlueprint[] = [
  // === MATHS: Area vs Perimeter vs Volume vs Circumference ===
  {
    id: "maths-area-vs-perimeter-fence",
    topicSlug: "y7-maths-measures-area-volume",
    subjectSlug: "ks3-maths",
    categoryBadge: "Geometry • Measures",
    prompt:
      "A rectangular school garden is 14 m long and 9 m wide. How many metres of fencing are needed to go all the way around the outside edge?",
    correctTool: {
      label: "Perimeter",
      formulaHint: "Add all outer sides: 2(l + w)",
    },
    distractorTools: [
      {
        label: "Area of a Rectangle",
        formulaHint: "l × w",
        trapReason: "Area measures the flat turf inside (m²), not the fence around the edge (m).",
      },
      {
        label: "Volume of a Prism",
        formulaHint: "cross-section × length",
        trapReason: "Volume is for 3D space (m³), whereas fencing is a 1D boundary length.",
      },
      {
        label: "Pythagoras' Theorem",
        formulaHint: "a² + b² = c²",
        trapReason: "Pythagoras finds a diagonal or hypotenuse, not the total border around a rectangle.",
      },
    ],
    whyItCracksIt:
      "\"All the way around the outside edge\" asks for the total boundary length — that's Perimeter.",
    confusableContrastNote:
      "Area vs Perimeter: Area covers the inside (cm²/m²); Perimeter walks around the outside edge (cm/m).",
    solveTemplateId: "area-perimeter-prism",
  },
  {
    id: "maths-circle-area-vs-circumference",
    topicSlug: "y8-maths-circles-cylinders",
    subjectSlug: "ks3-maths",
    categoryBadge: "Geometry • Circles",
    prompt:
      "A circular pizza has a radius of 15 cm. How much pizza base (in cm²) needs to be covered with tomato sauce?",
    correctTool: {
      label: "Area of a Circle",
      formulaHint: "A = πr²",
    },
    distractorTools: [
      {
        label: "Circumference of a Circle",
        formulaHint: "C = πd or 2πr",
        trapReason: "Circumference measures the crust around the outside edge, not the flat surface inside.",
      },
      {
        label: "Volume of a Cylinder",
        formulaHint: "V = πr²h",
        trapReason: "No height/thickness is given and the unit is cm², so this is 2D area, not 3D volume.",
      },
      {
        label: "Area of a Triangle",
        formulaHint: "½ × b × h",
        trapReason: "This shape is circular, so you need π and the radius squared.",
      },
    ],
    whyItCracksIt:
      "Covering a flat circular surface in cm² uses Area of a Circle: A = πr².",
    confusableContrastNote:
      "Cherry pies are delicious (C = πd) vs Apple pies are too (A = πr²) — check whether you want the edge or the inside!",
    solveTemplateId: "circle-circumference-area",
  },
  // === MATHS: Angles — Alternate vs Co-interior vs Corresponding ===
  {
    id: "maths-angles-cointerior",
    topicSlug: "y8-maths-angles-parallel-polygons",
    subjectSlug: "ks3-maths",
    categoryBadge: "Geometry • Parallel Lines",
    prompt:
      "Lines AB and CD are parallel. Which angle rule connects the 118° angle and angle x inside the C-shape?",
    diagramSpec: {
      type: "parallel_lines_transversal",
      params: {
        given_angle: 118,
        unknown_label: "x",
        relationship: "co_interior",
      },
    },
    correctTool: {
      label: "Co-interior (C) Angles",
      formulaHint: "Add to 180° (supplementary)",
    },
    distractorTools: [
      {
        label: "Alternate (Z) Angles",
        formulaHint: "Equal angles",
        trapReason: "Alternate angles sit on opposite sides of the transversal in a Z-shape — these sit on the same side inside.",
      },
      {
        label: "Corresponding (F) Angles",
        formulaHint: "Equal angles",
        trapReason: "Corresponding angles occupy the same matching corner at each parallel line.",
      },
      {
        label: "Angles around a Point",
        formulaHint: "Add to 360°",
        trapReason: "These two angles are at different vertices along the transversal, not around one single point.",
      },
    ],
    whyItCracksIt:
      "Both angles sit on the same side of the transversal between the parallel lines — Co-interior (C) angles sum to 180°.",
    confusableContrastNote:
      "Alternate (Z) & Corresponding (F) angles are EQUAL, whereas Co-interior (C) angles ADD TO 180°!",
    solveTemplateId: "parallel-lines-angle",
  },
  {
    id: "maths-angles-alternate",
    topicSlug: "y8-maths-angles-parallel-polygons",
    subjectSlug: "ks3-maths",
    categoryBadge: "Geometry • Parallel Lines",
    prompt:
      "Lines AB and CD are parallel. Which rule unlocks angle x tucked inside the opposite corners of the Z-shape?",
    diagramSpec: {
      type: "parallel_lines_transversal",
      params: {
        given_angle: 62,
        unknown_label: "x",
        relationship: "alternate",
      },
    },
    correctTool: {
      label: "Alternate (Z) Angles",
      formulaHint: "Alternate angles are equal",
    },
    distractorTools: [
      {
        label: "Co-interior (C) Angles",
        formulaHint: "Add to 180°",
        trapReason: "Co-interior angles sit on the same side of the transversal, not opposite sides.",
      },
      {
        label: "Angles on a Straight Line",
        formulaHint: "Add to 180°",
        trapReason: "Angle x and 62° are at two different intersections, not adjacent on one straight line.",
      },
      {
        label: "Exterior Angle of a Polygon",
        formulaHint: "360° ÷ n",
        trapReason: "This diagram has parallel lines cut by a transversal, not a regular polygon.",
      },
    ],
    whyItCracksIt:
      "Angles on opposite sides of the transversal between parallel lines form a Z-shape — Alternate angles are equal!",
    confusableContrastNote:
      "Never subtract from 180° for Alternate (Z) angles — only Co-interior (C) and Straight Line angles sum to 180°.",
    solveTemplateId: "parallel-lines-angle",
  },
  // === MATHS: Triangles — Pythagoras vs SOHCAHTOA vs Triangle Area ===
  {
    id: "maths-right-triangle-pythagoras",
    topicSlug: "y7-maths-pythagoras-intro",
    subjectSlug: "ks3-maths",
    categoryBadge: "Geometry • Triangles",
    prompt:
      "A right-angled triangle has perpendicular sides 6 cm and 8 cm. You need the length of the longest side (x), and NO acute angles are given.",
    diagramSpec: {
      type: "right_triangle",
      params: {
        base_label: "8 cm",
        height_label: "6 cm",
        hypotenuse_label: "x",
      },
    },
    correctTool: {
      label: "Pythagoras' Theorem",
      formulaHint: "a² + b² = c²",
    },
    distractorTools: [
      {
        label: "Trigonometry (SOHCAHTOA)",
        formulaHint: "sin / cos / tan",
        trapReason: "SOHCAHTOA needs (or asks for) an acute angle — here you only have side lengths!",
      },
      {
        label: "Area of a Triangle",
        formulaHint: "½ × base × height",
        trapReason: "Area tells you the surface inside (24 cm²), not the length of the hypotenuse.",
      },
      {
        label: "Angles in a Triangle",
        formulaHint: "Sum to 180°",
        trapReason: "The 180° angle sum finds missing angles, not side lengths.",
      },
    ],
    whyItCracksIt:
      "Right-angled triangle + 2 known sides + find 3rd side (no acute angle involved) = Pythagoras' Theorem!",
    confusableContrastNote:
      "Pythagoras vs SOHCAHTOA: All sides only -> Pythagoras; involves an acute angle -> SOHCAHTOA!",
    solveTemplateId: "pythagoras-right-triangle",
  },
  {
    id: "maths-right-triangle-trig",
    topicSlug: "y9-maths-pythagoras-trigonometry",
    subjectSlug: "ks3-maths",
    categoryBadge: "Geometry • Triangles",
    prompt:
      "In a right-angled triangle, the hypotenuse is 12 cm and one acute angle is 34°. You need the length of the side opposite the 34° angle.",
    correctTool: {
      label: "Trigonometry (SOH — sin θ = O/H)",
      formulaHint: "O = H × sin(34°)",
    },
    distractorTools: [
      {
        label: "Pythagoras' Theorem",
        formulaHint: "a² + b² = c²",
        trapReason: "Pythagoras needs two known side lengths; here you only know one side and one acute angle.",
      },
      {
        label: "Cosine Ratio (CAH — cos θ = A/H)",
        formulaHint: "A = H × cos(θ)",
        trapReason: "CAH uses the Adjacent side, but this question asks for the Opposite side.",
      },
      {
        label: "Area of a Triangle",
        formulaHint: "½ × b × h",
        trapReason: "You don't know the base or height, and the question asks for a side length, not area.",
      },
    ],
    whyItCracksIt:
      "Right-angled triangle with an acute angle (34°), Hypotenuse (H), and unknown Opposite (O) -> SOH (sin)!",
    confusableContrastNote:
      "Side + Side -> Pythagoras; Side + Acute Angle -> SOHCAHTOA (label O, A, H first!).",
    solveTemplateId: "sohcahtoa-trig",
  },
  // === MATHS: Algebra — Expand vs Factorise vs Solve vs Rearrange ===
  {
    id: "maths-algebra-factorise",
    topicSlug: "y8-maths-algebra-expanding-equations-context",
    subjectSlug: "ks3-maths",
    categoryBadge: "Algebra • Manipulation",
    prompt:
      "Rewrite 12x + 18 as a product with a single bracket — taking out the highest common factor.",
    correctTool: {
      label: "Factorise (Single Bracket)",
      formulaHint: "HCF outside: 6(2x + 3)",
    },
    distractorTools: [
      {
        label: "Expand Brackets",
        formulaHint: "Multiply out terms",
        trapReason: "Expanding removes brackets; this question asks you to PUT brackets back in!",
      },
      {
        label: "Solve a Linear Equation",
        formulaHint: "Balance both sides for x = ...",
        trapReason: "There is no '=' sign! You can only solve an equation, not an expression.",
      },
      {
        label: "Collect Like Terms",
        formulaHint: "Combine matching powers",
        trapReason: "12x and 18 are unlike terms — you cannot add them together into 30x.",
      },
    ],
    whyItCracksIt:
      "\"Rewrite as a product with a bracket\" is the exact inverse of expanding — Factorise using the HCF!",
    confusableContrastNote:
      "Expand = remove brackets; Factorise = put brackets in; Solve = find the number value of x (needs an '=' sign).",
    solveTemplateId: "factorise-single-bracket",
  },
  {
    id: "maths-algebra-rearrange",
    topicSlug: "y9-maths-formulae-rearranging",
    subjectSlug: "ks3-maths",
    categoryBadge: "Algebra • Formulae",
    prompt:
      "Given the formula v = u + at, make t the subject of the formula (no numbers are substituted).",
    correctTool: {
      label: "Rearranging Formulae (Inverse Ops)",
      formulaHint: "Undo +u, then ÷a",
    },
    distractorTools: [
      {
        label: "Substitution",
        formulaHint: "Plug numbers into letters",
        trapReason: "No numeric values for v, u, or a are given — your answer stays algebraic.",
      },
      {
        label: "Factorising a Quadratic",
        formulaHint: "(x + p)(x + q)",
        trapReason: "There is no squared term (t²) here — it's a linear formula.",
      },
      {
        label: "Expanding Double Brackets",
        formulaHint: "FOIL / Grid method",
        trapReason: "There are no brackets to multiply out; you need to isolate the letter t.",
      },
    ],
    whyItCracksIt:
      "\"Make t the subject\" means use inverse operations on both sides to leave t alone on one side.",
    confusableContrastNote:
      "Rearranging keeps letters in the final answer; Solving produces a single number for x.",
    solveTemplateId: "rearrange-linear-formula",
  },
  // === MATHS: Statistics — Mean vs Median vs Mode vs Range ===
  {
    id: "maths-averages-median-outlier",
    topicSlug: "y7-maths-data-averages-charts",
    subjectSlug: "ks3-maths",
    categoryBadge: "Statistics • Averages",
    prompt:
      "Five pocket-money amounts are £4, £5, £5, £6, and £80. Which average best represents the typical value WITHOUT being pulled way up by the £80 outlier?",
    correctTool: {
      label: "Median",
      formulaHint: "Middle value when ordered",
    },
    distractorTools: [
      {
        label: "Mean",
        formulaHint: "Sum ÷ count",
        trapReason: "The Mean includes the extreme £80 outlier, dragging the average up to £20 (unfairly high!).",
      },
      {
        label: "Range",
        formulaHint: "Max − Min",
        trapReason: "Range measures spread/consistency, not an average (and £80 − £4 = £76 is distorted by the outlier too).",
      },
      {
        label: "Theoretical Probability",
        formulaHint: "Favourable ÷ Total",
        trapReason: "This is a data summary question, not a likelihood/chance calculation.",
      },
    ],
    whyItCracksIt:
      "The Median looks only at the middle position in ordered data, so extreme outliers can't skew it!",
    confusableContrastNote:
      "Mean uses every value (sensitive to outliers); Median ignores extreme values; Range measures spread, NOT average!",
    solveTemplateId: "averages-mean-median-range",
  },
  // === MATHS: Percentages & Proportion ===
  {
    id: "maths-compound-multiplier",
    topicSlug: "y9-maths-ratio-percentages-problem-solving",
    subjectSlug: "ks3-maths",
    categoryBadge: "Number • Percentages",
    prompt:
      "£500 is invested in a savings account paying 4% compound interest every year for 3 years. Which method cracks the final balance in one clean step?",
    correctTool: {
      label: "Compound Multiplier Power",
      formulaHint: "500 × 1.04³",
    },
    distractorTools: [
      {
        label: "Simple Interest (4% × 3)",
        formulaHint: "500 × 0.12 + 500",
        trapReason: "Simple interest ignores the interest earned on previous years' interest!",
      },
      {
        label: "Ratio Sharing",
        formulaHint: "Total ÷ sum of parts",
        trapReason: "Ratio sharing splits a fixed pot into parts; compound interest grows repeatedly by a percentage.",
      },
      {
        label: "Reverse Percentage",
        formulaHint: "New ÷ multiplier",
        trapReason: "Reverse percentage works backwards to find an original price, whereas here you know the starting £500.",
      },
    ],
    whyItCracksIt:
      "Repeated percentage growth each year multiplies by (1 + r)^n -> 500 × 1.04³.",
    confusableContrastNote:
      "Compound interest multiplies by multiplierⁿ; Simple interest just adds the same fixed amount each year.",
    solveTemplateId: "percentage-change-multiplier",
  },
  // === SCIENCE / PHYSICS: Speed vs Density vs Pressure vs Moment ===
  {
    id: "phys-speed-vs-density-vs-pressure-speed",
    topicSlug: "y7-phys-forces-1",
    subjectSlug: "ks3-science",
    categoryBadge: "Physics • Motion",
    prompt:
      "A sprinter runs 200 m in 25 seconds at a steady pace. Which formula cracks how fast she is running?",
    correctTool: {
      label: "Speed = Distance ÷ Time",
      formulaHint: "v = d ÷ t (m/s)",
    },
    distractorTools: [
      {
        label: "Density = Mass ÷ Volume",
        formulaHint: "ρ = m ÷ V (kg/m³)",
        trapReason: "Density compares how tightly packed matter is (mass & volume), not motion over time.",
      },
      {
        label: "Pressure = Force ÷ Area",
        formulaHint: "P = F ÷ A (N/m²)",
        trapReason: "Pressure needs a Force in Newtons acting over a surface Area, not metres and seconds.",
      },
      {
        label: "Moment = Force × Distance",
        formulaHint: "M = F × d (N m)",
        trapReason: "Moments measure the turning effect of a force around a pivot — no force or pivot is given here.",
      },
    ],
    whyItCracksIt:
      "Distance (200 m) and Time (25 s) plug straight into Speed = Distance ÷ Time.",
    confusableContrastNote:
      "Speed (d/t), Density (m/V), and Pressure (F/A) all share the same 3-part triangle shape — check the UNITS first!",
    solveTemplateId: "science-speed-distance-time",
  },
  {
    id: "phys-density-block",
    topicSlug: "y9-phys-gcse-particle-thermal",
    subjectSlug: "ks3-science",
    categoryBadge: "Physics • Matter",
    prompt:
      "A metal cube has a mass of 540 g and a volume of 200 cm³. Which formula tells you whether it will sink or float by finding its compactness?",
    correctTool: {
      label: "Density = Mass ÷ Volume",
      formulaHint: "ρ = m ÷ V (g/cm³)",
    },
    distractorTools: [
      {
        label: "Pressure = Force ÷ Area",
        formulaHint: "P = F ÷ A (Pa)",
        trapReason: "Pressure uses Force (N) and contact Area (m²), not mass (g) and volume (cm³).",
      },
      {
        label: "Weight = Mass × Gravity",
        formulaHint: "W = m × g (N)",
        trapReason: "Weight gives the gravitational pull in Newtons, not how compact the material is per cm³.",
      },
      {
        label: "Speed = Distance ÷ Time",
        formulaHint: "v = d ÷ t (m/s)",
        trapReason: "The cube isn't travelling a distance over time.",
      },
    ],
    whyItCracksIt:
      "Mass (g) and Volume (cm³) are the exact inputs for Density = Mass ÷ Volume.",
    confusableContrastNote:
      "Speed vs Density vs Pressure: m & V -> Density; d & t -> Speed; F & A -> Pressure!",
    solveTemplateId: "science-density-mass-volume",
  },
  {
    id: "phys-pressure-snowshoes",
    topicSlug: "y8-phys-forces-2",
    subjectSlug: "ks3-science",
    categoryBadge: "Physics • Forces",
    prompt:
      "A hiker weighing 600 N stands on snowshoes with a total contact area of 0.4 m². Which formula calculates how hard she pushes down on each square metre of snow?",
    correctTool: {
      label: "Pressure = Force ÷ Area",
      formulaHint: "P = F ÷ A (N/m² or Pa)",
    },
    distractorTools: [
      {
        label: "Moment = Force × Distance",
        formulaHint: "M = F × d (N m)",
        trapReason: "Moments are for turning forces around a pivot (levers/seesaws), not spreading force over an area.",
      },
      {
        label: "Density = Mass ÷ Volume",
        formulaHint: "ρ = m ÷ V",
        trapReason: "You have Force (N) and Area (m²), not Mass (kg) and Volume (m³).",
      },
      {
        label: "Speed = Distance ÷ Time",
        formulaHint: "v = d ÷ t",
        trapReason: "The hiker is standing still — this is about force spread over surface area.",
      },
    ],
    whyItCracksIt:
      "Force (600 N) spread over a surface Area (0.4 m²) = Pressure (P = F ÷ A).",
    confusableContrastNote:
      "Force × perpendicular distance = Moment (turning); Force ÷ Area = Pressure (squashing/sinking)!",
    solveTemplateId: "science-moments-pressure",
  },
  {
    id: "phys-ohms-vs-waves",
    topicSlug: "y8-phys-electricity-thermal-2",
    subjectSlug: "ks3-science",
    categoryBadge: "Physics • Electricity",
    prompt:
      "A filament lamp has a resistance of 15 Ω and a current of 0.8 A flows through it. Which formula finds the potential difference across the lamp?",
    correctTool: {
      label: "Ohm's Law (V = I × R)",
      formulaHint: "Voltage = Current × Resistance",
    },
    distractorTools: [
      {
        label: "Wave Speed (v = f × λ)",
        formulaHint: "Speed = Frequency × Wavelength",
        trapReason: "v = fλ is for sound/light waves (Hz and m), not electric circuits (A and Ω).",
      },
      {
        label: "Efficiency = Useful ÷ Total",
        formulaHint: "× 100%",
        trapReason: "Efficiency compares energy or power output to input, not current and resistance.",
      },
      {
        label: "Thermal Energy (E = m c Δθ)",
        formulaHint: "Specific Heat Capacity",
        trapReason: "No mass or temperature change is given — this is a circuit calculation.",
      },
    ],
    whyItCracksIt:
      "Current (I in Amps) and Resistance (R in Ohms) combine via Ohm's Law: V = I × R.",
    confusableContrastNote:
      "Don't mix up V (Potential Difference in Volts) with v (wave speed in m/s)!",
    solveTemplateId: "science-ohms-law",
  },
  {
    id: "bio-magnification",
    topicSlug: "y7-bio-cells",
    subjectSlug: "ks3-science",
    categoryBadge: "Biology • Microscopy",
    prompt:
      "A student draws a cheek cell 45 mm wide in her notebook. Under the microscope the real cell is 0.05 mm wide. Which formula cracks the magnification?",
    correctTool: {
      label: "Magnification = Image ÷ Actual",
      formulaHint: "I = A × M (IAM triangle)",
    },
    distractorTools: [
      {
        label: "Chromatography Rf Value",
        formulaHint: "spot distance ÷ solvent front",
        trapReason: "Rf is for separating ink mixtures in Chemistry, not microscope images.",
      },
      {
        label: "Efficiency Formula",
        formulaHint: "useful ÷ total × 100%",
        trapReason: "Efficiency compares energy transfers, not drawing size to real cell size.",
      },
      {
        label: "Density Formula",
        formulaHint: "mass ÷ volume",
        trapReason: "Both measurements are lengths (mm), not mass and volume.",
      },
    ],
    whyItCracksIt:
      "Image size (45 mm) ÷ Actual size (0.05 mm) uses the IAM Magnification triangle!",
    confusableContrastNote:
      "Always convert Image and Actual to the SAME unit (mm or µm) before dividing: M = I ÷ A.",
    solveTemplateId: "science-magnification",
  },
  // === GEOGRAPHY: UK Command-Word & Fieldwork Method Triage ===
  {
    id: "geog-command-describe-vs-explain",
    topicSlug: "y8-geog-extreme-weather",
    subjectSlug: "ks3-geography",
    categoryBadge: "Geography • Command Word",
    prompt:
      "Exam prompt: \"DESCRIBE the pattern of global temperature anomalies shown on the line graph from 1950 to 2020 (2 marks).\" Which answering method cracks this?",
    correctTool: {
      label: "TEA Pattern Method (Trend, Evidence, Anomaly)",
      formulaHint: "Say WHAT the graph shows + quote data",
    },
    distractorTools: [
      {
        label: "Cause & Mechanism Chain ('because / therefore')",
        formulaHint: "Explain WHY it happens",
        trapReason: "Giving reasons like greenhouse gases earns 0 marks on a pure 'Describe the graph' question — save 'because' for EXPLAIN!",
      },
      {
        label: "Balanced Argument + Conclusion",
        formulaHint: "Weigh pros/cons -> judgement",
        trapReason: "Weighing both sides is for EVALUATE / ASSESS (6–9 mark) essays, not a 2-mark graph description.",
      },
      {
        label: "Single-Word Recall",
        formulaHint: "Name 1 fact only",
        trapReason: "A single word fits 'State' or 'Identify' (1 mark), not a 2-mark pattern description.",
      },
    ],
    whyItCracksIt:
      "DESCRIBE means 'say what you see' — state the overall Trend, quote exact Evidence/numbers, and note any Anomaly (TEA).",
    confusableContrastNote:
      "DESCRIBE = WHAT is happening (data/pattern); EXPLAIN = WHY it happens (causes & processes using 'because')!",
  },
  {
    id: "geog-command-explain",
    topicSlug: "y9-geog-gcse-tectonic-hazards",
    subjectSlug: "ks3-geography",
    categoryBadge: "Geography • Command Word",
    prompt:
      "Exam prompt: \"EXPLAIN why composite volcanoes form at destructive plate margins (4 marks).\" Which answering strategy unlocks all 4 marks?",
    correctTool: {
      label: "Developed Cause-Effect Chain",
      formulaHint: "Process step -> 'so / because / therefore' -> outcome",
    },
    distractorTools: [
      {
        label: "TEA Graph Pattern",
        formulaHint: "Trend, Evidence, Anomaly",
        trapReason: "TEA is for describing a map or graph; EXPLAIN requires scientific causes and mechanisms.",
      },
      {
        label: "Compare Connectives Only",
        formulaHint: "'Whereas / both / similarly'",
        trapReason: "Compare connectives highlight similarities & differences between two places — this prompt asks WHY one landform occurs.",
      },
      {
        label: "Weigh Pros & Cons + Opinion",
        formulaHint: "Evaluate / To what extent",
        trapReason: "You aren't judging whether volcanoes are 'good or bad'; you're explaining the physical subduction process.",
      },
    ],
    whyItCracksIt:
      "EXPLAIN demands causes and links: oceanic plate subducts -> melts -> viscous magma rises -> explosive eruptions build steep layers.",
    confusableContrastNote:
      "Describe vs Explain: Never stop at saying what a volcano looks like — connect every point with 'because' or 'leading to'!",
  },
  {
    id: "geog-command-evaluate",
    topicSlug: "y8-geog-challenging-coastline",
    subjectSlug: "ks3-geography",
    categoryBadge: "Geography • Command Word",
    prompt:
      "Exam prompt: \"EVALUATE the use of hard engineering (sea walls & groynes) to protect Torbay's coastline (6 marks).\" Which method cracks top-band marks?",
    correctTool: {
      label: "Balanced Pros & Cons + Justified Judgement",
      formulaHint: "Benefits vs drawbacks + overall verdict",
    },
    distractorTools: [
      {
        label: "One-Sided List of Benefits",
        formulaHint: "Only positives",
        trapReason: "EVALUATE caps one-sided answers in the lower band — you MUST weigh limitations (cost, downdrift erosion) too.",
      },
      {
        label: "Pure Description of a Sea Wall",
        formulaHint: "What it looks like",
        trapReason: "Describing curved concrete doesn't judge how effective or sustainable the strategy is.",
      },
      {
        label: "4-Figure Grid Reference",
        formulaHint: "Along the corridor, up the stairs",
        trapReason: "Grid references locate a square on an OS map; they don't answer a 6-mark evaluation.",
      },
    ],
    whyItCracksIt:
      "EVALUATE always needs BOTH sides (strengths + weaknesses with place-specific detail) AND a clear justified conclusion.",
    confusableContrastNote:
      "Explain vs Evaluate: Explain gives causes; Evaluate weighs evidence for & against and reaches a verdict!",
  },
  {
    id: "geog-command-compare",
    topicSlug: "y8-geog-unequal-world",
    subjectSlug: "ks3-geography",
    categoryBadge: "Geography • Command Word",
    prompt:
      "Exam prompt: \"COMPARE the life expectancy and GNI per capita of an HIC and an LIC using Figure 2 (3 marks).\" Which structure scores full marks?",
    correctTool: {
      label: "Direct Comparison Connectives + Data",
      formulaHint: "Use 'higher than / whereas / both' with figures",
    },
    distractorTools: [
      {
        label: "Two Separate Unlinked Paragraphs",
        formulaHint: "HIC alone, then LIC alone",
        trapReason: "Writing about each country separately without comparative words ('whereas', 'higher than') loses comparison marks!",
      },
      {
        label: "Evaluate Policy Options",
        formulaHint: "Pros/cons + judgement",
        trapReason: "The question asks you to compare two data sets, not debate aid policy.",
      },
      {
        label: "Pure Process Explanation",
        formulaHint: "Explain causes without quoting differences",
        trapReason: "COMPARE focuses on similarities and differences first, backed by Figure 2 numbers.",
      },
    ],
    whyItCracksIt:
      "COMPARE rewards explicit comparative language ('whereas', 'double', 'both') paired directly with numbers from the figure.",
    confusableContrastNote:
      "Describe vs Compare: Always link BOTH places in the same sentence using 'whereas', 'higher than', or 'similarly'!",
  },
  // === COMPUTING: Data Rep & Programming Constructs ===
  {
    id: "cs-binary-vs-bitmap",
    topicSlug: "y8-cs-binary-data-representation",
    subjectSlug: "ks3-computing",
    categoryBadge: "Computing • Data Rep",
    prompt:
      "A sprite image is 64 pixels wide, 32 pixels tall, and uses 4-bit colour depth. Which formula cracks its uncompressed file size in bits?",
    correctTool: {
      label: "Bitmap File Size",
      formulaHint: "width × height × colour depth",
    },
    distractorTools: [
      {
        label: "Binary Place Values (128..1)",
        formulaHint: "Convert 8-bit binary to denary",
        trapReason: "Binary place values convert a single number, not the total bits across a 2D pixel grid.",
      },
      {
        label: "Hexadecimal Nibbles",
        formulaHint: "Split byte into two 4-bit halves",
        trapReason: "Hexadecimal shortens binary values for humans; it doesn't calculate image storage size.",
      },
      {
        label: "Sound File Size",
        formulaHint: "sample rate × bit depth × duration",
        trapReason: "That formula is for audio recordings (Hz & seconds), not pixel width and height.",
      },
    ],
    whyItCracksIt:
      "Width (64) × Height (32) gives total pixels, then × colour depth (4 bits per pixel) = total bits!",
    confusableContrastNote:
      "Bitmap size (w × h × depth) vs Sound size (rate × depth × seconds) — divide by 8 for Bytes!",
    solveTemplateId: "cs-bitmap-storage",
  },
  {
    id: "cs-loop-vs-selection",
    topicSlug: "y8-cs-python-loops-turtle",
    subjectSlug: "ks3-computing",
    categoryBadge: "Computing • Python",
    prompt:
      "You want a Python program to keep asking a user for a PIN until they type the right one (could take 1 try or 10 tries). Which construct cracks this?",
    correctTool: {
      label: "while Loop (Condition-Controlled)",
      formulaHint: "while pin != secret:",
    },
    distractorTools: [
      {
        label: "if / elif / else (Selection)",
        formulaHint: "Checks once and moves on",
        trapReason: "An if-statement only checks ONCE — it won't repeat if the user gets the PIN wrong.",
      },
      {
        label: "for i in range(n) Loop",
        formulaHint: "Count-controlled fixed repeats",
        trapReason: "A for-loop is best when you know the exact number of repeats in advance — here you don't!",
      },
      {
        label: "Variable Casting (int())",
        formulaHint: "Converts string to integer",
        trapReason: "Casting changes data type, but doesn't control repeating a block of code.",
      },
    ],
    whyItCracksIt:
      "Unknown number of repeats until a condition becomes True -> Condition-controlled `while` loop!",
    confusableContrastNote:
      "if = branch ONCE; for = repeat a KNOWN number of times; while = repeat UNTIL a condition changes!",
    solveTemplateId: "cs-python-loop-trace",
  },
];

const ROUND_CARD_COUNT = 6;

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

export interface BuildMethodTriageOptions {
  topics: DemoTopic[];
  reviewStates?: Record<string, ReviewStateRecord>;
  subjectFilter?: TriageSubjectFilter;
  yearFilter?: TriageYearFilter;
  unlockedOnly?: boolean;
  seed?: number;
}

/**
 * Builds a snappy 6-card "Which Tool?" Method Triage round using confusable_with links
 * across Maths, Science, Geography (command words), and Computing, plus optional live
 * solvable questions for the end-of-round "Now solve 1 of them" full-mastery challenge.
 */
export function buildMethodTriageRound(
  options: BuildMethodTriageOptions
): MethodTriageRound {
  const {
    topics,
    reviewStates,
    subjectFilter = "mixed",
    yearFilter = "all",
    unlockedOnly = false,
    seed = 1,
  } = options;

  const rng = mulberry32(seed * 6151 + 19);
  const topicBySlug = new Map(topics.map((t) => [t.slug, t]));
  const topicById = new Map(topics.map((t) => [t.id, t]));

  const hydrated = CURATED_TRIAGE_BANK.map((bp) => {
    const topic = topicBySlug.get(bp.topicSlug);
    if (!topic) return null;
    return { bp, topic };
  }).filter((x): x is { bp: CuratedTriageBlueprint; topic: DemoTopic } =>
    Boolean(x)
  );

  let pool = hydrated.filter(({ bp, topic }) => {
    if (subjectFilter !== "mixed" && bp.subjectSlug !== subjectFilter) {
      return false;
    }
    if (yearFilter !== "all" && topic.year_group !== yearFilter) {
      return false;
    }
    if (unlockedOnly && topic.unlock_state === "locked") {
      return false;
    }
    return true;
  });

  let relaxedFilters = false;
  if (pool.length < 4) {
    relaxedFilters = true;
    pool = hydrated.filter(({ bp }) =>
      subjectFilter === "mixed" ? true : bp.subjectSlug === subjectFilter
    );
  }
  if (pool.length === 0) {
    pool = hydrated;
  }

  // Spread nicely across subjects in Mixed mode
  let picked: Array<{ bp: CuratedTriageBlueprint; topic: DemoTopic }> = [];
  const targetCount = Math.min(ROUND_CARD_COUNT, pool.length);

  if (subjectFilter === "mixed") {
    const bySubj = new Map<string, Array<{ bp: CuratedTriageBlueprint; topic: DemoTopic }>>();
    for (const entry of seededShuffle(pool, rng)) {
      const list = bySubj.get(entry.bp.subjectSlug) ?? [];
      list.push(entry);
      bySubj.set(entry.bp.subjectSlug, list);
    }
    const subjOrder = seededShuffle(
      ["ks3-maths", "ks3-science", "ks3-geography", "ks3-computing"],
      rng
    );
    let idx = 0;
    while (picked.length < targetCount) {
      const s = subjOrder[idx % subjOrder.length];
      const bucket = bySubj.get(s);
      if (bucket && bucket.length > 0) {
        picked.push(bucket.shift()!);
      } else {
        const nextAny = seededShuffle(pool, rng).find(
          (cand) => !picked.some((p) => p.bp.id === cand.bp.id)
        );
        if (!nextAny) break;
        picked.push(nextAny);
      }
      idx++;
    }
  } else {
    picked = seededShuffle(pool, rng).slice(0, targetCount);
  }

  const cards: MethodTriageCard[] = picked.map(({ bp, topic }, idx) => {
    const choices: ToolChoice[] = seededShuffle(
      [
        {
          id: `${bp.id}-correct`,
          label: bp.correctTool.label,
          formulaHint: bp.correctTool.formulaHint,
          isCorrect: true,
          trapReason: bp.whyItCracksIt,
        },
        ...bp.distractorTools.map((d, dIdx) => ({
          id: `${bp.id}-dist-${dIdx}`,
          label: d.label,
          formulaHint: d.formulaHint,
          isCorrect: false,
          trapReason: d.trapReason,
        })),
      ],
      rng
    );

    const confusableTopicTitles = topic.confusable_topic_ids
      .map((cid) => topicById.get(cid)?.title)
      .filter((t): t is string => Boolean(t));

    const solveTemplateId = bp.solveTemplateId ?? topic.template_id ?? null;
    let solvableQuestion: GeneratedQuestion | null = null;
    if (solveTemplateId) {
      const tier: DifficultyTier =
        reviewStates?.[topic.skill_id]?.difficulty_tier ?? 2;
      try {
        solvableQuestion = generateFromTemplate(
          solveTemplateId,
          tier,
          seed * 997 + idx * 71
        );
      } catch {
        solvableQuestion = null;
      }
    }

    return {
      id: `triage-${seed}-${idx + 1}-${bp.id}`,
      cardNumber: idx + 1,
      topicId: topic.id,
      topicSlug: topic.slug,
      topicTitle: topic.title,
      subjectSlug: topic.subject_slug,
      subjectName: topic.subject_name,
      yearGroup: topic.year_group,
      categoryBadge: bp.categoryBadge,
      prompt: bp.prompt,
      diagramSpec: bp.diagramSpec ?? null,
      choices,
      whyItCracksIt: bp.whyItCracksIt,
      confusableContrastNote: bp.confusableContrastNote,
      confusableTopicTitles,
      solvableQuestion,
    };
  });

  return {
    id: `triage-round-${subjectFilter}-${yearFilter}-${seed}`,
    seed,
    subjectFilter,
    yearFilter,
    cards,
    relaxedFilters,
  };
}

export function createTriageAttemptQuestion(
  card: MethodTriageCard,
  roundId: string
): GeneratedQuestion {
  const correctChoice = card.choices.find((c) => c.isCorrect);
  return {
    id: `triage-q-${roundId}-${card.cardNumber}`,
    primary_skill_slug: card.topicSlug,
    secondary_skill_slugs: [],
    question_type: "mcq",
    difficulty: 2,
    calculator_allowed: false,
    command_word: "Identify",
    mark_value: 1,
    template_id: null,
    template_params_json: {
      triage_round_id: roundId,
      category: card.categoryBadge,
    },
    prompt_markdown: `Which method/formula cracks this? ${card.prompt}`,
    diagram_spec: card.diagramSpec,
    answer_spec: {
      check_mode: "numeric",
      expected_latex: correctChoice?.label ?? card.topicTitle,
      unit: null,
      require_unit: false,
    },
    worked_solution_steps: [
      {
        step_number: 1,
        explanation: card.whyItCracksIt,
      },
      {
        step_number: 2,
        explanation: card.confusableContrastNote,
      },
    ],
    faded_step_indices: [],
    distractors_json: card.choices
      .filter((c) => !c.isCorrect)
      .map((c) => ({
        latex: c.label,
        misconception_tag: `method-triage:${card.topicSlug}`,
        feedback: c.trapReason,
      })),
    hint_principle: card.confusableContrastNote,
    source: "seed",
    status: "verified_auto",
  };
}

export function listMethodTriageCount(): number {
  return CURATED_TRIAGE_BANK.length;
}
