import type { DifficultyTier, GeneratedQuestion } from "@/lib/types";

/**
 * Safe, version-controlled TypeScript question generator registry.
 * Replaces arbitrary DB-stored JS `template_code` with deterministic,
 * unit-tested generators keyed by `template_id` + seeded parameters.
 */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function lcmPair(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b);
}

interface RawDistractor {
  latex: string;
  misconception_tag: string;
  feedback: string;
}

function dedupeDistractors(
  expectedLatex: string,
  candidates: RawDistractor[],
  limit = 3
): RawDistractor[] {
  const seen = new Set<string>([expectedLatex.trim()]);
  const out: RawDistractor[] = [];
  for (const cand of candidates) {
    const key = cand.latex.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(cand);
    if (out.length >= limit) break;
  }
  return out;
}

export type TemplateGenerator = (
  difficulty: DifficultyTier,
  seed?: number
) => GeneratedQuestion;

export const TEMPLATE_REGISTRY: Record<string, TemplateGenerator> = {
  /**
   * 1. Angles in Parallel Lines (Year 8 Geometry)
   */
  "parallel-lines-angle": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const relationships =
      difficulty === 1
        ? (["alternate", "corresponding"] as const)
        : (["alternate", "corresponding", "co_interior"] as const);
    const rel = pick(rng, relationships);
    const given = randInt(rng, 35, 140);
    // Avoid 90° so alternate (90) and co-interior (90) distractors never collide!
    const safeGiven = given === 90 ? 65 : given;
    const expected = rel === "co_interior" ? 180 - safeGiven : safeGiven;
    const otherRule = rel === "co_interior" ? safeGiven : 180 - safeGiven;

    const ruleName =
      rel === "alternate"
        ? "alternate (Z)"
        : rel === "corresponding"
          ? "corresponding (F)"
          : "co-interior (C)";

    const ruleStatement =
      rel === "co_interior"
        ? `Co-interior angles add up to 180°, so x = 180° − ${safeGiven}° = ${expected}°.`
        : `${ruleName[0].toUpperCase() + ruleName.slice(1)} angles are equal, so x = ${expected}°.`;

    const distractors = dedupeDistractors(String(expected), [
      {
        latex: String(otherRule),
        misconception_tag: "confused-alternate-cointerior",
        feedback:
          rel === "co_interior"
            ? "Careful! Co-interior (C) angles add to 180°—they aren't equal."
            : `Careful! ${ruleName[0].toUpperCase() + ruleName.slice(1)} angles are equal—you don't subtract from 180°.`,
      },
      ...(safeGiven < 90
        ? [
            {
              latex: String(90 - safeGiven),
              misconception_tag: "assumed-angles-add-to-90",
              feedback: "Parallel line angle rules use equality or 180°, not 90°.",
            },
          ]
        : [
            {
              latex: String(360 - safeGiven),
              misconception_tag: "subtracted-from-360",
              feedback: "Co-interior angles sum to 180°, not 360°.",
            },
          ]),
      {
        latex: String(Math.abs(180 - expected) === 0 ? expected + 15 : 180),
        misconception_tag: "stated-straight-line-total",
        feedback: "180° is the total of a straight line, not the single missing angle.",
      },
      {
        latex: String(expected + 10),
        misconception_tag: "arithmetic-slip",
        feedback: "Double-check your subtraction carefully.",
      },
    ]);

    return {
      id: `tpl-parallel-${seed}`,
      primary_skill_slug: "find-missing-angle-parallel-lines",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: difficulty === 3 ? 2 : 1,
      template_id: "parallel-lines-angle",
      template_params_json: { given_angle: safeGiven, relationship: rel, seed },
      prompt_markdown: `Lines AB and CD are parallel. Calculate the value of x.`,
      diagram_spec: {
        type: "parallel_lines_transversal",
        params: {
          given_angle: safeGiven,
          unknown_label: "x",
          relationship: rel,
        },
      },
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "°",
        require_unit: false,
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Identify the angle pair: x and ${safeGiven}° are ${ruleName} angles.`,
          expected_expression: null,
          flawed_explanation: `Identify the angle pair: x and ${safeGiven}° are ${
            rel === "co_interior" ? "alternate (Z)" : "co-interior (C)"
          } angles.`,
          is_flawed_step: true,
          mistake_reason: `Look at the shape made by the lines—these are ${ruleName} angles, not ${
            rel === "co_interior" ? "alternate" : "co-interior"
          } angles.`,
        },
        {
          step_number: 2,
          explanation: ruleStatement,
          expected_expression: String(expected),
          flawed_explanation:
            rel === "co_interior"
              ? `So x = ${safeGiven}°.`
              : `So x = 180° − ${safeGiven}° = ${180 - safeGiven}°.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: distractors,
      hint_principle:
        "Remember: Z-angles (alternate) and F-angles (corresponding) are equal; C-angles (co-interior) add to 180°.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 2. Solving Two-Step Linear Equations (Year 8 Algebra)
   */
  "linear-equation-two-step": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const a = difficulty === 1 ? randInt(rng, 2, 5) : randInt(rng, 3, 9);
    const x =
      difficulty === 1
        ? randInt(rng, 2, 10)
        : difficulty === 2
          ? randInt(rng, -6, 12)
          : randInt(rng, -12, 15);
    const safeX = x === 0 ? 4 : x;
    const b = randInt(rng, 2, 15);
    const isPlus = rng() > 0.5;
    const c = isPlus ? a * safeX + b : a * safeX - b;
    const eqText = `${a}x ${isPlus ? "+" : "−"} ${b} = ${c}`;
    const afterStep1 = isPlus ? c - b : c + b;
    const wrongSignStep1 = isPlus ? c + b : c - b;

    const distractors = dedupeDistractors(String(safeX), [
      {
        latex: String(Number((wrongSignStep1 / a).toFixed(2))),
        misconception_tag: "added-instead-of-subtracted",
        feedback: `Check your inverse operation: to undo "${isPlus ? "+" : "−"} ${b}", ${
          isPlus ? "subtract" : "add"
        } ${b} on both sides.`,
      },
      {
        latex: String(afterStep1),
        misconception_tag: "forgot-final-division",
        feedback: `You found ${a}x = ${afterStep1}, now divide both sides by ${a}!`,
      },
      {
        latex: String(-safeX),
        misconception_tag: "sign-error-solving",
        feedback: "Watch your negative sign when solving!",
      },
      {
        latex: String(safeX + a),
        misconception_tag: "arithmetic-slip",
        feedback: "Check each inverse step carefully.",
      },
    ]);

    return {
      id: `tpl-linear-${seed}`,
      primary_skill_slug: "solve-two-step-linear-equation",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Solve",
      mark_value: 2,
      template_id: "linear-equation-two-step",
      template_params_json: { a, b, c, isPlus, seed },
      prompt_markdown: `Solve the equation: ${eqText}`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(safeX),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `${isPlus ? "Subtract" : "Add"} ${b} ${isPlus ? "from" : "to"} both sides: ${a}x = ${afterStep1}`,
          expected_expression: String(afterStep1),
          flawed_explanation: `${isPlus ? "Add" : "Subtract"} ${b} on both sides: ${a}x = ${wrongSignStep1}`,
          is_flawed_step: true,
          mistake_reason: `To undo ${isPlus ? `+ ${b}` : `− ${b}`}, you must use the inverse operation (${isPlus ? `− ${b}` : `+ ${b}`}).`,
        },
        {
          step_number: 2,
          explanation: `Divide both sides by ${a}: x = ${safeX}`,
          expected_expression: String(safeX),
          flawed_explanation: `Divide both sides by ${a}: x = ${(wrongSignStep1 / a).toFixed(1)}`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: distractors,
      hint_principle:
        "Undo operations in reverse BIDMAS order: clear the constant term first, then divide by the coefficient of x.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 3. Factorising Single Brackets (Year 8 Algebra — tests structural AST grading!)
   */
  "factorise-single-bracket": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const hcf = difficulty === 1 ? randInt(rng, 2, 5) : randInt(rng, 3, 8);
    let m = difficulty === 1 ? 1 : randInt(rng, 1, 4);
    let k = randInt(rng, 2, 7);
    // Ensure m and k are coprime so `hcf` is strictly the HIGHEST common factor
    while (gcd(m, k) > 1) {
      k += 1;
    }
    const isPlus = difficulty === 1 ? true : rng() > 0.4;
    const term1Coeff = hcf * m;
    const term2 = hcf * k;
    const innerX = m === 1 ? "x" : `${m}x`;
    const sign = isPlus ? "+" : "-";
    const expanded = `${term1Coeff}x ${isPlus ? "+" : "−"} ${term2}`;
    const expectedLatex = `${hcf}(${innerX}${sign}${k})`;

    return {
      id: `tpl-factorise-${seed}`,
      primary_skill_slug: "factorise-single-bracket-linear",
      secondary_skill_slugs: [],
      question_type: "free_response",
      difficulty,
      calculator_allowed: false,
      command_word: "Factorise fully",
      mark_value: 2,
      template_id: "factorise-single-bracket",
      template_params_json: { hcf, m, k, isPlus, seed },
      prompt_markdown: `Factorise fully: ${expanded}`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "factorised",
        expected_latex: expectedLatex,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Find the highest common factor (HCF) of ${term1Coeff} and ${term2}, which is ${hcf}.`,
          expected_expression: String(hcf),
          flawed_explanation: `Take out 1 as the common factor.`,
          is_flawed_step: true,
          mistake_reason: `The HCF of ${term1Coeff} and ${term2} is ${hcf}.`,
        },
        {
          step_number: 2,
          explanation: `Divide each term by ${hcf}: ${term1Coeff}x ÷ ${hcf} = ${innerX} and ${term2} ÷ ${hcf} = ${k}, giving ${expectedLatex}.`,
          expected_expression: expectedLatex,
          flawed_explanation: `Write ${hcf}(${innerX} ${sign} ${term2}).`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(expectedLatex, [
        {
          latex: `${hcf}(${innerX}${sign}${term2})`,
          misconception_tag: "forgot-to-divide-second-term",
          feedback: `Remember to divide BOTH terms by ${hcf}—including ${term2}!`,
        },
        {
          latex: `${hcf}(${innerX}${isPlus ? "-" : "+"}${k})`,
          misconception_tag: "sign-error-factorising",
          feedback: "Check the sign inside the bracket matches the original expression.",
        },
        {
          latex: `${hcf}(${term1Coeff}x${sign}${k})`,
          misconception_tag: "forgot-to-divide-first-term",
          feedback: `Remember to divide ${term1Coeff}x by ${hcf} too!`,
        },
      ]),
      hint_principle:
        "Find the highest common factor (HCF) of both numbers, write it outside the bracket, and divide both terms by it.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 4. Adding Fractions with Unlike Denominators (Year 7 Prerequisite — tests simplified_fraction & classic misconception!)
   */
  "fraction-add-unlike": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const pairs: [number, number][] =
      difficulty === 1
        ? [
            [2, 4],
            [3, 6],
            [4, 8],
            [2, 6],
          ]
        : [
            [3, 4],
            [2, 5],
            [3, 5],
            [4, 6],
            [3, 8],
          ];
    const [d1, d2] = pick(rng, pairs);
    const n1 = randInt(rng, 1, d1 - 1);
    const n2 = randInt(rng, 1, d2 - 1);

    const rawNum = n1 * d2 + n2 * d1;
    const rawDen = d1 * d2;
    const g = gcd(rawNum, rawDen);
    const simpNum = rawNum / g;
    const simpDen = rawDen / g;
    const expectedLatex =
      simpDen === 1 ? String(simpNum) : `\\frac{${simpNum}}{${simpDen}}`;

    // Classic KS3 misconception: adding numerators and denominators directly!
    const badNum = n1 + n2;
    const badDen = d1 + d2;
    const badG = gcd(badNum, badDen);
    const badLatex = `\\frac{${badNum / badG}}{${badDen / badG}}`;

    const lcm = (d1 * d2) / gcd(d1, d2);
    const c1 = n1 * (lcm / d1);
    const c2 = n2 * (lcm / d2);

    return {
      id: `tpl-frac-${seed}`,
      primary_skill_slug: "add-fractions-unlike-denominators",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "fraction-add-unlike",
      template_params_json: { n1, d1, n2, d2, seed },
      prompt_markdown: `Calculate ${n1}/${d1} + ${n2}/${d2}. Give your answer in its simplest form.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "simplified_fraction",
        expected_latex: expectedLatex,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Find the lowest common denominator of ${d1} and ${d2}, which is ${lcm}: ${c1}/${lcm} + ${c2}/${lcm}.`,
          expected_expression: null,
          flawed_explanation: `Add the numerators and add the denominators: (${n1} + ${n2}) / (${d1} + ${d2}) = ${badNum}/${badDen}.`,
          is_flawed_step: true,
          mistake_reason: "You can never add denominators directly—find a common denominator first!",
        },
        {
          step_number: 2,
          explanation: `Add the numerators to get ${c1 + c2}/${lcm}${
            simpDen !== lcm ? `, then simplify to ${simpDen === 1 ? simpNum : `${simpNum}/${simpDen}`}` : ""
          }.`,
          expected_expression: expectedLatex,
          flawed_explanation: `Simplify ${badNum}/${badDen}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(expectedLatex, [
        {
          latex: badLatex,
          misconception_tag: "added-denominators-directly",
          feedback: "Watch out! Never add the denominators—convert both fractions to a common denominator first.",
        },
        {
          latex: `\\frac{${n1 + n2}}{${lcm}}`,
          misconception_tag: "forgot-to-scale-numerators",
          feedback: "When you scale a denominator to the LCM, multiply its numerator by the same factor!",
        },
        {
          latex: `\\frac{${c1 + c2 + 1}}{${lcm}}`,
          misconception_tag: "arithmetic-slip-numerator",
          feedback: "Double-check your numerator addition after finding the common denominator.",
        },
        {
          latex: `\\frac{${Math.max(1, c1 + c2 - 1)}}{${lcm}}`,
          misconception_tag: "arithmetic-slip-numerator",
          feedback: "Double-check your numerator addition after finding the common denominator.",
        },
      ]),
      hint_principle:
        "Find a common denominator first, convert both numerators, add the numerators only, and simplify.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 5. Standard Form Conversion (Year 9 — tests standard_form AST check!)
   */
  "standard-form-convert": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const digits = difficulty === 1 ? randInt(rng, 2, 9) : randInt(rng, 12, 95);
    const mantissa = digits < 10 ? digits : Number((digits / 10).toFixed(1));
    const power = difficulty === 3 ? -randInt(rng, 2, 5) : randInt(rng, 3, 6);
    const ordinary =
      power > 0
        ? Math.round(mantissa * 10 ** power).toLocaleString("en-GB")
        : (mantissa * 10 ** power).toFixed(Math.abs(power) + (digits >= 10 ? 1 : 0));

    const expectedLatex = `${mantissa} \\times 10^{${power}}`;

    return {
      id: `tpl-stdform-${seed}`,
      primary_skill_slug: "convert-to-standard-form",
      secondary_skill_slugs: [],
      question_type: "free_response",
      difficulty,
      calculator_allowed: false,
      command_word: "Write",
      mark_value: 1,
      template_id: "standard-form-convert",
      template_params_json: { mantissa, power, seed },
      prompt_markdown: `Write ${ordinary} in standard form.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "standard_form",
        expected_latex: expectedLatex,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Move the decimal point so the first number is between 1 and 10: ${mantissa}.`,
          expected_expression: String(mantissa),
        },
        {
          step_number: 2,
          explanation: `Count how many places the decimal point moved (${Math.abs(power)} places ${
            power > 0 ? "left → positive power" : "right → negative power"
          }): ${mantissa} × 10^${power}.`,
          expected_expression: expectedLatex,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(expectedLatex, [
        {
          latex: `${mantissa} \\times 10^{${power + 1}}`,
          misconception_tag: "counted-zeros-instead-of-place-value",
          feedback: "Count place-value shifts from the decimal point, not just the number of zeros.",
        },
        {
          latex: `${mantissa} \\times 10^{${power - 1}}`,
          misconception_tag: "off-by-one-power-of-10",
          feedback: "Count the exact number of places the decimal point moved.",
        },
        {
          latex: `${mantissa} \\times 10^{${-power}}`,
          misconception_tag: "wrong-sign-exponent",
          feedback:
            power > 0
              ? "Numbers bigger than 10 use a positive power of 10."
              : "Small decimals between 0 and 1 use a negative power of 10.",
        },
      ]),
      hint_principle: "Standard form is a × 10ⁿ where 1 ≤ a < 10 and n is an integer.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 6. Angles on a Straight Line (Year 7 Geometry — uses straight_line_angles SVG)
   */
  "straight-line-angle": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const given =
      difficulty === 1
        ? randInt(rng, 4, 28) * 5
        : difficulty === 2
          ? randInt(rng, 25, 155)
          : randInt(rng, 18, 162);
    const safeGiven = given === 90 ? 68 : given;
    const expected = 180 - safeGiven;

    const distractors = dedupeDistractors(String(expected), [
      {
        latex: String(safeGiven),
        misconception_tag: "assumed-angles-equal",
        feedback: "Angles on a straight line add up to 180°—they are only equal when both are 90°.",
      },
      {
        latex: String(Math.abs(90 - safeGiven) || 35),
        misconception_tag: "assumed-angles-add-to-90",
        feedback: "A straight line is 180°, not a 90° right angle.",
      },
      {
        latex: String(360 - safeGiven),
        misconception_tag: "subtracted-from-360",
        feedback: "360° is a full turn around a point; a straight line is half a turn (180°).",
      },
    ]);

    return {
      id: `tpl-straight-line-${seed}`,
      primary_skill_slug: "angles-on-straight-line-and-shapes",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 1,
      template_id: "straight-line-angle",
      template_params_json: { given: safeGiven, seed },
      prompt_markdown: `The angles lie on a straight line. Calculate the value of x.`,
      diagram_spec: {
        type: "straight_line_angles",
        params: {
          given_angle: safeGiven,
          unknown_label: "x",
        },
      },
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "°",
        require_unit: false,
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: "Angles on a straight line sum to 180°.",
          expected_expression: "180",
          flawed_explanation: "Angles on a straight line sum to 360°.",
          is_flawed_step: true,
          mistake_reason: "Angles around a full point sum to 360°; angles on a straight line sum to 180°.",
        },
        {
          step_number: 2,
          explanation: `Subtract ${safeGiven}° from 180°: x = 180° − ${safeGiven}° = ${expected}°.`,
          expected_expression: String(expected),
          flawed_explanation: `x = 360° − ${safeGiven}° = ${360 - safeGiven}°.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: distractors,
      hint_principle: "Angles on a straight line always add up to 180°.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 7. Pythagoras' Theorem (Year 7 Intro + Year 8 Shorter Sides — uses right_triangle SVG)
   */
  "pythagoras-right-triangle": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const triples: [number, number, number][] = [
      [3, 4, 5],
      [6, 8, 10],
      [5, 12, 13],
      [8, 15, 17],
      [9, 12, 15],
    ];
    const [a, b, c] = pick(rng, triples);
    const findHypotenuse = difficulty === 1 ? true : difficulty === 2 ? rng() > 0.5 : false;

    if (findHypotenuse) {
      const expected = c;
      const sumSides = a + b;
      const sumSquares = a * a + b * b;
      const distractors = dedupeDistractors(String(expected), [
        {
          latex: String(sumSides),
          misconception_tag: "added-sides-without-squaring",
          feedback: "Remember Pythagoras uses squares: a² + b² = c², not a + b = c.",
        },
        {
          latex: String(sumSquares),
          misconception_tag: "forgot-square-root",
          feedback: `You found x² = ${sumSquares}—don't forget the final square root!`,
        },
        {
          latex: String(Math.abs(b - a) || a),
          misconception_tag: "subtracted-instead-of-added",
          feedback: "The hypotenuse is the longest side, so add the squares of the two shorter sides.",
        },
      ]);

      return {
        id: `tpl-pyth-${seed}`,
        primary_skill_slug: "pythagoras-find-hypotenuse",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: difficulty === 3,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "pythagoras-right-triangle",
        template_params_json: { a, b, c, findHypotenuse, seed },
        prompt_markdown: `Use Pythagoras' theorem to calculate the length of the hypotenuse x (in cm).`,
        diagram_spec: {
          type: "right_triangle",
          params: {
            height_label: `${a} cm`,
            base_label: `${b} cm`,
            hypotenuse_label: "x",
          },
        },
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          unit: "cm",
          require_unit: false,
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Square both shorter sides and add them: x² = ${a}² + ${b}² = ${a * a} + ${b * b} = ${sumSquares}.`,
            expected_expression: String(sumSquares),
            flawed_explanation: `Add the two shorter sides: x = ${a} + ${b} = ${sumSides}.`,
            is_flawed_step: true,
            mistake_reason: "Pythagoras' theorem relates the SQUARES of the sides (a² + b² = c²).",
          },
          {
            step_number: 2,
            explanation: `Take the square root: x = √${sumSquares} = ${expected} cm.`,
            expected_expression: String(expected),
            flawed_explanation: `So x = ${sumSides} cm.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: distractors,
        hint_principle: "For a right-angled triangle, a² + b² = c², where c is the hypotenuse (opposite the right angle).",
        source: "template",
        status: "verified_auto",
      };
    }

    // Find shorter side (Year 8 / Tier 2–3)
    const expected = a;
    const diffSquares = c * c - b * b;
    const wrongAdd = Number(Math.sqrt(c * c + b * b).toFixed(1));
    const distractors = dedupeDistractors(String(expected), [
      {
        latex: String(c - b),
        misconception_tag: "subtracted-sides-without-squaring",
        feedback: "Square each side before subtracting: x² = c² − b².",
      },
      {
        latex: String(diffSquares),
        misconception_tag: "forgot-square-root",
        feedback: `You found x² = ${diffSquares}—take the square root to find x!`,
      },
      {
        latex: String(wrongAdd),
        misconception_tag: "added-squares-for-shorter-side",
        feedback: "You are finding a shorter side, so SUBTRACT from the hypotenuse squared: c² − b².",
      },
    ]);

    return {
      id: `tpl-pyth-short-${seed}`,
      primary_skill_slug: "pythagoras-multi-step-and-coordinates",
      secondary_skill_slugs: ["pythagoras-find-hypotenuse"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: difficulty === 3,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "pythagoras-right-triangle",
      template_params_json: { a, b, c, findHypotenuse, seed },
      prompt_markdown: `Calculate the length of the shorter side x (in cm).`,
      diagram_spec: {
        type: "right_triangle",
        params: {
          height_label: "x",
          base_label: `${b} cm`,
          hypotenuse_label: `${c} cm`,
        },
      },
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "cm",
        require_unit: false,
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Since x is a shorter side, subtract from the hypotenuse squared: x² = ${c}² − ${b}² = ${c * c} − ${b * b} = ${diffSquares}.`,
          expected_expression: String(diffSquares),
          flawed_explanation: `Add the squares: x² = ${c}² + ${b}² = ${c * c + b * b}.`,
          is_flawed_step: true,
          mistake_reason: "When finding a shorter side, rearrange a² + b² = c² to subtract from the hypotenuse squared.",
        },
        {
          step_number: 2,
          explanation: `Take the square root: x = √${diffSquares} = ${expected} cm.`,
          expected_expression: String(expected),
          flawed_explanation: `Take the square root of ${c * c + b * b}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: distractors,
      hint_principle: "To find a shorter side, subtract the known shorter side squared from the hypotenuse squared, then square root.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 8. Percentage Change & Repeated Percentage Multipliers (Year 8 Spring / Year 9)
   */
  "percentage-change-multiplier": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 3) {
      // Compound percentage increase over 2 years (clean exact result!)
      const base = pick(rng, [200, 400, 500, 800, 1000]);
      const pct = pick(rng, [10, 20, 5]);
      const mult = 1 + pct / 100;
      const expected = Number((base * mult * mult).toFixed(2));
      const simpleInterest = Number((base + 2 * base * (pct / 100)).toFixed(2));
      const oneYear = Number((base * mult).toFixed(2));
      const decTwoYears = Number((base * (1 - pct / 100) ** 2).toFixed(2));

      return {
        id: `tpl-pct-comp-${seed}`,
        primary_skill_slug: "repeated-percentage-change",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: true,
        command_word: "Calculate",
        mark_value: 3,
        template_id: "percentage-change-multiplier",
        template_params_json: { base, pct, years: 2, seed },
        prompt_markdown: `£${base} is invested at ${pct}% compound interest per year for 2 years. Calculate the total value after 2 years (in £).`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          tolerance: 0.005,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `The decimal multiplier for a ${pct}% increase is ${mult}.`,
            expected_expression: String(mult),
            flawed_explanation: `Find ${pct}% of £${base} (= £${(base * pct) / 100}) and add it twice: £${base} + 2 × £${(base * pct) / 100}.`,
            is_flawed_step: true,
            mistake_reason: "That calculates simple interest! Compound interest earns interest on the previous year's interest too.",
          },
          {
            step_number: 2,
            explanation: `Multiply by ${mult}²: £${base} × ${mult}² = £${expected}.`,
            expected_expression: String(expected),
            flawed_explanation: `Total = £${simpleInterest}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(simpleInterest),
            misconception_tag: "used-simple-instead-of-compound",
            feedback: "You calculated simple interest—for compound interest, multiply by the multiplier raised to the number of years.",
          },
          {
            latex: String(oneYear),
            misconception_tag: "only-calculated-one-year",
            feedback: "That's the amount after 1 year—remember to apply the multiplier for 2 years!",
          },
          {
            latex: String(decTwoYears),
            misconception_tag: "decreased-instead-of-increased",
            feedback: "Interest increases the value, so use 1 + r rather than 1 − r.",
          },
        ]),
        hint_principle: "Compound change: New Value = Original × (multiplier)^(number of years).",
        source: "template",
        status: "verified_auto",
      };
    }

    const base =
      difficulty === 1
        ? pick(rng, [40, 60, 80, 120, 200])
        : pick(rng, [50, 80, 120, 160, 240]);
    const pct =
      difficulty === 1 ? pick(rng, [10, 20, 25, 50]) : pick(rng, [15, 25, 35, 5]);
    const isIncrease = rng() > 0.45;
    const change = (base * pct) / 100;
    const expected = isIncrease ? base + change : base - change;
    const opposite = isIncrease ? base - change : base + change;
    const mult = isIncrease ? 1 + pct / 100 : 1 - pct / 100;

    return {
      id: `tpl-pct-${seed}`,
      primary_skill_slug: "repeated-percentage-change",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "percentage-change-multiplier",
      template_params_json: { base, pct, isIncrease, seed },
      prompt_markdown: `${isIncrease ? "Increase" : "Decrease"} ${base} by ${pct}%.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Find ${pct}% of ${base}: (${pct} ÷ 100) × ${base} = ${change} (or use multiplier ${mult}).`,
          expected_expression: String(change),
          flawed_explanation: `${isIncrease ? "Add" : "Subtract"} ${pct} directly: ${base} ${isIncrease ? "+" : "−"} ${pct}.`,
          is_flawed_step: true,
          mistake_reason: `${pct}% means ${pct} per hundred of ${base}, not literally the number ${pct}.`,
        },
        {
          step_number: 2,
          explanation: `${isIncrease ? "Add to" : "Subtract from"} ${base}: ${base} ${isIncrease ? "+" : "−"} ${change} = ${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `Result = ${isIncrease ? base + pct : base - pct}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(change),
          misconception_tag: "stopped-at-percentage-amount",
          feedback: `You found ${pct}% of ${base} (${change})—don't forget to ${isIncrease ? "add it to" : "subtract it from"} ${base}!`,
        },
        {
          latex: String(opposite),
          misconception_tag: "wrong-percentage-direction",
          feedback: `Check whether the question asks to increase or decrease!`,
        },
        {
          latex: String(isIncrease ? base + pct : base - pct),
          misconception_tag: "added-percent-as-number",
          feedback: `Find ${pct}% of ${base} first rather than ${isIncrease ? "adding" : "subtracting"} ${pct} directly.`,
        },
      ]),
      hint_principle: "Percentage increase multiplier = 1 + (p/100); decrease multiplier = 1 − (p/100).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 9. Ratio Simplifying & Sharing (Year 7 Summer — exercises check_mode: "ratio" and "numeric")
   */
  "ratio-share-simplify": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 1) {
      let r1 = randInt(rng, 2, 7);
      let r2 = randInt(rng, 2, 9);
      while (gcd(r1, r2) > 1 || r1 === r2) {
        r2 = randInt(rng, 2, 9);
      }
      const scale = randInt(rng, 3, 7);
      const a = r1 * scale;
      const b = r2 * scale;
      const expectedLatex = `${r1}:${r2}`;

      return {
        id: `tpl-ratio-simp-${seed}`,
        primary_skill_slug: "simplify-and-share-ratio",
        secondary_skill_slugs: [],
        question_type: "free_response",
        difficulty,
        calculator_allowed: false,
        command_word: "Simplify",
        mark_value: 1,
        template_id: "ratio-share-simplify",
        template_params_json: { a, b, scale, seed },
        prompt_markdown: `Write the ratio ${a}:${b} in its simplest form.`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "ratio",
          expected_latex: expectedLatex,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Find the highest common factor (HCF) of ${a} and ${b}, which is ${scale}.`,
            expected_expression: String(scale),
            flawed_explanation: `Subtract ${Math.min(a, b)} from both sides of the ratio.`,
            is_flawed_step: true,
            mistake_reason: "Ratios simplify by dividing both sides by a common factor, never by subtracting!",
          },
          {
            step_number: 2,
            explanation: `Divide both parts by ${scale}: ${a} ÷ ${scale} = ${r1} and ${b} ÷ ${scale} = ${r2}, giving ${expectedLatex}.`,
            expected_expression: expectedLatex,
            flawed_explanation: `Result is ${Math.max(1, a - Math.min(a, b))}:${Math.max(1, b - Math.min(a, b))}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(expectedLatex, [
          {
            latex: `${r2}:${r1}`,
            misconception_tag: "reversed-ratio-order",
            feedback: "Order matters in a ratio—keep the parts in the same order as the question.",
          },
          {
            latex: `${r1}:${r2 + 1}`,
            misconception_tag: "division-slip-ratio",
            feedback: "Divide both numbers by their highest common factor carefully.",
          },
          {
            latex: `${r1 + 1}:${r2}`,
            misconception_tag: "division-slip-ratio",
            feedback: "Check your division on both sides of the colon.",
          },
        ]),
        hint_principle: "Divide every part of a ratio by the highest common factor (HCF).",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 2–3: Share an amount in a ratio
    const p1 = randInt(rng, 2, 5);
    let p2 = randInt(rng, 3, 7);
    while (p2 === p1) p2 = randInt(rng, 3, 7);
    const totalParts = p1 + p2;
    const onePart = randInt(rng, 4, difficulty === 2 ? 10 : 16);
    const total = totalParts * onePart;
    const askLarger = rng() > 0.5;
    const targetParts = askLarger ? Math.max(p1, p2) : Math.min(p1, p2);
    const otherParts = askLarger ? Math.min(p1, p2) : Math.max(p1, p2);
    const expected = targetParts * onePart;

    return {
      id: `tpl-ratio-share-${seed}`,
      primary_skill_slug: "simplify-and-share-ratio",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "ratio-share-simplify",
      template_params_json: { p1, p2, total, askLarger, seed },
      prompt_markdown: `£${total} is shared in the ratio ${p1}:${p2}. Calculate the ${
        askLarger ? "larger" : "smaller"
      } share (in £).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Add the parts: ${p1} + ${p2} = ${totalParts} total parts. One part = £${total} ÷ ${totalParts} = £${onePart}.`,
          expected_expression: String(onePart),
          flawed_explanation: `Divide £${total} by ${targetParts} to find the share.`,
          is_flawed_step: true,
          mistake_reason: "First divide the total by the SUM of all parts in the ratio, not just one side.",
        },
        {
          step_number: 2,
          explanation: `Multiply ${targetParts} parts × £${onePart} = £${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `Share = £${Number((total / targetParts).toFixed(1))}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(otherParts * onePart),
          misconception_tag: "picked-wrong-share",
          feedback: `That's the ${askLarger ? "smaller" : "larger"} share—re-read which share the question asks for!`,
        },
        {
          latex: String(onePart),
          misconception_tag: "stopped-at-one-part",
          feedback: `£${onePart} is 1 part—now multiply by ${targetParts}!`,
        },
        {
          latex: String(Math.round(total / 2)),
          misconception_tag: "halved-instead-of-ratio",
          feedback: "The ratio parts aren't equal, so divide by the total number of parts first.",
        },
      ]),
      hint_principle: "Add the parts → Divide the total by total parts → Multiply by the share you need.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 10. Linear Sequences: Finding the nth Term (Year 7 Summer & Year 9 Spring — algebraic check!)
   */
  "linear-nth-term": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const d =
      difficulty === 3
        ? -randInt(rng, 2, 6)
        : randInt(rng, 2, difficulty === 1 ? 6 : 9);
    const c =
      difficulty === 1
        ? randInt(rng, 1, 9)
        : difficulty === 2
          ? -randInt(rng, 1, 8)
          : randInt(rng, 18, 35);
    const terms = [1, 2, 3, 4].map((n) => d * n + c);
    const expectedLatex =
      d > 0
        ? c > 0
          ? `${d}n+${c}`
          : `${d}n-${Math.abs(c)}`
        : `${c}-${Math.abs(d)}n`;
    const prettyExpected =
      d > 0
        ? c > 0
          ? `${d}n + ${c}`
          : `${d}n − ${Math.abs(c)}`
        : `${c} − ${Math.abs(d)}n`;

    return {
      id: `tpl-nth-${seed}`,
      primary_skill_slug: "find-linear-nth-term-and-plot-table",
      secondary_skill_slugs: [],
      question_type: "free_response",
      difficulty,
      calculator_allowed: false,
      command_word: "Find",
      mark_value: 2,
      template_id: "linear-nth-term",
      template_params_json: { d, c, terms, seed },
      prompt_markdown: `Find an expression for the nth term of the linear sequence: ${terms.join(", ")}, ...`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "algebraic",
        expected_latex: expectedLatex,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Find the common difference between terms: ${terms[1]} − ${terms[0]} = ${d}, so the rule starts with ${d}n.`,
          expected_expression: `${d}n`,
          flawed_explanation: `Use the first term ${terms[0]} as the coefficient of n: ${terms[0]}n + ${d}.`,
          is_flawed_step: true,
          mistake_reason: "The coefficient of n is always the common difference, not the first term!",
        },
        {
          step_number: 2,
          explanation: `Find the 0th term (step back from ${terms[0]}): ${terms[0]} − (${d}) = ${c}, giving ${prettyExpected}.`,
          expected_expression: expectedLatex,
          flawed_explanation: `So the nth term is ${terms[0]}n + ${d}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(expectedLatex, [
        {
          latex: `${d}n+${terms[0]}`,
          misconception_tag: "added-first-term-instead-of-zeroth",
          feedback: "Add the 0th term (before the 1st term), not the 1st term itself!",
        },
        {
          latex: `${terms[0]}n+${d}`,
          misconception_tag: "swapped-difference-and-first-term",
          feedback: "The number in front of n is the step size (common difference), not the first term.",
        },
        {
          latex: `${d}n${c >= 0 ? `-${Math.abs(c) || 1}` : `+${Math.abs(c)}`}`,
          misconception_tag: "sign-error-zeroth-term",
          feedback: "Test your rule with n = 1 to check the sign of the constant!",
        },
      ]),
      hint_principle: "Linear nth term = (common difference) × n + (0th term). Always check by substituting n = 1 and n = 2.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 11. Number System: BIDMAS, HCF & LCM (Year 7 Autumn)
   */
  "hcf-lcm-bidmas": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 1) {
      const a = randInt(rng, 2, 9);
      const b = randInt(rng, 2, 6);
      const c = randInt(rng, 2, 7);
      const expected = a + b * c;
      const leftToRight = (a + b) * c;

      return {
        id: `tpl-bidmas-${seed}`,
        primary_skill_slug: "negative-numbers-bidmas",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Calculate",
        mark_value: 1,
        template_id: "hcf-lcm-bidmas",
        template_params_json: { a, b, c, seed },
        prompt_markdown: `Calculate: ${a} + ${b} × ${c}`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Follow BIDMAS: multiply before adding, so ${b} × ${c} = ${b * c}.`,
            expected_expression: String(b * c),
            flawed_explanation: `Work left to right: ${a} + ${b} = ${a + b}.`,
            is_flawed_step: true,
            mistake_reason: "BIDMAS means Multiplication comes before Addition—don't just work left to right!",
          },
          {
            step_number: 2,
            explanation: `Now add ${a}: ${a} + ${b * c} = ${expected}.`,
            expected_expression: String(expected),
            flawed_explanation: `Then multiply by ${c}: ${a + b} × ${c} = ${leftToRight}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(leftToRight),
            misconception_tag: "ignored-bidmas-left-to-right",
            feedback: "Remember BIDMAS: do the multiplication before the addition!",
          },
          {
            latex: String(a + b + c),
            misconception_tag: "added-instead-of-multiplied",
            feedback: "Check the operation symbols—multiply before adding.",
          },
          {
            latex: String(a * b + c),
            misconception_tag: "multiplied-wrong-pair",
            feedback: `Multiply ${b} × ${c} first, then add ${a}.`,
          },
        ]),
        hint_principle: "BIDMAS: Brackets, Indices, Division & Multiplication (left to right), Addition & Subtraction.",
        source: "template",
        status: "verified_auto",
      };
    }

    const pairs: [number, number][] = [
      [12, 18],
      [16, 24],
      [18, 30],
      [20, 30],
      [24, 36],
      [15, 25],
      [14, 21],
    ];
    const [x, y] = pick(rng, pairs);
    const hcf = gcd(x, y);
    const lcm = lcmPair(x, y);
    const askHcf = difficulty === 2;
    const expected = askHcf ? hcf : lcm;

    return {
      id: `tpl-hcflcm-${seed}`,
      primary_skill_slug: "prime-factorisation-hcf-lcm",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Find",
      mark_value: 2,
      template_id: "hcf-lcm-bidmas",
      template_params_json: { x, y, askHcf, seed },
      prompt_markdown: `Find the ${
        askHcf ? "Highest Common Factor (HCF)" : "Lowest Common Multiple (LCM)"
      } of ${x} and ${y}.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: askHcf
            ? `List the common factors of ${x} and ${y}, or find the intersection of their prime factors.`
            : `List multiples of ${y} (${y}, ${y * 2}, ${y * 3}...) and find the first one divisible by ${x}.`,
          expected_expression: null,
          flawed_explanation: askHcf
            ? `Find the Lowest Common Multiple (${lcm}) instead of the Highest Common Factor.`
            : `Find the Highest Common Factor (${hcf}) instead of the Lowest Common Multiple.`,
          is_flawed_step: true,
          mistake_reason: "Factors are ≤ the numbers (HCF); Multiples are ≥ the numbers (LCM)!",
        },
        {
          step_number: 2,
          explanation: `The ${askHcf ? "HCF" : "LCM"} of ${x} and ${y} is ${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `Answer = ${askHcf ? lcm : hcf}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(askHcf ? lcm : hcf),
          misconception_tag: "confused-hcf-and-lcm",
          feedback: askHcf
            ? "That's the LCM! Factors divide into the numbers (smaller than or equal to them)."
            : "That's the HCF! Multiples are in the times tables (greater than or equal to the numbers).",
        },
        {
          latex: String(askHcf ? Math.max(1, hcf / 2) : x * y),
          misconception_tag: askHcf ? "not-highest-common-factor" : "multiplied-numbers-for-lcm",
          feedback: askHcf
            ? "That is a common factor, but there is a bigger one!"
            : `${x} × ${y} is a common multiple, but not the LOWEST common multiple.`,
        },
        {
          latex: String(Math.abs(y - x) === expected ? expected + 2 : Math.abs(y - x)),
          misconception_tag: "subtracted-numbers",
          feedback: "Use factor lists or a prime-factor Venn diagram rather than subtracting.",
        },
      ]),
      hint_principle: "HCF = product of shared prime factors (intersection); LCM = product of all prime factors in the Venn diagram.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 12. Averages: Mean, Median & Reverse Mean (Year 7 & Year 8 Data)
   */
  "averages-mean-median-range": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 1) {
      // Construct 4 numbers with exact integer mean
      const mean = randInt(rng, 5, 14);
      const d1 = randInt(rng, 1, 4);
      const d2 = randInt(rng, 1, 3);
      const nums = [mean - d1, mean + d2, mean + d1, mean - d2];
      const sum = nums.reduce((acc, v) => acc + v, 0);
      const range = Math.max(...nums) - Math.min(...nums);

      return {
        id: `tpl-mean-${seed}`,
        primary_skill_slug: "calculate-averages-and-pie-charts",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "averages-mean-median-range",
        template_params_json: { nums, mean, seed },
        prompt_markdown: `Calculate the mean of these numbers: ${nums.join(", ")}.`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(mean),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Add all 4 numbers: ${nums.join(" + ")} = ${sum}.`,
            expected_expression: String(sum),
            flawed_explanation: `Subtract the smallest from the largest: ${Math.max(...nums)} − ${Math.min(...nums)} = ${range}.`,
            is_flawed_step: true,
            mistake_reason: "Largest minus smallest is the RANGE, not the mean!",
          },
          {
            step_number: 2,
            explanation: `Divide the total by how many numbers there are (4): ${sum} ÷ 4 = ${mean}.`,
            expected_expression: String(mean),
            flawed_explanation: `Mean = ${range}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(mean), [
          {
            latex: String(sum),
            misconception_tag: "forgot-to-divide-for-mean",
            feedback: "You added the numbers—now divide by how many numbers there are (4)!",
          },
          {
            latex: String(range),
            misconception_tag: "confused-range-and-mean",
            feedback: "Largest minus smallest gives the range, not the mean.",
          },
          {
            latex: String(mean + 2),
            misconception_tag: "arithmetic-slip",
            feedback: "Re-check your addition and division by 4.",
          },
        ]),
        hint_principle: "Mean = (sum of all values) ÷ (number of values).",
        source: "template",
        status: "verified_auto",
      };
    }

    if (difficulty === 2) {
      // Median of 5 unsorted numbers where the middle unsorted value != median
      const base = randInt(rng, 4, 15);
      const sorted = [base - 3, base - 1, base + 2, base + 5, base + 9];
      // Unsorted order puts base + 5 in the middle position!
      const unsorted = [sorted[0], sorted[4], sorted[3], sorted[1], sorted[2]];
      const expected = sorted[2];

      return {
        id: `tpl-median-${seed}`,
        primary_skill_slug: "calculate-averages-and-pie-charts",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Find",
        mark_value: 2,
        template_id: "averages-mean-median-range",
        template_params_json: { unsorted, expected, seed },
        prompt_markdown: `Find the median of these numbers: ${unsorted.join(", ")}.`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Put the numbers in ascending order first: ${sorted.join(", ")}.`,
            expected_expression: null,
            flawed_explanation: `Pick the middle number of the original list (${unsorted[2]}) without ordering.`,
            is_flawed_step: true,
            mistake_reason: "You MUST order the numbers from smallest to largest before picking the middle value!",
          },
          {
            step_number: 2,
            explanation: `The middle (3rd) value in the ordered list is ${expected}.`,
            expected_expression: String(expected),
            flawed_explanation: `Median = ${unsorted[2]}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(unsorted[2]),
            misconception_tag: "forgot-to-order-for-median",
            feedback: "Always put the data in size order before picking the middle value!",
          },
          {
            latex: String(sorted[4] - sorted[0]),
            misconception_tag: "confused-range-and-median",
            feedback: "That's the range (max − min), not the median.",
          },
          {
            latex: String(sorted[1]),
            misconception_tag: "wrong-middle-position",
            feedback: "For 5 ordered numbers, the median is the 3rd value.",
          },
        ]),
        hint_principle: "Median = the middle value AFTER sorting the numbers from smallest to largest.",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3: Reverse mean (find missing 4th number)
    const targetMean = randInt(rng, 8, 16);
    const total = targetMean * 4;
    const n1 = targetMean - randInt(rng, 2, 5);
    const n2 = targetMean + randInt(rng, 1, 4);
    const n3 = targetMean - randInt(rng, 1, 3);
    const expected = total - (n1 + n2 + n3);
    const sum3 = n1 + n2 + n3;

    return {
      id: `tpl-revmean-${seed}`,
      primary_skill_slug: "stem-leaf-scatter-and-critique-graphs",
      secondary_skill_slugs: ["calculate-averages-and-pie-charts"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "averages-mean-median-range",
      template_params_json: { n1, n2, n3, targetMean, expected, seed },
      prompt_markdown: `Four numbers have a mean of ${targetMean}. Three of the numbers are ${n1}, ${n2}, and ${n3}. Find the fourth number.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Total of all 4 numbers = mean × 4 = ${targetMean} × 4 = ${total}.`,
          expected_expression: String(total),
          flawed_explanation: `Total of the numbers = ${targetMean} × 3 = ${targetMean * 3}.`,
          is_flawed_step: true,
          mistake_reason: "There are 4 numbers in total, so multiply the mean by 4 (not 3).",
        },
        {
          step_number: 2,
          explanation: `Subtract the known 3 numbers (${sum3}): ${total} − ${sum3} = ${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `Missing number = ${targetMean * 3 - sum3}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(Math.max(1, targetMean * 3 - sum3)),
          misconception_tag: "multiplied-by-3-instead-of-4",
          feedback: "There are 4 numbers altogether, so multiply the mean by 4!",
        },
        {
          latex: String(targetMean),
          misconception_tag: "assumed-missing-equals-mean",
          feedback: "The fourth number balances the others so the overall mean equals " + targetMean + ".",
        },
        {
          latex: String(total),
          misconception_tag: "stopped-at-total",
          feedback: `${total} is the total of all 4 numbers—now subtract ${sum3}!`,
        },
      ]),
      hint_principle: "Reverse mean: Total = Mean × Count, then subtract the known values.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 13. Single-Event Probability (Year 7 Spring — simplified_fraction)
   */
  "probability-single-event": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const red = randInt(rng, 2, 5);
    const blue = randInt(rng, 2, 5);
    const green = randInt(rng, 2, 4);
    const total = red + blue + green;

    const fav = difficulty === 1 ? red : difficulty === 2 ? total - red : red + blue;
    const g = gcd(fav, total);
    const expectedLatex = `\\frac{${fav / g}}{${total / g}}`;
    const eventLabel =
      difficulty === 1
        ? "a red counter"
        : difficulty === 2
          ? "a counter that is NOT red"
          : "a red OR blue counter";

    const wrongOther = difficulty === 1 ? total - red : difficulty === 2 ? red : green;
    const wg = gcd(wrongOther, total);

    return {
      id: `tpl-prob-${seed}`,
      primary_skill_slug: "theoretical-experimental-probability",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Find",
      mark_value: 2,
      template_id: "probability-single-event",
      template_params_json: { red, blue, green, difficulty, seed },
      prompt_markdown: `A bag contains ${red} red, ${blue} blue, and ${green} green counters. One counter is picked at random. Find the probability of picking ${eventLabel}. Give your answer as a simplified fraction.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "simplified_fraction",
        expected_latex: expectedLatex,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Find the total number of counters: ${red} + ${blue} + ${green} = ${total}.`,
          expected_expression: String(total),
          flawed_explanation: `Use the number of remaining colours (${total - fav}) as the denominator.`,
          is_flawed_step: true,
          mistake_reason: "Probability is favourable ÷ TOTAL outcomes, not favourable ÷ unfavourable (which is odds).",
        },
        {
          step_number: 2,
          explanation: `Favourable outcomes = ${fav}, so P = ${fav}/${total}${
            g > 1 ? ` = ${fav / g}/${total / g}` : ""
          }.`,
          expected_expression: expectedLatex,
          flawed_explanation: `P = ${fav}/${total - fav}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(expectedLatex, [
        {
          latex: `\\frac{${wrongOther / wg}}{${total / wg}}`,
          misconception_tag: "complement-confusion",
          feedback: "Re-check which colour(s) count as favourable outcomes!",
        },
        {
          latex: `\\frac{${fav}}{${total - fav}}`,
          misconception_tag: "used-odds-instead-of-probability",
          feedback: "The denominator of a probability must be the TOTAL number of counters, not the remaining ones.",
        },
        {
          latex: `\\frac{1}{3}`,
          misconception_tag: "assumed-equally-likely-colours",
          feedback: "There are unequal numbers of each colour, so the probability is not simply 1/3.",
        },
      ]),
      hint_principle: "P(event) = (favourable outcomes) ÷ (total equally likely outcomes). Simplify your fraction!",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 14. Direct & Inverse Proportion (Year 8 Spring)
   */
  "direct-inverse-proportion": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 3) {
      // Inverse proportion: workers & hours
      const pairs: [number, number, number][] = [
        [4, 6, 8],
        [3, 8, 6],
        [6, 4, 8],
        [5, 6, 10],
        [4, 9, 6],
      ];
      const [w1, h1, w2] = pick(rng, pairs);
      const totalWorkerHours = w1 * h1;
      const expected = totalWorkerHours / w2;
      const wrongDirect = Number(((h1 * w2) / w1).toFixed(1));

      return {
        id: `tpl-invprop-${seed}`,
        primary_skill_slug: "solve-direct-and-inverse-proportion",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "direct-inverse-proportion",
        template_params_json: { w1, h1, w2, seed },
        prompt_markdown: `It takes ${w1} painters ${h1} hours to paint a hall. Assuming they all work at the same rate, how many hours would it take ${w2} painters?`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          unit: "hours",
          require_unit: false,
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `This is INVERSE proportion (more painters → less time). Total work = ${w1} × ${h1} = ${totalWorkerHours} painter-hours.`,
            expected_expression: String(totalWorkerHours),
            flawed_explanation: `Scale up proportionally: ${h1} × (${w2} ÷ ${w1}) = ${wrongDirect} hours.`,
            is_flawed_step: true,
            mistake_reason: "More painters should take LESS time, not more! Multiply to find total painter-hours first.",
          },
          {
            step_number: 2,
            explanation: `Divide by ${w2} painters: ${totalWorkerHours} ÷ ${w2} = ${expected} hours.`,
            expected_expression: String(expected),
            flawed_explanation: `So it takes ${wrongDirect} hours.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(wrongDirect),
            misconception_tag: "used-direct-instead-of-inverse-proportion",
            feedback: "More painters finish faster! Use inverse proportion (product stays constant).",
          },
          {
            latex: String(totalWorkerHours),
            misconception_tag: "stopped-at-one-worker-time",
            feedback: `${totalWorkerHours} hours is for 1 painter—now divide by ${w2}!`,
          },
          {
            latex: String(Math.max(1, h1 - (w2 - w1))),
            misconception_tag: "additive-instead-of-multiplicative",
            feedback: "Proportion is multiplicative, not additive!",
          },
        ]),
        hint_principle: "Inverse proportion: x × y is constant. Find the time for 1 worker first, then divide by the new number of workers.",
        source: "template",
        status: "verified_auto",
      };
    }

    // Direct proportion (Unitary method)
    const unitCost = difficulty === 1 ? randInt(rng, 2, 6) : pick(rng, [1.5, 2.5, 3.5]);
    const qty1 = randInt(rng, 3, 6);
    let qty2 = randInt(rng, 5, 10);
    while (qty2 === qty1) qty2 = randInt(rng, 5, 10);
    const cost1 = Number((qty1 * unitCost).toFixed(2));
    const expected = Number((qty2 * unitCost).toFixed(2));

    return {
      id: `tpl-dirprop-${seed}`,
      primary_skill_slug: "solve-direct-and-inverse-proportion",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "direct-inverse-proportion",
      template_params_json: { qty1, cost1, qty2, unitCost, seed },
      prompt_markdown: `${qty1} notebooks cost £${cost1}. How much do ${qty2} of the same notebooks cost (in £)?`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Find the cost of 1 notebook: £${cost1} ÷ ${qty1} = £${unitCost}.`,
          expected_expression: String(unitCost),
          flawed_explanation: `Add the difference (${qty2 - qty1}) to £${cost1}.`,
          is_flawed_step: true,
          mistake_reason: "Use the unitary method (divide then multiply), never add the difference in quantities!",
        },
        {
          step_number: 2,
          explanation: `Multiply by ${qty2}: ${qty2} × £${unitCost} = £${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `Cost = £${cost1 + (qty2 - qty1)}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(unitCost),
          misconception_tag: "stopped-at-unit-cost",
          feedback: `£${unitCost} is the cost of 1 notebook—now multiply by ${qty2}!`,
        },
        {
          latex: String(Number((cost1 + (qty2 - qty1)).toFixed(2))),
          misconception_tag: "additive-instead-of-multiplicative",
          feedback: "Direct proportion scales multiplicatively—find the cost of 1 item first.",
        },
        {
          latex: String(Number((expected + unitCost).toFixed(2))),
          misconception_tag: "multiplication-slip",
          feedback: `Check ${qty2} × ${unitCost} carefully.`,
        },
      ]),
      hint_principle: "Unitary method: divide to find the value of 1 unit, then multiply by the target quantity.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 15. Straight-Line Graphs: Gradient & Intercept (Year 8 Summer & Year 9 Summer)
   */
  "linear-graph-gradient": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 1) {
      const m = pick(rng, [2, 3, 4, 5, -2, -3]);
      let c = randInt(rng, 2, 9);
      if (c === m) c += 1;
      const eq = `y = ${m}x + ${c}`;

      return {
        id: `tpl-grad-read-${seed}`,
        primary_skill_slug: "plot-and-interpret-linear-real-life-graphs",
        secondary_skill_slugs: [],
        question_type: "free_response",
        difficulty,
        calculator_allowed: false,
        command_word: "State",
        mark_value: 1,
        template_id: "linear-graph-gradient",
        template_params_json: { m, c, seed },
        prompt_markdown: `What is the gradient of the straight line ${eq}?`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(m),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Compare ${eq} with y = mx + c: m is the gradient and c is the y-intercept.`,
            expected_expression: null,
            flawed_explanation: `Read the constant term ${c} as the gradient.`,
            is_flawed_step: true,
            mistake_reason: `In y = mx + c, the constant c (${c}) is the y-intercept; the coefficient of x (${m}) is the gradient.`,
          },
          {
            step_number: 2,
            explanation: `The coefficient of x is ${m}, so the gradient is ${m}.`,
            expected_expression: String(m),
            flawed_explanation: `Gradient = ${c}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(m), [
          {
            latex: String(c),
            misconception_tag: "confused-gradient-and-intercept",
            feedback: `${c} is the y-intercept (c); the gradient is the coefficient of x (m)!`,
          },
          {
            latex: String(-m),
            misconception_tag: "wrong-sign-gradient",
            feedback: "Check the sign in front of the x term carefully.",
          },
          {
            latex: String(m + c),
            misconception_tag: "added-m-and-c",
            feedback: "Just read m directly from y = mx + c—don't add m and c.",
          },
        ]),
        hint_principle: "In y = mx + c, m is the gradient (steepness) and (0, c) is the y-intercept.",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 2–3: Gradient between two coordinates
    const x1 = randInt(rng, 1, 4);
    const dx = randInt(rng, 2, 5);
    const m = difficulty === 2 ? randInt(rng, 2, 5) : pick(rng, [-4, -3, -2, 3, 4]);
    const y1 = randInt(rng, 1, 8);
    const x2 = x1 + dx;
    const y2 = y1 + m * dx;
    const dy = y2 - y1;

    return {
      id: `tpl-grad-pts-${seed}`,
      primary_skill_slug: "find-equations-of-lines-and-parallel-lines",
      secondary_skill_slugs: ["plot-and-interpret-linear-real-life-graphs"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "linear-graph-gradient",
      template_params_json: { x1, y1, x2, y2, m, seed },
      prompt_markdown: `Calculate the gradient of the straight line passing through (${x1}, ${y1}) and (${x2}, ${y2}).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(m),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Find change in y and change in x: Δy = ${y2} − ${y1} = ${dy}, and Δx = ${x2} − ${x1} = ${dx}.`,
          expected_expression: String(dy),
          flawed_explanation: `Divide change in x by change in y: (${x2} − ${x1}) ÷ (${y2} − ${y1}).`,
          is_flawed_step: true,
          mistake_reason: "Gradient is RISE over RUN (change in y ÷ change in x), never Δx ÷ Δy!",
        },
        {
          step_number: 2,
          explanation: `Gradient m = Δy ÷ Δx = ${dy} ÷ ${dx} = ${m}.`,
          expected_expression: String(m),
          flawed_explanation: `m = ${Number((dx / dy).toFixed(2))}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(m), [
        {
          latex: String(Number((dx / dy).toFixed(2))),
          misconception_tag: "inverted-gradient-dx-over-dy",
          feedback: "Gradient is change in y divided by change in x (rise ÷ run), not Δx ÷ Δy!",
        },
        {
          latex: String(-m),
          misconception_tag: "wrong-sign-gradient",
          feedback: "Subtract the coordinates in the same order for both y and x!",
        },
        {
          latex: String(dy),
          misconception_tag: "forgot-to-divide-by-dx",
          feedback: `You found Δy = ${dy}—now divide by Δx (${dx})!`,
        },
      ]),
      hint_principle: "Gradient m = (y₂ − y₁) ÷ (x₂ − x₁), often remembered as Rise ÷ Run.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 16. Area of Triangles, Trapezia & Volume of Triangular Prisms (Year 7 Summer & Year 8 Summer)
   */
  "area-perimeter-prism": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 1) {
      const base = randInt(rng, 4, 12) * 2;
      const height = randInt(rng, 3, 11);
      const expected = (base * height) / 2;

      return {
        id: `tpl-tri-area-${seed}`,
        primary_skill_slug: "area-perimeter-volume-2d-3d",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "area-perimeter-prism",
        template_params_json: { base, height, seed },
        prompt_markdown: `A triangle has base ${base} cm and perpendicular height ${height} cm. Calculate its area (in cm²).`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          unit: "cm^2",
          require_unit: false,
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Multiply base by height: ${base} × ${height} = ${base * height}.`,
            expected_expression: String(base * height),
            flawed_explanation: `Area of a triangle = base × height = ${base} × ${height} = ${base * height} cm².`,
            is_flawed_step: true,
            mistake_reason: "Base × height is a rectangle/parallelogram—for a triangle, you must halve it!",
          },
          {
            step_number: 2,
            explanation: `Divide by 2: ${base * height} ÷ 2 = ${expected} cm².`,
            expected_expression: String(expected),
            flawed_explanation: `Area = ${base * height} cm².`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(base * height),
            misconception_tag: "forgot-to-halve-triangle-area",
            feedback: "A triangle is half a rectangle—remember to divide base × height by 2!",
          },
          {
            latex: String(base + height),
            misconception_tag: "added-dimensions-for-area",
            feedback: "Area multiplies dimensions (½ × base × height), not adds them.",
          },
          {
            latex: String(2 * (base + height)),
            misconception_tag: "calculated-perimeter-instead-of-area",
            feedback: "That's a rectangle's perimeter—use ½ × base × height for triangle area.",
          },
        ]),
        hint_principle: "Area of a triangle = ½ × base × perpendicular height.",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 2–3: Volume of a triangular prism
    const base = randInt(rng, 3, 7) * 2;
    const height = randInt(rng, 3, 8);
    const length = randInt(rng, 4, difficulty === 2 ? 9 : 14);
    const crossArea = (base * height) / 2;
    const expected = crossArea * length;

    return {
      id: `tpl-prism-vol-${seed}`,
      primary_skill_slug: "plans-elevations-and-prism-volume-sa",
      secondary_skill_slugs: ["area-perimeter-volume-2d-3d"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 3,
      template_id: "area-perimeter-prism",
      template_params_json: { base, height, length, seed },
      prompt_markdown: `A triangular prism has a triangular cross-section of base ${base} cm and height ${height} cm, and the prism is ${length} cm long. Calculate its volume (in cm³).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "cm^3",
        require_unit: false,
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Find the area of the triangular cross-section: ½ × ${base} × ${height} = ${crossArea} cm².`,
          expected_expression: String(crossArea),
          flawed_explanation: `Cross-sectional area = ${base} × ${height} = ${base * height} cm².`,
          is_flawed_step: true,
          mistake_reason: "Don't forget the ½ when finding the area of the triangular face!",
        },
        {
          step_number: 2,
          explanation: `Multiply cross-sectional area by length: ${crossArea} × ${length} = ${expected} cm³.`,
          expected_expression: String(expected),
          flawed_explanation: `Volume = ${base * height * length} cm³.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(base * height * length),
          misconception_tag: "forgot-to-halve-triangle-cross-section",
          feedback: "That's a cuboid's volume! A triangular prism has a triangle cross-section, so halve base × height.",
        },
        {
          latex: String(crossArea),
          misconception_tag: "stopped-at-cross-section-area",
          feedback: `You found the cross-section area (${crossArea} cm²)—now multiply by the length (${length} cm)!`,
        },
        {
          latex: String(crossArea + length),
          misconception_tag: "added-length-instead-of-multiplied",
          feedback: "Volume of a prism = cross-sectional area × length.",
        },
      ]),
      hint_principle: "Volume of any prism = Area of cross-section × length.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 17. Circles: Circumference & Area (Year 8 Summer — exact in terms of π or 1 d.p.)
   */
  "circle-circumference-area": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const r = randInt(rng, 3, 12);
    const askArea = difficulty >= 2;
    const rawVal = askArea ? Math.PI * r * r : 2 * Math.PI * r;
    const expected = Number(rawVal.toFixed(1));
    const wrongFormulaVal = Number((askArea ? 2 * Math.PI * r : Math.PI * r * r).toFixed(1));
    const usedDiamAsRad = Number((askArea ? Math.PI * (2 * r) * (2 * r) : Math.PI * r).toFixed(1));

    const givenDiameter = difficulty === 3;
    const promptDimension = givenDiameter
      ? `diameter ${2 * r} cm`
      : `radius ${r} cm`;

    return {
      id: `tpl-circle-${seed}`,
      primary_skill_slug: "circles-and-cylinders-calculations",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "circle-circumference-area",
      template_params_json: { r, askArea, givenDiameter, seed },
      prompt_markdown: `A circle has ${promptDimension}. Calculate its ${
        askArea ? "area (in cm²)" : "circumference (in cm)"
      }, giving your answer to 1 decimal place.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        decimal_places: 1,
        tolerance: 0.1,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: givenDiameter
            ? `Halve the diameter to get the radius: r = ${2 * r} ÷ 2 = ${r} cm.`
            : askArea
              ? `Use the area formula A = πr² with r = ${r}: A = π × ${r}² = ${r * r}π.`
              : `Use the circumference formula C = 2πr with r = ${r}: C = 2 × π × ${r} = ${2 * r}π.`,
          expected_expression: givenDiameter ? String(r) : null,
          flawed_explanation: givenDiameter
            ? `Substitute the diameter ${2 * r} directly into A = πr².`
            : askArea
              ? `Use A = 2πr = 2 × π × ${r}.`
              : `Use C = πr² = π × ${r}².`,
          is_flawed_step: true,
          mistake_reason: givenDiameter
            ? "Always halve the diameter to find the radius before using A = πr²!"
            : "Don't swap the circle formulae: Circumference = πd = 2πr, Area = πr².",
        },
        {
          step_number: 2,
          explanation: askArea
            ? `Evaluate π × ${r}² ≈ ${rawVal.toFixed(3)}, which rounds to ${expected} cm² (1 d.p.).`
            : `Evaluate 2 × π × ${r} ≈ ${rawVal.toFixed(3)}, which rounds to ${expected} cm (1 d.p.).`,
          expected_expression: String(expected),
          flawed_explanation: `Rounding gives ${givenDiameter ? usedDiamAsRad : wrongFormulaVal}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(wrongFormulaVal),
          misconception_tag: "swapped-area-and-circumference-formula",
          feedback: "Careful! Circumference = 2πr (or πd) and Area = πr².",
        },
        {
          latex: String(usedDiamAsRad),
          misconception_tag: "confused-radius-and-diameter",
          feedback: "Check whether you used radius or diameter (diameter = 2 × radius)!",
        },
        {
          latex: String(askArea ? r * r : 2 * r),
          misconception_tag: "forgot-to-multiply-by-pi",
          feedback: "Remember to multiply by π (≈ 3.14159)!",
        },
      ]),
      hint_principle: "Circumference = πd = 2πr; Area = πr². Remember: radius = diameter ÷ 2.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 18. Year 9: Fractional & Negative Indices + Product Rule for Counting
   */
  "indices-and-counting": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 1) {
      const m = randInt(rng, 3, 7);
      const n = randInt(rng, 4, 8);
      const p = randInt(rng, 2, 4);
      const expected = m * n * p;
      const sumAll = m + n + p;

      return {
        id: `tpl-count-${seed}`,
        primary_skill_slug: "apply-product-rule-for-counting",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "indices-and-counting",
        template_params_json: { m, n, p, seed },
        prompt_markdown: `A café menu offers ${m} starters, ${n} main courses, and ${p} desserts. How many different 3-course meal combinations are possible?`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Use the product rule for counting: multiply the number of choices for each independent stage (${m} × ${n} × ${p}).`,
            expected_expression: String(m * n),
            flawed_explanation: `Add the menu options together: ${m} + ${n} + ${p} = ${sumAll}.`,
            is_flawed_step: true,
            mistake_reason: "When combining independent stages, MULTIPLY the counts rather than adding them!",
          },
          {
            step_number: 2,
            explanation: `${m} × ${n} × ${p} = ${expected} combinations.`,
            expected_expression: String(expected),
            flawed_explanation: `Total = ${sumAll}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(sumAll),
            misconception_tag: "added-choices-instead-of-multiplying",
            feedback: "Multiply the choices at each stage (product rule), don't add them!",
          },
          {
            latex: String(m * n),
            misconception_tag: "forgot-third-stage",
            feedback: `Don't forget to multiply by the ${p} dessert choices too!`,
          },
          {
            latex: String(m * n + p),
            misconception_tag: "added-last-stage",
            feedback: "Multiply all three independent choice counts together.",
          },
        ]),
        hint_principle: "Product rule for counting: multiply the number of options at each independent choice.",
        source: "template",
        status: "verified_auto",
      };
    }

    if (difficulty === 2) {
      const cases: Array<{ label: string; base: number; root: number; power: number; expected: number }> = [
        { label: "8^(2/3)", base: 8, root: 2, power: 2, expected: 4 },
        { label: "27^(2/3)", base: 27, root: 3, power: 2, expected: 9 },
        { label: "16^(3/4)", base: 16, root: 2, power: 3, expected: 8 },
        { label: "25^(3/2)", base: 25, root: 5, power: 3, expected: 125 },
        { label: "64^(2/3)", base: 64, root: 4, power: 2, expected: 16 },
      ];
      const item = pick(rng, cases);

      return {
        id: `tpl-fracidx-${seed}`,
        primary_skill_slug: "evaluate-negative-fractional-indices-and-surds",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Evaluate",
        mark_value: 2,
        template_id: "indices-and-counting",
        template_params_json: { ...item, seed },
        prompt_markdown: `Evaluate ${item.label} without a calculator.`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(item.expected),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Take the root from the denominator first, giving ${item.root}.`,
            expected_expression: String(item.root),
            flawed_explanation: `Multiply ${item.base} by the fraction in the power.`,
            is_flawed_step: true,
            mistake_reason: "A fractional index is a root and a power—never multiply the base by the exponent!",
          },
          {
            step_number: 2,
            explanation: `Raise ${item.root} to the power ${item.power}: ${item.root}^${item.power} = ${item.expected}.`,
            expected_expression: String(item.expected),
            flawed_explanation: `Result = ${Math.round(item.base * 0.5)}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(item.expected), [
          {
            latex: String(item.root),
            misconception_tag: "forgot-numerator-power",
            feedback: `You found the root (${item.root})—now raise it to the power ${item.power}!`,
          },
          {
            latex: String(item.root * item.power),
            misconception_tag: "multiplied-instead-of-power",
            feedback: `Raise ${item.root} to the power ${item.power}, don't multiply ${item.root} × ${item.power}.`,
          },
          {
            latex: String(item.base * item.power),
            misconception_tag: "ignored-denominator-root",
            feedback: "The denominator of a fractional index tells you which root to take first.",
          },
        ]),
        hint_principle: "a^(m/n) = (ⁿ√a)^m: take the nth root first (denominator), then raise to the power m (numerator).",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3: Negative integer index -> simplified_fraction
    const base = pick(rng, [2, 3, 4, 5]);
    const pow = base <= 3 ? pick(rng, [2, 3]) : 2;
    const denom = base ** pow;
    const expectedLatex = `\\frac{1}{${denom}}`;

    return {
      id: `tpl-negidx-${seed}`,
      primary_skill_slug: "evaluate-negative-fractional-indices-and-surds",
      secondary_skill_slugs: [],
      question_type: "free_response",
      difficulty,
      calculator_allowed: false,
      command_word: "Evaluate",
      mark_value: 2,
      template_id: "indices-and-counting",
      template_params_json: { base, pow, denom, seed },
      prompt_markdown: `Evaluate ${base}⁻${pow === 2 ? "²" : "³"} as a simplified fraction.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "simplified_fraction",
        expected_latex: expectedLatex,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `A negative index means take the reciprocal: ${base}^(-${pow}) = 1 / (${base}^${pow}).`,
          expected_expression: null,
          flawed_explanation: `Make the result negative: −(${base}^${pow}) = −${denom}.`,
          is_flawed_step: true,
          mistake_reason: "A negative index gives the RECIPROCAL (1 over aⁿ), NOT a negative number!",
        },
        {
          step_number: 2,
          explanation: `Since ${base}^${pow} = ${denom}, the answer is 1/${denom}.`,
          expected_expression: expectedLatex,
          flawed_explanation: `Answer = −${denom}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(expectedLatex, [
        {
          latex: String(-denom),
          misconception_tag: "treated-negative-index-as-negative-number",
          feedback: "A negative power takes the reciprocal (1 / aⁿ)—it doesn't make the answer negative!",
        },
        {
          latex: `\\frac{1}{${base * pow}}`,
          misconception_tag: "multiplied-base-by-exponent",
          feedback: `${base}^${pow} is ${denom}, not ${base} × ${pow}.`,
        },
        {
          latex: String(-base * pow),
          misconception_tag: "multiplied-by-negative-exponent",
          feedback: "Use a⁻ⁿ = 1 / aⁿ rather than multiplying by −n.",
        },
      ]),
      hint_principle: "Negative index rule: a⁻ⁿ = 1 / aⁿ (the reciprocal).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 19. Year 9: Expanding & Factorising Quadratics (expanded & factorised AST checks!)
   */
  "quadratic-expand-factorise": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const a = randInt(rng, 2, 6);
    const b = randInt(rng, 1, 7);
    const sum = a + b;
    const prod = a * b;

    if (difficulty <= 2) {
      const signB = difficulty === 2 ? -1 : 1;
      const bVal = b * signB;
      const safeB = bVal === -a ? -(b + 1) : bVal;
      const s = a + safeB;
      const p = a * safeB;
      const factorPrompt = `(x + ${a})(x ${safeB >= 0 ? `+ ${safeB}` : `− ${Math.abs(safeB)}`})`;
      const midTerm = s === 0 ? "" : s === 1 ? "+x" : s === -1 ? "-x" : s > 0 ? `+${s}x` : `${s}x`;
      const constTerm = p >= 0 ? `+${p}` : `${p}`;
      const expectedLatex = `x^2${midTerm}${constTerm}`;

      return {
        id: `tpl-quad-exp-${seed}`,
        primary_skill_slug: "expand-and-factorise-quadratics-and-triples",
        secondary_skill_slugs: [],
        question_type: "free_response",
        difficulty,
        calculator_allowed: false,
        command_word: "Expand and simplify",
        mark_value: 2,
        template_id: "quadratic-expand-factorise",
        template_params_json: { a, safeB, s, p, seed },
        prompt_markdown: `Expand and simplify: ${factorPrompt}`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "expanded",
          expected_latex: expectedLatex,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Multiply every term in the first bracket by every term in the second: x² + ${safeB >= 0 ? `${safeB}x` : `(${safeB}x)`} + ${a}x + (${p}).`,
            expected_expression: null,
            flawed_explanation: `Square x and multiply the numbers only: x² ${constTerm}.`,
            is_flawed_step: true,
            mistake_reason: "Don't forget the middle cross-terms (Outer + Inner in FOIL)!",
          },
          {
            step_number: 2,
            explanation: `Collect the x terms (${a} + ${safeB} = ${s}) to get ${expectedLatex.replace(/\+/g, " + ").replace(/-/g, " − ")}.`,
            expected_expression: expectedLatex,
            flawed_explanation: `Result: x² ${constTerm}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(expectedLatex, [
          {
            latex: `x^2${constTerm}`,
            misconception_tag: "omitted-middle-term-expanding",
            feedback: "You missed the middle x term! Multiply all 4 pairs (FOIL).",
          },
          {
            latex: `x^2+${Math.abs(a) + Math.abs(safeB)}x+${Math.abs(a) + Math.abs(safeB)}`,
            misconception_tag: "added-constants-instead-of-multiplying",
            feedback: "The constant term is the PRODUCT of the two numbers, not their sum!",
          },
          {
            latex: `2x${midTerm}${constTerm}`,
            misconception_tag: "x-times-x-as-2x",
            feedback: "x × x is x², not 2x!",
          },
        ]),
        hint_principle: "Multiply all four pairs (FOIL) and collect the like x terms: (x + a)(x + b) = x² + (a + b)x + ab.",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3: Factorise monic quadratic x^2 + sum*x + prod
    const expectedLatex = `(x+${a})(x+${b})`;
    return {
      id: `tpl-quad-fac-${seed}`,
      primary_skill_slug: "expand-and-factorise-quadratics-and-triples",
      secondary_skill_slugs: [],
      question_type: "free_response",
      difficulty,
      calculator_allowed: false,
      command_word: "Factorise",
      mark_value: 2,
      template_id: "quadratic-expand-factorise",
      template_params_json: { a, b, sum, prod, seed },
      prompt_markdown: `Factorise fully: x² + ${sum}x + ${prod}`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "factorised",
        expected_latex: expectedLatex,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Find two numbers that multiply to ${prod} and add to ${sum}: ${a} and ${b}.`,
          expected_expression: null,
          flawed_explanation: `Pick ${sum} and ${prod} directly inside the brackets: (x + ${sum})(x + ${prod}).`,
          is_flawed_step: true,
          mistake_reason: "Find two numbers whose PRODUCT is the constant term and whose SUM is the x coefficient.",
        },
        {
          step_number: 2,
          explanation: `Write as a product of two brackets: (x + ${a})(x + ${b}).`,
          expected_expression: expectedLatex,
          flawed_explanation: `(x + ${sum})(x + ${prod}).`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(expectedLatex, [
        {
          latex: `(x+${sum})(x+${prod})`,
          misconception_tag: "put-b-and-c-directly-in-brackets",
          feedback: `Find two numbers that multiply to ${prod} and add to ${sum}.`,
        },
        {
          latex: `(x-${a})(x-${b})`,
          misconception_tag: "sign-error-factorising-quadratic",
          feedback: "Both signs in the quadratic are positive, so both brackets use +.",
        },
        {
          latex: `(x+${a + 1})(x+${b})`,
          misconception_tag: "wrong-factor-pair",
          feedback: `Check your factor pair: their product must equal ${prod} and sum must equal ${sum}.`,
        },
      ]),
      hint_principle: "For x² + bx + c, find two numbers that multiply to c and add to b.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 20. Year 9: Rearranging Formulae (Changing the Subject — algebraic check!)
   */
  "rearrange-linear-formula": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const a = randInt(rng, 2, 7);
    const b = randInt(rng, 2, 9);
    const isPlus = difficulty === 1 ? true : rng() > 0.5;
    const eqPrompt = `y = ${a}x ${isPlus ? "+" : "−"} ${b}`;
    const expectedLatex = `\\frac{y${isPlus ? "-" : "+"}${b}}{${a}}`;
    const prettyAns = `(y ${isPlus ? "−" : "+"} ${b}) / ${a}`;

    return {
      id: `tpl-rearr-${seed}`,
      primary_skill_slug: "rearrange-formulae-including-powers-roots",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Rearrange",
      mark_value: 2,
      template_id: "rearrange-linear-formula",
      template_params_json: { a, b, isPlus, seed },
      prompt_markdown: `Make x the subject of the formula: ${eqPrompt}`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "algebraic",
        expected_latex: expectedLatex,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `${isPlus ? "Subtract" : "Add"} ${b} on both sides: y ${isPlus ? "−" : "+"} ${b} = ${a}x.`,
          expected_expression: `y${isPlus ? "-" : "+"}${b}`,
          flawed_explanation: `Divide y by ${a} only, leaving ${b} untouched: x = y/${a} ${isPlus ? "−" : "+"} ${b}.`,
          is_flawed_step: true,
          mistake_reason: `Clear the constant term (${isPlus ? `+ ${b}` : `− ${b}`}) first, or divide EVERY term by ${a}!`,
        },
        {
          step_number: 2,
          explanation: `Divide both sides by ${a}: x = ${prettyAns}.`,
          expected_expression: expectedLatex,
          flawed_explanation: `x = y/${a} ${isPlus ? "−" : "+"} ${b}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(expectedLatex, [
        {
          latex: `\\frac{y${isPlus ? "+" : "-"}${b}}{${a}}`,
          misconception_tag: "wrong-inverse-sign-rearranging",
          feedback: `Use the inverse operation to move ${b} to the other side!`,
        },
        {
          latex: `\\frac{y}{${a}}${isPlus ? "-" : "+"}${b}`,
          misconception_tag: "divided-only-first-term",
          feedback: `Divide the ENTIRE side (y ${isPlus ? "−" : "+"} ${b}) by ${a}, not just y!`,
        },
        {
          latex: `${a}(y${isPlus ? "-" : "+"}${b})`,
          misconception_tag: "multiplied-instead-of-divided",
          feedback: `To undo multiplying by ${a}, divide by ${a}.`,
        },
      ]),
      hint_principle: "Undo operations in reverse order (just like solving an equation): clear +/− terms first, then divide.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 21. Year 9: Right-Angled Trigonometry (SOHCAHTOA — uses right_triangle SVG!)
   */
  "sohcahtoa-trig": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const angle = pick(rng, [25, 30, 35, 40, 50, 55, 60]);
    const rad = (angle * Math.PI) / 180;
    const hyp = randInt(rng, 8, 18);
    const useSin = difficulty === 1 ? true : rng() > 0.5;
    const rawExpected = useSin ? hyp * Math.sin(rad) : hyp * Math.cos(rad);
    const expected = Number(rawExpected.toFixed(1));
    const wrongTrig = Number(
      (useSin ? hyp * Math.cos(rad) : hyp * Math.sin(rad)).toFixed(1)
    );
    const wrongDivide = Number(
      (useSin ? hyp / Math.sin(rad) : hyp / Math.cos(rad)).toFixed(1)
    );
    const wrongTan = Number((hyp * Math.tan(rad)).toFixed(1));

    const ratioName = useSin ? "sin" : "cos";
    const sideRole = useSin ? "opposite" : "adjacent";

    return {
      id: `tpl-trig-${seed}`,
      primary_skill_slug: "right-angled-trigonometry-sides-angles",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 3,
      template_id: "sohcahtoa-trig",
      template_params_json: { angle, hyp, useSin, seed },
      prompt_markdown: `In a right-angled triangle, the hypotenuse is ${hyp} cm and the angle at the base is ${angle}°. Calculate the length of the ${sideRole} side x (in cm), correct to 1 decimal place.`,
      diagram_spec: {
        type: "right_triangle",
        params: {
          height_label: useSin ? "x" : `${angle}°`,
          base_label: useSin ? `${angle}°` : "x",
          hypotenuse_label: `${hyp} cm`,
        },
      },
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        decimal_places: 1,
        tolerance: 0.1,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Label O, A, H: we have H = ${hyp} cm and want ${sideRole[0].toUpperCase()} = x, so use ${ratioName}(${angle}°) = x / ${hyp}.`,
          expected_expression: null,
          flawed_explanation: `Use ${useSin ? "cos" : "sin"}(${angle}°) = x / ${hyp}.`,
          is_flawed_step: true,
          mistake_reason: `Remember SOHCAHTOA: Sin = O/H, Cos = A/H, Tan = O/A.`,
        },
        {
          step_number: 2,
          explanation: `Multiply both sides by ${hyp}: x = ${hyp} × ${ratioName}(${angle}°) ≈ ${rawExpected.toFixed(3)} → ${expected} cm (1 d.p.).`,
          expected_expression: String(expected),
          flawed_explanation: `x ≈ ${wrongTrig} cm.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(wrongTrig),
          misconception_tag: "wrong-trig-ratio-sohcahtoa",
          feedback: `Check SOHCAHTOA! ${useSin ? "Opposite & Hypotenuse uses SIN" : "Adjacent & Hypotenuse uses COS"}.`,
        },
        {
          latex: String(wrongDivide),
          misconception_tag: "divided-instead-of-multiplied-trig",
          feedback: `x is on top of the fraction (x / ${hyp}), so MULTIPLY by ${hyp}!`,
        },
        {
          latex: String(wrongTan),
          misconception_tag: "used-tan-with-hypotenuse",
          feedback: "Tan uses Opposite and Adjacent—when you know the Hypotenuse, use Sin or Cos.",
        },
      ]),
      hint_principle: "SOHCAHTOA: sin θ = O/H, cos θ = A/H, tan θ = O/A. Make sure your calculator is in DEG mode!",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 22. Year 9: Accuracy of Measures — Upper & Lower Bounds
   */
  "error-interval-bounds": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 1) {
      const m = randInt(rng, 12, 45);
      const askUpper = rng() > 0.5;
      const expected = askUpper ? m + 0.5 : m - 0.5;
      const opposite = askUpper ? m - 0.5 : m + 0.5;

      return {
        id: `tpl-bound-int-${seed}`,
        primary_skill_slug: "error-intervals-and-sectors",
        secondary_skill_slugs: [],
        question_type: "free_response",
        difficulty,
        calculator_allowed: false,
        command_word: "Find",
        mark_value: 1,
        template_id: "error-interval-bounds",
        template_params_json: { m, askUpper, seed },
        prompt_markdown: `A ribbon has length ${m} cm, rounded to the nearest centimetre. Write down the ${
          askUpper ? "upper" : "lower"
        } bound of its length (in cm).`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          unit: "cm",
          require_unit: false,
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Halve the rounding unit (1 cm ÷ 2 = 0.5 cm).`,
            expected_expression: "0.5",
            flawed_explanation: `Use 0.4 cm (since .4 rounds down and .5 rounds up).`,
            is_flawed_step: true,
            mistake_reason: "Even though 12.5 rounds up, the upper bound is ALWAYS written as +0.5 (strict inequality < 12.5), never .4 or .49!",
          },
          {
            step_number: 2,
            explanation: `${askUpper ? "Add" : "Subtract"} 0.5 cm: ${m} ${askUpper ? "+" : "−"} 0.5 = ${expected} cm.`,
            expected_expression: String(expected),
            flawed_explanation: `${askUpper ? m + 0.4 : m - 0.4} cm.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(askUpper ? m + 0.4 : m - 0.4),
            misconception_tag: "wrote-point-4-instead-of-point-5",
            feedback: "Upper/lower bounds always add or subtract HALF the degree of accuracy (0.5), never 0.4!",
          },
          {
            latex: String(opposite),
            misconception_tag: "swapped-upper-and-lower-bound",
            feedback: `Check whether the question asks for the ${askUpper ? "upper (+0.5)" : "lower (−0.5)"} bound!`,
          },
          {
            latex: String(askUpper ? m + 1 : m - 1),
            misconception_tag: "forgot-to-halve-accuracy-unit",
            feedback: "Halve the rounding unit (1 cm ÷ 2 = 0.5 cm) before adding/subtracting.",
          },
        ]),
        hint_principle: "Bounds = rounded value ± (half the degree of accuracy). Never write .49 or .99 for an upper bound.",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 2–3: Rounded to nearest 10 cm or 0.1 m -> upper/lower bound
    const isTen = difficulty === 2;
    const base = isTen ? randInt(rng, 4, 15) * 10 : Number((randInt(rng, 32, 88) / 10).toFixed(1));
    const halfUnit = isTen ? 5 : 0.05;
    const askUpper = rng() > 0.5;
    const expected = Number((askUpper ? base + halfUnit : base - halfUnit).toFixed(2));
    const opposite = Number((askUpper ? base - halfUnit : base + halfUnit).toFixed(2));

    return {
      id: `tpl-bound-adv-${seed}`,
      primary_skill_slug: "error-intervals-and-sectors",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Find",
      mark_value: 2,
      template_id: "error-interval-bounds",
      template_params_json: { base, halfUnit, askUpper, seed },
      prompt_markdown: `A measurement is recorded as ${base}${isTen ? " cm, rounded to the nearest 10 cm" : " m, rounded to 1 decimal place"}. Find its ${
        askUpper ? "upper" : "lower"
      } bound.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 1e-6,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Half the degree of accuracy (${isTen ? "10" : "0.1"} ÷ 2) = ${halfUnit}.`,
          expected_expression: String(halfUnit),
          flawed_explanation: `Add/subtract the full rounding unit (${isTen ? "10" : "0.1"}).`,
          is_flawed_step: true,
          mistake_reason: "Always HALVE the rounding unit first before adding or subtracting!",
        },
        {
          step_number: 2,
          explanation: `${base} ${askUpper ? "+" : "−"} ${halfUnit} = ${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `${Number((askUpper ? base + halfUnit * 2 : base - halfUnit * 2).toFixed(2))}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(opposite),
          misconception_tag: "swapped-upper-and-lower-bound",
          feedback: `Double-check whether you need the ${askUpper ? "upper" : "lower"} bound.`,
        },
        {
          latex: String(Number((askUpper ? base + halfUnit * 2 : base - halfUnit * 2).toFixed(2))),
          misconception_tag: "forgot-to-halve-accuracy-unit",
          feedback: `Remember to halve ${isTen ? "10" : "0.1"} to get ${halfUnit}!`,
        },
        {
          latex: String(Number((askUpper ? base + 0.5 : base - 0.5).toFixed(2))),
          misconception_tag: "always-used-0-point-5",
          feedback: `0.5 is only for nearest whole number—here half the accuracy unit is ${halfUnit}.`,
        },
      ]),
      hint_principle: "Bounds = rounded value ± (½ × rounding unit).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 23. Year 9: Transformations — Vector Translations & Enlargements (coordinate check!)
   */
  "vector-translation-enlargement": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty <= 2) {
      const x = randInt(rng, -4, 6);
      const y = randInt(rng, -4, 6);
      const dx = difficulty === 1 ? randInt(rng, 2, 6) : pick(rng, [-5, -4, -3, 3, 4, 5]);
      const dy = difficulty === 1 ? randInt(rng, 1, 5) : pick(rng, [-5, -3, -2, 2, 4, 6]);
      const nx = x + dx;
      const ny = y + dy;
      const expectedLatex = `(${nx}, ${ny})`;

      return {
        id: `tpl-trans-${seed}`,
        primary_skill_slug: "perform-describe-transformations-and-constructions",
        secondary_skill_slugs: [],
        question_type: "free_response",
        difficulty,
        calculator_allowed: false,
        command_word: "Find",
        mark_value: 2,
        template_id: "vector-translation-enlargement",
        template_params_json: { x, y, dx, dy, seed },
        prompt_markdown: `Point P(${x}, ${y}) is translated by the column vector (${dx} across, ${dy} up). Write the coordinates of its image P' in the form (x, y).`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "coordinate",
          expected_latex: expectedLatex,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Add the horizontal shift to x: ${x} + (${dx}) = ${nx}.`,
            expected_expression: String(nx),
            flawed_explanation: `Subtract the vector instead of adding: (${x} − ${dx}, ${y} − ${dy}).`,
            is_flawed_step: true,
            mistake_reason: "To apply a translation vector, ADD its components to the original coordinates!",
          },
          {
            step_number: 2,
            explanation: `Add the vertical shift to y: ${y} + (${dy}) = ${ny}, giving P'${expectedLatex}.`,
            expected_expression: expectedLatex,
            flawed_explanation: `P'(${x - dx}, ${y - dy}).`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(expectedLatex, [
          {
            latex: `(${x - dx}, ${y - dy})`,
            misconception_tag: "subtracted-translation-vector",
            feedback: "Add the translation vector components to (x, y)—don't subtract them!",
          },
          {
            latex: `(${x + dy}, ${y + dx})`,
            misconception_tag: "swapped-vector-x-and-y",
            feedback: "Top number moves x (left/right); bottom number moves y (up/down).",
          },
          {
            latex: `(${ny}, ${nx})`,
            misconception_tag: "swapped-coordinate-order",
            feedback: "Coordinates are always written (x, y) — along the corridor, up the stairs!",
          },
        ]),
        hint_principle: "Translation by vector (a, b) moves point (x, y) to (x + a, y + b).",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3: Enlargement from origin (including negative scale factor!)
    const x = pick(rng, [-3, -2, 2, 3, 4]);
    const y = pick(rng, [-4, -2, 1, 3, 5]);
    const k = pick(rng, [-2, -3, 2, 3]);
    const nx = x * k;
    const ny = y * k;
    const expectedLatex = `(${nx}, ${ny})`;

    return {
      id: `tpl-enlarge-${seed}`,
      primary_skill_slug: "perform-describe-transformations-and-constructions",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Find",
      mark_value: 2,
      template_id: "vector-translation-enlargement",
      template_params_json: { x, y, k, seed },
      prompt_markdown: `Point A(${x}, ${y}) is enlarged by scale factor ${k} with centre of enlargement (0, 0). Write the coordinates of A' in the form (x, y).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "coordinate",
        expected_latex: expectedLatex,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `From the origin (0, 0), multiply both coordinates by scale factor ${k}: x' = ${x} × (${k}) = ${nx}.`,
          expected_expression: String(nx),
          flawed_explanation: `Add ${k} to each coordinate: (${x + k}, ${y + k}).`,
          is_flawed_step: true,
          mistake_reason: "Enlargement MULTIPLIES distances from the centre by the scale factor—never adds!",
        },
        {
          step_number: 2,
          explanation: `Multiply y by ${k}: y' = ${y} × (${k}) = ${ny}, giving A'${expectedLatex}.`,
          expected_expression: expectedLatex,
          flawed_explanation: `A'(${x + k}, ${y + k}).`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(expectedLatex, [
        {
          latex: `(${x + k}, ${y + k})`,
          misconception_tag: "added-scale-factor-instead-of-multiplying",
          feedback: "Multiply coordinates by the scale factor rather than adding it!",
        },
        {
          latex: `(${-nx}, ${-ny})`,
          misconception_tag: "sign-error-negative-enlargement",
          feedback: "Watch the sign of the scale factor—a negative scale factor inverts the point through the origin.",
        },
        {
          latex: `(${ny}, ${nx})`,
          misconception_tag: "swapped-coordinate-order",
          feedback: "Keep coordinates in (x, y) order!",
        },
      ]),
      hint_principle: "Enlargement from (0, 0) by scale factor k maps (x, y) → (kx, ky).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 24. KS3 Science (Physics P3): Speed = Distance ÷ Time
   */
  "science-speed-distance-time": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const speed = randInt(rng, 3, 18);
    const time = difficulty === 1 ? randInt(rng, 4, 12) : randInt(rng, 5, 25);
    const distance = speed * time;
    const findDistance = difficulty === 3;
    const expected = findDistance ? distance : speed;

    return {
      id: `tpl-sci-speed-${seed}`,
      primary_skill_slug: "resultant-forces-and-motion-graphs",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-speed-distance-time",
      template_params_json: { speed, time, distance, findDistance, seed },
      prompt_markdown: findDistance
        ? `A cyclist travels at a steady speed of ${speed} m/s for ${time} s. Calculate the distance travelled (include units, e.g. m).`
        : `A sprinter runs ${distance} m in ${time} s. Calculate their average speed (include units, e.g. m/s).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: findDistance ? "m" : "m/s",
        require_unit: true,
        tolerance: 0.01,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: findDistance
            ? `Rearrange speed = distance ÷ time to distance = speed × time.`
            : `Use speed = distance ÷ time.`,
          expected_expression: null,
          flawed_explanation: findDistance
            ? `Divide speed by time: ${speed} ÷ ${time}.`
            : `Multiply distance by time: ${distance} × ${time}.`,
          is_flawed_step: true,
          mistake_reason: "Remember the DST triangle: Speed = Distance ÷ Time, so Distance = Speed × Time.",
        },
        {
          step_number: 2,
          explanation: findDistance
            ? `Distance = ${speed} × ${time} = ${distance} m.`
            : `Speed = ${distance} ÷ ${time} = ${speed} m/s.`,
          expected_expression: String(expected),
          flawed_explanation: findDistance
            ? `Distance = ${Number((speed / time).toFixed(2))} m.`
            : `Speed = ${distance * time} m/s.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(findDistance ? Number((speed / time).toFixed(2)) : distance * time),
          misconception_tag: "inverted-speed-distance-time-formula",
          feedback: "Check your formula: Speed = Distance ÷ Time (m/s), Distance = Speed × Time (m).",
        },
        {
          latex: String(distance + time),
          misconception_tag: "added-quantities-in-formula",
          feedback: "Speed, distance, and time are linked by multiplication/division, not addition.",
        },
        {
          latex: String(expected + 2),
          misconception_tag: "arithmetic-slip",
          feedback: "Re-check your calculation carefully.",
        },
      ]),
      hint_principle: "Speed (m/s) = Distance (m) ÷ Time (s). Always include SI units!",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 25. KS3 Science (Physics P4): Weight = Mass × Gravitational Field Strength (W = mg)
   */
  "science-weight-gravity": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const useGrams = difficulty === 3;
    const massKg = useGrams
      ? pick(rng, [0.5, 1.5, 2.5, 3.5])
      : randInt(rng, 4, 45);
    const g = difficulty === 1 ? 10 : 9.8;
    const expected = Number((massKg * g).toFixed(1));
    const massPrompt = useGrams ? `${massKg * 1000} g` : `${massKg} kg`;

    return {
      id: `tpl-sci-weight-${seed}`,
      primary_skill_slug: "astronomy-data-gravity-and-seasons",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: useGrams ? 3 : 2,
      template_id: "science-weight-gravity",
      template_params_json: { massKg, g, useGrams, seed },
      prompt_markdown: `An object has a mass of ${massPrompt} on Earth (g = ${g} N/kg). Calculate its weight (include unit N).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "N",
        require_unit: true,
        tolerance: 0.05,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: useGrams
            ? `Convert mass from grams to kilograms first: ${massKg * 1000} g ÷ 1000 = ${massKg} kg.`
            : `Use Weight = mass × gravitational field strength (W = m × g).`,
          expected_expression: useGrams ? String(massKg) : null,
          flawed_explanation: useGrams
            ? `Substitute ${massKg * 1000} g directly into W = m × g.`
            : `Divide mass by g: ${massKg} ÷ ${g}.`,
          is_flawed_step: true,
          mistake_reason: useGrams
            ? "Mass MUST be in kilograms (kg) before multiplying by g (N/kg)!"
            : "Weight = mass × g (multiply, don't divide).",
        },
        {
          step_number: 2,
          explanation: `W = ${massKg} kg × ${g} N/kg = ${expected} N.`,
          expected_expression: String(expected),
          flawed_explanation: `W = ${useGrams ? massKg * 1000 * g : Number((massKg / g).toFixed(2))} N.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(massKg),
          misconception_tag: "confused-mass-and-weight",
          feedback: "Mass (kg) and Weight (N) are different! Multiply mass in kg by g to find weight in Newtons.",
        },
        {
          latex: String(useGrams ? Number((massKg * 1000 * g).toFixed(1)) : Number((massKg / g).toFixed(1))),
          misconception_tag: useGrams ? "forgot-grams-to-kg-conversion" : "divided-instead-of-multiplied",
          feedback: useGrams
            ? "Remember to convert grams to kilograms (÷ 1000) first!"
            : "Multiply mass by g: W = m × g.",
        },
        {
          latex: String(Number((massKg + g).toFixed(1))),
          misconception_tag: "added-mass-and-gravity",
          feedback: "Multiply mass by gravitational field strength (W = m × g).",
        },
      ]),
      hint_principle: "Weight (N) = mass (kg) × gravitational field strength (N/kg). Convert g → kg first!",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 26. KS3/GCSE Science (Physics P1 & Y9 Energy): Efficiency & Energy Transfers
   */
  "science-efficiency-energy": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty <= 2) {
      const total = pick(rng, [100, 200, 250, 400, 500, 800]);
      const pct = pick(rng, [20, 25, 30, 40, 60, 75, 80]);
      const useful = (total * pct) / 100;
      const wasted = total - useful;

      return {
        id: `tpl-sci-eff-${seed}`,
        primary_skill_slug: "energy-stores-and-efficiency-calcs",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: true,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "science-efficiency-energy",
        template_params_json: { total, useful, pct, seed },
        prompt_markdown: `A lamp receives ${total} J of electrical energy and transfers ${useful} J usefully as light. Calculate its percentage efficiency (include %).`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(pct),
          unit: "%",
          require_unit: false,
          tolerance: 0.05,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Use Efficiency = (useful output energy ÷ total input energy) × 100%.`,
            expected_expression: null,
            flawed_explanation: `Divide total input by useful output: (${total} ÷ ${useful}) × 100%.`,
            is_flawed_step: true,
            mistake_reason: "Efficiency can NEVER exceed 100%! Always put useful output on top and total input on the bottom.",
          },
          {
            step_number: 2,
            explanation: `Efficiency = (${useful} ÷ ${total}) × 100% = ${pct}%.`,
            expected_expression: String(pct),
            flawed_explanation: `Efficiency = ${Math.round((total / useful) * 100)}%.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(pct), [
          {
            latex: String(100 - pct),
            misconception_tag: "calculated-wasted-instead-of-useful",
            feedback: `${100 - pct}% is the WASTED percentage (${wasted} J)—efficiency uses the useful output (${useful} J)!`,
          },
          {
            latex: String(wasted),
            misconception_tag: "subtracted-instead-of-percentage",
            feedback: `${wasted} J is the wasted energy in joules—divide useful by total and multiply by 100 for % efficiency.`,
          },
          {
            latex: String(Number((total / useful).toFixed(2))),
            misconception_tag: "inverted-efficiency-fraction",
            feedback: "Efficiency = useful ÷ total (always ≤ 100%).",
          },
        ]),
        hint_principle: "Efficiency (%) = (useful energy output ÷ total energy input) × 100.",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3 (Y9 GCSE Bridge): Kinetic Energy Ek = 0.5 * m * v^2
    const m = randInt(rng, 2, 12) * 2;
    const v = randInt(rng, 3, 10);
    const expected = 0.5 * m * v * v;

    return {
      id: `tpl-sci-ke-${seed}`,
      primary_skill_slug: "aqa-energy-calculations-and-resources",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 3,
      template_id: "science-efficiency-energy",
      template_params_json: { m, v, expected, seed },
      prompt_markdown: `A trolley of mass ${m} kg moves at ${v} m/s. Calculate its kinetic energy using Ek = ½mv² (include unit J).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "J",
        require_unit: true,
        tolerance: 0.05,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Square the speed first: v² = ${v}² = ${v * v}.`,
          expected_expression: String(v * v),
          flawed_explanation: `Multiply ½ × ${m} × ${v} without squaring v.`,
          is_flawed_step: true,
          mistake_reason: "In Ek = ½mv², ONLY the speed v is squared—don't forget the square!",
        },
        {
          step_number: 2,
          explanation: `Ek = 0.5 × ${m} × ${v * v} = ${expected} J.`,
          expected_expression: String(expected),
          flawed_explanation: `Ek = ${0.5 * m * v} J.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(0.5 * m * v),
          misconception_tag: "forgot-to-square-velocity",
          feedback: "Remember to square the velocity (v²) in Ek = ½mv²!",
        },
        {
          latex: String(m * v * v),
          misconception_tag: "forgot-half-in-ke",
          feedback: "Don't forget the ½ (0.5) at the front of Ek = ½mv²!",
        },
        {
          latex: String(0.5 * m * m * v * v),
          misconception_tag: "squared-mass-and-velocity",
          feedback: "Only the speed v is squared, not the mass m!",
        },
      ]),
      hint_principle: "Kinetic energy Ek = 0.5 × mass (kg) × speed² (m/s)² measured in Joules (J).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 27. KS3 Science (Physics P6): Ohm's Law (V = I × R)
   */
  "science-ohms-law": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const current = difficulty === 1 ? randInt(rng, 2, 6) : pick(rng, [0.5, 1.5, 2, 2.5, 3, 4]);
    const resistance = randInt(rng, 3, 15);
    const voltage = Number((current * resistance).toFixed(1));
    const findCurrent = difficulty === 3;
    const expected = findCurrent ? current : voltage;

    return {
      id: `tpl-sci-ohm-${seed}`,
      primary_skill_slug: "build-measure-and-calculate-circuits",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-ohms-law",
      template_params_json: { current, resistance, voltage, findCurrent, seed },
      prompt_markdown: findCurrent
        ? `A ${resistance} Ω resistor has a potential difference of ${voltage} V across it. Calculate the current flowing through it (include unit A).`
        : `A current of ${current} A flows through a ${resistance} Ω resistor. Calculate the potential difference across the resistor (include unit V).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: findCurrent ? "A" : "V",
        require_unit: true,
        tolerance: 0.05,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: findCurrent
            ? `Rearrange V = I × R to I = V ÷ R.`
            : `Use Ohm's Law: V = I × R.`,
          expected_expression: null,
          flawed_explanation: findCurrent
            ? `Multiply voltage by resistance: ${voltage} × ${resistance}.`
            : `Divide resistance by current: ${resistance} ÷ ${current}.`,
          is_flawed_step: true,
          mistake_reason: "Check Ohm's Law: V = I × R, so I = V ÷ R.",
        },
        {
          step_number: 2,
          explanation: findCurrent
            ? `I = ${voltage} ÷ ${resistance} = ${current} A.`
            : `V = ${current} × ${resistance} = ${voltage} V.`,
          expected_expression: String(expected),
          flawed_explanation: findCurrent
            ? `I = ${voltage * resistance} A.`
            : `V = ${Number((resistance / current).toFixed(2))} V.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(findCurrent ? Number((voltage * resistance).toFixed(1)) : Number((resistance / current).toFixed(2))),
          misconception_tag: "inverted-ohms-law",
          feedback: "V = I × R, so I = V ÷ R and R = V ÷ I.",
        },
        {
          latex: String(Number((voltage + resistance).toFixed(1))),
          misconception_tag: "added-electrical-quantities",
          feedback: "Ohm's Law multiplies current and resistance (V = I × R).",
        },
        {
          latex: String(Number((expected + 1.5).toFixed(1))),
          misconception_tag: "arithmetic-slip",
          feedback: "Double-check your arithmetic!",
        },
      ]),
      hint_principle: "Ohm's Law: Potential difference V (volts) = Current I (amps) × Resistance R (ohms).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 28. KS3/GCSE Science (Physics Particle Model): Density = Mass ÷ Volume
   */
  "science-density-mass-volume": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const density = pick(rng, [2, 2.5, 3, 4, 5, 7.5, 8]);
    const volume = randInt(rng, 4, 20);
    const mass = Number((density * volume).toFixed(1));
    const findMass = difficulty === 3;
    const expected = findMass ? mass : density;

    return {
      id: `tpl-sci-dens-${seed}`,
      primary_skill_slug: "aqa-density-shc-latent-heat-and-gas-pressure",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-density-mass-volume",
      template_params_json: { density, volume, mass, findMass, seed },
      prompt_markdown: findMass
        ? `A metal block has a density of ${density} g/cm³ and a volume of ${volume} cm³. Calculate its mass (include unit g).`
        : `A rock has a mass of ${mass} g and a volume of ${volume} cm³. Calculate its density (include unit g/cm^3).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: findMass ? "g" : "g/cm^3",
        require_unit: true,
        tolerance: 0.05,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: findMass
            ? `Rearrange density = mass ÷ volume to mass = density × volume.`
            : `Use density = mass ÷ volume.`,
          expected_expression: null,
          flawed_explanation: findMass
            ? `Divide volume by density: ${volume} ÷ ${density}.`
            : `Multiply mass by volume: ${mass} × ${volume}.`,
          is_flawed_step: true,
          mistake_reason: "Density = Mass ÷ Volume (g/cm³), so Mass = Density × Volume.",
        },
        {
          step_number: 2,
          explanation: findMass
            ? `Mass = ${density} × ${volume} = ${mass} g.`
            : `Density = ${mass} ÷ ${volume} = ${density} g/cm³.`,
          expected_expression: String(expected),
          flawed_explanation: findMass
            ? `Mass = ${Number((volume / density).toFixed(2))} g.`
            : `Density = ${mass * volume} g/cm³.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(findMass ? Number((volume / density).toFixed(2)) : Number((mass * volume).toFixed(1))),
          misconception_tag: "inverted-density-formula",
          feedback: "Density = Mass ÷ Volume (think of the unit g/cm³ — grams divided by cm³!).",
        },
        {
          latex: String(Number((mass + volume).toFixed(1))),
          misconception_tag: "added-mass-and-volume",
          feedback: "Divide mass by volume rather than adding them.",
        },
        {
          latex: String(Number((expected * 2).toFixed(1))),
          misconception_tag: "arithmetic-slip",
          feedback: "Re-check your calculation.",
        },
      ]),
      hint_principle: "Density (g/cm³) = Mass (g) ÷ Volume (cm³).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 29. KS3 Science (Physics P7 Waves): Wave Speed = Frequency × Wavelength (v = fλ)
   */
  "science-wave-speed": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const freq = randInt(rng, 4, 25);
    const wavelength = difficulty === 1 ? randInt(rng, 2, 8) : pick(rng, [0.5, 1.5, 2.5, 4]);
    const speed = Number((freq * wavelength).toFixed(1));
    const findFreq = difficulty === 3;
    const expected = findFreq ? freq : speed;

    return {
      id: `tpl-sci-wave-${seed}`,
      primary_skill_slug: "interpret-oscilloscopes-and-wave-speed",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-wave-speed",
      template_params_json: { freq, wavelength, speed, findFreq, seed },
      prompt_markdown: findFreq
        ? `A water wave travels at ${speed} m/s with a wavelength of ${wavelength} m. Calculate its frequency (include unit Hz).`
        : `A wave has a frequency of ${freq} Hz and a wavelength of ${wavelength} m. Calculate its wave speed (include unit m/s).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: findFreq ? "Hz" : "m/s",
        require_unit: true,
        tolerance: 0.05,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: findFreq
            ? `Rearrange v = f × λ to f = v ÷ λ.`
            : `Use the wave equation v = f × λ.`,
          expected_expression: null,
          flawed_explanation: findFreq
            ? `Multiply speed by wavelength: ${speed} × ${wavelength}.`
            : `Divide frequency by wavelength: ${freq} ÷ ${wavelength}.`,
          is_flawed_step: true,
          mistake_reason: "Wave speed v = frequency (f) × wavelength (λ).",
        },
        {
          step_number: 2,
          explanation: findFreq
            ? `f = ${speed} ÷ ${wavelength} = ${freq} Hz.`
            : `v = ${freq} × ${wavelength} = ${speed} m/s.`,
          expected_expression: String(expected),
          flawed_explanation: findFreq
            ? `f = ${speed * wavelength} Hz.`
            : `v = ${Number((freq / wavelength).toFixed(2))} m/s.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(findFreq ? Number((speed * wavelength).toFixed(1)) : Number((freq / wavelength).toFixed(2))),
          misconception_tag: "inverted-wave-equation",
          feedback: "Wave speed = frequency × wavelength (v = fλ), so f = v ÷ λ.",
        },
        {
          latex: String(Number((freq + wavelength).toFixed(1))),
          misconception_tag: "added-frequency-and-wavelength",
          feedback: "Multiply frequency and wavelength—don't add them!",
        },
        {
          latex: String(Number((expected + 3).toFixed(1))),
          misconception_tag: "arithmetic-slip",
          feedback: "Check your arithmetic carefully.",
        },
      ]),
      hint_principle: "Wave speed (m/s) = frequency (Hz) × wavelength (m).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 30. KS3/GCSE Science (Biology B1 & Y9 Cells): Magnification = Image Size ÷ Actual Size
   */
  "science-magnification": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const actualMm = pick(rng, [0.02, 0.05, 0.1, 0.2, 0.25]);
    const mag = difficulty === 1 ? pick(rng, [100, 200, 400]) : pick(rng, [150, 250, 500, 800]);
    const imageMm = Number((actualMm * mag).toFixed(2));
    const expected = mag;

    return {
      id: `tpl-sci-mag-${seed}`,
      primary_skill_slug: "microscopy-and-cell-specialisation",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-magnification",
      template_params_json: { actualMm, imageMm, mag, seed },
      prompt_markdown: `Under a microscope, a cell with an actual diameter of ${actualMm} mm appears as an image ${imageMm} mm wide. Calculate the magnification.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0.1,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Use the IAM triangle: Magnification = Image size ÷ Actual size (both in mm).`,
          expected_expression: null,
          flawed_explanation: `Divide Actual size by Image size: ${actualMm} ÷ ${imageMm}.`,
          is_flawed_step: true,
          mistake_reason: "Magnification = Image ÷ Actual (I ÷ A), never Actual ÷ Image!",
        },
        {
          step_number: 2,
          explanation: `Magnification = ${imageMm} ÷ ${actualMm} = ×${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `Magnification = ${Number((actualMm / imageMm).toFixed(4))}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(Number((actualMm / imageMm).toFixed(4))),
          misconception_tag: "inverted-magnification-formula",
          feedback: "Remember IAM: Image size ÷ Actual size (magnification of a cell should be > 1)!",
        },
        {
          latex: String(Number((imageMm * actualMm).toFixed(2))),
          misconception_tag: "multiplied-image-and-actual",
          feedback: "Divide image size by actual size, don't multiply them.",
        },
        {
          latex: String(expected / 10),
          misconception_tag: "decimal-place-value-error",
          feedback: "Watch the decimal point when dividing by a small decimal!",
        },
      ]),
      hint_principle: "IAM triangle: Magnification = Image size ÷ Actual size (make sure both are in the same units!).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 31. KS3/GCSE Chemistry (C5 & Y9 Atomic Structure): Protons, Neutrons & Electrons
   */
  "science-atomic-structure": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const elements: Array<{ name: string; symbol: string; z: number; a: number }> = [
      { name: "Lithium", symbol: "Li", z: 3, a: 7 },
      { name: "Carbon", symbol: "C", z: 6, a: 12 },
      { name: "Oxygen", symbol: "O", z: 8, a: 16 },
      { name: "Fluorine", symbol: "F", z: 9, a: 19 },
      { name: "Sodium", symbol: "Na", z: 11, a: 23 },
      { name: "Magnesium", symbol: "Mg", z: 12, a: 24 },
      { name: "Aluminium", symbol: "Al", z: 13, a: 27 },
      { name: "Phosphorus", symbol: "P", z: 15, a: 31 },
      { name: "Chlorine", symbol: "Cl", z: 17, a: 35 },
      { name: "Potassium", symbol: "K", z: 19, a: 39 },
    ];
    const el = pick(rng, elements);
    const neutrons = el.a - el.z;
    const askNeutrons = difficulty >= 2;
    const expected = askNeutrons ? neutrons : el.z;

    return {
      id: `tpl-chem-atom-${seed}`,
      primary_skill_slug: "atomic-diagrams-formulae-and-materials",
      secondary_skill_slugs: ["aqa-atomic-models-ions-and-ar"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-atomic-structure",
      template_params_json: { ...el, askNeutrons, seed },
      prompt_markdown: askNeutrons
        ? `An atom of ${el.name} (${el.symbol}) has atomic number ${el.z} and mass number ${el.a}. How many NEUTRONS are in its nucleus?`
        : `A neutral atom of ${el.name} (${el.symbol}) has atomic number ${el.z} and mass number ${el.a}. How many ELECTRONS does it have?`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: askNeutrons
            ? `Atomic number (${el.z}) = protons; Mass number (${el.a}) = protons + neutrons.`
            : `In a neutral atom, the number of electrons equals the number of protons (the atomic number).`,
          expected_expression: String(el.z),
          flawed_explanation: askNeutrons
            ? `Add atomic number and mass number: ${el.a} + ${el.z}.`
            : `Use the mass number (${el.a}) as the number of electrons.`,
          is_flawed_step: true,
          mistake_reason: askNeutrons
            ? "Neutrons = Mass number MINUS Atomic number (A − Z), never A + Z!"
            : "Electrons equal the atomic number (protons), not the mass number!",
        },
        {
          step_number: 2,
          explanation: askNeutrons
            ? `Neutrons = ${el.a} − ${el.z} = ${neutrons}.`
            : `Number of electrons = ${el.z}.`,
          expected_expression: String(expected),
          flawed_explanation: askNeutrons
            ? `Neutrons = ${el.a + el.z}.`
            : `Electrons = ${el.a}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(askNeutrons ? el.a : el.a),
          misconception_tag: "used-mass-number-directly",
          feedback: `${el.a} is the mass number (protons + neutrons).`,
        },
        {
          latex: String(askNeutrons ? el.z : neutrons),
          misconception_tag: "confused-protons-and-neutrons",
          feedback: askNeutrons
            ? `${el.z} is the number of protons—subtract it from ${el.a} to find neutrons!`
            : `Electrons equal the atomic number (${el.z}), not the neutron count.`,
        },
        {
          latex: String(el.a + el.z),
          misconception_tag: "added-mass-and-atomic-number",
          feedback: "Subtract atomic number from mass number: neutrons = A − Z.",
        },
      ]),
      hint_principle: "Atomic number (Z) = protons = electrons (in a neutral atom). Neutrons = Mass number (A) − Atomic number (Z).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 32. KS3/GCSE Chemistry (C5/C7): Relative Formula Mass (Mr)
   */
  "science-relative-formula-mass": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const tier1 = [
      { formula: "H₂O", arInfo: "H = 1, O = 16", mr: 18, wrongSum: 17, steps: "2 × 1 + 16 = 18" },
      { formula: "CO₂", arInfo: "C = 12, O = 16", mr: 44, wrongSum: 28, steps: "12 + (2 × 16) = 44" },
      { formula: "MgO", arInfo: "Mg = 24, O = 16", mr: 40, wrongSum: 32, steps: "24 + 16 = 40" },
      { formula: "CH₄", arInfo: "C = 12, H = 1", mr: 16, wrongSum: 13, steps: "12 + (4 × 1) = 16" },
    ];
    const tier23 = [
      { formula: "CaCO₃", arInfo: "Ca = 40, C = 12, O = 16", mr: 100, wrongSum: 68, steps: "40 + 12 + (3 × 16) = 100" },
      { formula: "H₂SO₄", arInfo: "H = 1, S = 32, O = 16", mr: 98, wrongSum: 49, steps: "(2 × 1) + 32 + (4 × 16) = 98" },
      { formula: "NaOH", arInfo: "Na = 23, O = 16, H = 1", mr: 40, wrongSum: 39, steps: "23 + 16 + 1 = 40" },
      { formula: "NH₃", arInfo: "N = 14, H = 1", mr: 17, wrongSum: 15, steps: "14 + (3 × 1) = 17" },
    ];
    const item = pick(rng, difficulty === 1 ? tier1 : tier23);

    return {
      id: `tpl-chem-mr-${seed}`,
      primary_skill_slug: "balance-equations-mass-and-bond-energy",
      secondary_skill_slugs: ["atomic-diagrams-formulae-and-materials"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-relative-formula-mass",
      template_params_json: { formula: item.formula, mr: item.mr, seed },
      prompt_markdown: `Calculate the relative formula mass (Mr) of ${item.formula}. (Relative atomic masses: ${item.arInfo}.)`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(item.mr),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Count each type of atom in ${item.formula} using the subscript numbers.`,
          expected_expression: null,
          flawed_explanation: `Add each element's Ar once, ignoring the subscript multipliers.`,
          is_flawed_step: true,
          mistake_reason: "Subscript numbers multiply the element directly before them!",
        },
        {
          step_number: 2,
          explanation: `Sum all atomic masses: ${item.steps}.`,
          expected_expression: String(item.mr),
          flawed_explanation: `Mr = ${item.wrongSum}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(item.mr), [
        {
          latex: String(item.wrongSum),
          misconception_tag: "ignored-formula-subscripts",
          feedback: "Remember to multiply each element's Ar by its subscript number in the formula!",
        },
        {
          latex: String(item.mr * 2),
          misconception_tag: "doubled-entire-formula",
          feedback: "A subscript only multiplies the atom immediately before it, not the whole molecule.",
        },
        {
          latex: String(item.mr - 2),
          misconception_tag: "arithmetic-slip",
          feedback: "Double-check your addition of atomic masses.",
        },
      ]),
      hint_principle: "Relative formula mass (Mr) = sum of the relative atomic masses (Ar) of every atom in the formula.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 33. KS3 Chemistry (C7): Conservation of Mass in Chemical Reactions
   */
  "science-conservation-of-mass": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const m1 = difficulty === 1 ? randInt(rng, 10, 40) : Number((randInt(rng, 12, 85) / 10).toFixed(1));
    const m2 = difficulty === 1 ? randInt(rng, 12, 35) : Number((randInt(rng, 15, 75) / 10).toFixed(1));
    const total = Number((m1 + m2).toFixed(1));
    const findReactant = difficulty >= 2;
    const expected = findReactant ? m2 : total;

    return {
      id: `tpl-chem-mass-${seed}`,
      primary_skill_slug: "balance-equations-mass-and-bond-energy",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-conservation-of-mass",
      template_params_json: { m1, m2, total, findReactant, seed },
      prompt_markdown: findReactant
        ? `In a closed container, ${m1} g of magnesium reacts completely with oxygen to form ${total} g of magnesium oxide. Calculate the mass of oxygen that reacted (include unit g).`
        : `In a sealed flask, ${m1} g of reactant A reacts completely with ${m2} g of reactant B. Calculate the total mass of products formed (include unit g).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "g",
        require_unit: true,
        tolerance: 0.05,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: "By the law of conservation of mass, total mass of reactants = total mass of products.",
          expected_expression: null,
          flawed_explanation: findReactant
            ? `Add the two masses: ${total} + ${m1}.`
            : `Subtract the smaller mass from the larger.`,
          is_flawed_step: true,
          mistake_reason: "Total mass of reactants ALWAYS equals total mass of products in a closed system.",
        },
        {
          step_number: 2,
          explanation: findReactant
            ? `Mass of oxygen = ${total} g − ${m1} g = ${m2} g.`
            : `Total product mass = ${m1} g + ${m2} g = ${total} g.`,
          expected_expression: String(expected),
          flawed_explanation: findReactant
            ? `${Number((total + m1).toFixed(1))} g.`
            : `${Number(Math.abs(m1 - m2).toFixed(1))} g.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(findReactant ? Number((total + m1).toFixed(1)) : Number(Math.abs(m1 - m2).toFixed(1)) || 5),
          misconception_tag: "wrong-operation-conservation-of-mass",
          feedback: "Write Reactant 1 + Reactant 2 = Product, then solve for the missing mass.",
        },
        {
          latex: String(m1),
          misconception_tag: "assumed-equal-masses",
          feedback: "The oxygen adds mass to the magnesium to make the magnesium oxide total.",
        },
        {
          latex: String(Number((expected + 2).toFixed(1))),
          misconception_tag: "arithmetic-slip",
          feedback: "Check your addition/subtraction carefully.",
        },
      ]),
      hint_principle: "Law of Conservation of Mass: atoms are neither created nor destroyed, so total mass of reactants = total mass of products.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 34. KS3 Physics (P5 Forces 2): Moments (M = F × d) & Pressure (P = F ÷ A)
   */
  "science-moments-pressure": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty <= 2) {
      const force = randInt(rng, 4, 25) * 2;
      const dist = difficulty === 1 ? randInt(rng, 2, 6) : pick(rng, [0.5, 1.5, 2.5, 3.5]);
      const moment = Number((force * dist).toFixed(1));

      return {
        id: `tpl-phys-mom-${seed}`,
        primary_skill_slug: "levers-pressure-and-electromagnets",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: true,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "science-moments-pressure",
        template_params_json: { force, dist, moment, seed },
        prompt_markdown: `A force of ${force} N acts perpendicularly at a distance of ${dist} m from a pivot. Calculate the moment of the force (include unit Nm).`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(moment),
          unit: "Nm",
          require_unit: true,
          tolerance: 0.05,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: "Use Moment = Force × perpendicular distance from pivot.",
            expected_expression: null,
            flawed_explanation: `Divide force by distance: ${force} ÷ ${dist}.`,
            is_flawed_step: true,
            mistake_reason: "Moment is Force MULTIPLIED by distance (Nm), whereas Pressure is Force DIVIDED by area!",
          },
          {
            step_number: 2,
            explanation: `Moment = ${force} N × ${dist} m = ${moment} Nm.`,
            expected_expression: String(moment),
            flawed_explanation: `Moment = ${Number((force / dist).toFixed(1))} Nm.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(moment), [
          {
            latex: String(Number((force / dist).toFixed(1))),
            misconception_tag: "divided-instead-of-multiplied-moment",
            feedback: "Moment = Force × distance (measured in Nm)!",
          },
          {
            latex: String(Number((force + dist).toFixed(1))),
            misconception_tag: "added-force-and-distance",
            feedback: "Multiply force by perpendicular distance from the pivot.",
          },
          {
            latex: String(Number((moment * 2).toFixed(1))),
            misconception_tag: "arithmetic-slip",
            feedback: "Double-check your multiplication.",
          },
        ]),
        hint_principle: "Moment (Nm) = Force (N) × perpendicular distance from the pivot (m).",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3: Pressure = Force ÷ Area (Pa)
    const pressure = randInt(rng, 20, 90) * 5;
    const area = pick(rng, [0.5, 2, 4, 5]);
    const force = Number((pressure * area).toFixed(1));

    return {
      id: `tpl-phys-pres-${seed}`,
      primary_skill_slug: "levers-pressure-and-electromagnets",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-moments-pressure",
      template_params_json: { force, area, pressure, seed },
      prompt_markdown: `A crate exerts a force of ${force} N over a base area of ${area} m². Calculate the pressure on the floor (include unit Pa).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(pressure),
        unit: "Pa",
        require_unit: true,
        tolerance: 0.1,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: "Use Pressure = Force ÷ Area (1 Pa = 1 N/m²).",
          expected_expression: null,
          flawed_explanation: `Multiply force by area: ${force} × ${area}.`,
          is_flawed_step: true,
          mistake_reason: "Smaller area creates HIGHER pressure—divide Force by Area!",
        },
        {
          step_number: 2,
          explanation: `Pressure = ${force} ÷ ${area} = ${pressure} Pa.`,
          expected_expression: String(pressure),
          flawed_explanation: `Pressure = ${Number((force * area).toFixed(1))} Pa.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(pressure), [
        {
          latex: String(Number((force * area).toFixed(1))),
          misconception_tag: "multiplied-force-by-area",
          feedback: "Pressure = Force ÷ Area (not Force × Area)!",
        },
        {
          latex: String(Number((area / force).toFixed(4))),
          misconception_tag: "inverted-pressure-formula",
          feedback: "Put Force on top and Area on the bottom: P = F ÷ A.",
        },
        {
          latex: String(Number((force + area).toFixed(1))),
          misconception_tag: "added-force-and-area",
          feedback: "Divide force by area to calculate pressure.",
        },
      ]),
      hint_principle: "Pressure (Pa or N/m²) = Force (N) ÷ Area (m²).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 35. KS3 Biology (B8 Genetics): Punnett Square Inheritance Probability
   */
  "science-punnett-probability": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const scenarios = [
      {
        cross: "Bb × Bb (both parents heterozygous)",
        ask: "having the recessive phenotype (bb)",
        pct: 25,
        explanation: "The 4 equally likely outcomes are BB, Bb, Bb, bb — 1 out of 4 (25%) is bb.",
      },
      {
        cross: "Bb × Bb (both parents heterozygous)",
        ask: "showing the dominant phenotype (BB or Bb)",
        pct: 75,
        explanation: "The 4 outcomes are BB, Bb, Bb, bb — 3 out of 4 (75%) have at least one dominant B allele.",
      },
      {
        cross: "Bb × bb (one heterozygous, one homozygous recessive)",
        ask: "inheriting the recessive phenotype (bb)",
        pct: 50,
        explanation: "The 4 outcomes are Bb, Bb, bb, bb — 2 out of 4 (50%) are bb.",
      },
    ];
    const chosen =
      difficulty === 1 ? scenarios[2] : pick(rng, scenarios);

    return {
      id: `tpl-bio-punnett-${seed}`,
      primary_skill_slug: "punnett-squares-variation-and-gm",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-punnett-probability",
      template_params_json: { cross: chosen.cross, pct: chosen.pct, seed },
      prompt_markdown: `In a genetic cross ${chosen.cross} (where B is dominant and b is recessive), what is the percentage probability of an offspring ${chosen.ask}? (Include %)`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(chosen.pct),
        unit: "%",
        require_unit: false,
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Draw a 2×2 Punnett square with the parental alleles from ${chosen.cross}.`,
          expected_expression: null,
          flawed_explanation: "Assume all alleles split 50/50 regardless of parent genotypes.",
          is_flawed_step: true,
          mistake_reason: "Always fill out all 4 boxes of the Punnett square and count matching boxes out of 4!",
        },
        {
          step_number: 2,
          explanation: chosen.explanation,
          expected_expression: String(chosen.pct),
          flawed_explanation: `Probability = ${chosen.pct === 50 ? 25 : 50}%.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(chosen.pct), [
        {
          latex: String(100 - chosen.pct),
          misconception_tag: "confused-dominant-and-recessive-phenotype",
          feedback: "Check whether the question asks for dominant (at least one B) or recessive (bb only)!",
        },
        {
          latex: String(chosen.pct === 50 ? 25 : 50),
          misconception_tag: "assumed-50-percent-genetics",
          feedback: "Count the exact boxes out of 4 in the 2×2 Punnett square (each box is 25%).",
        },
        {
          latex: "100",
          misconception_tag: "forgot-recessive-allele-combination",
          feedback: "Check all 4 combinations of alleles from both parents.",
        },
      ]),
      hint_principle: "Each of the 4 boxes in a 2×2 Punnett square represents 25% (1/4). A recessive trait only appears with two recessive alleles (bb).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 36. KS3 Chemistry (C3 Acids & Bases): pH Scale & Hydrogen Ion Concentration
   */
  "science-ph-scale": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 1) {
      const startPh = randInt(rng, 1, 5);
      const stepsToNeutral = 7 - startPh;

      return {
        id: `tpl-chem-ph-${seed}`,
        primary_skill_slug: "ph-indicators-neutralisation-salt-making",
        secondary_skill_slugs: [],
        question_type: "free_response",
        difficulty,
        calculator_allowed: false,
        command_word: "Calculate",
        mark_value: 1,
        template_id: "science-ph-scale",
        template_params_json: { startPh, stepsToNeutral, seed },
        prompt_markdown: `An acid has a pH of ${startPh}. By how many pH units must its pH increase to become completely neutral?`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(stepsToNeutral),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: "A neutral solution (such as pure water) has pH 7.",
            expected_expression: "7",
            flawed_explanation: "A neutral solution has pH 0.",
            is_flawed_step: true,
            mistake_reason: "pH 0–1 is a very strong acid; neutral sits in the middle of the 0–14 scale at pH 7!",
          },
          {
            step_number: 2,
            explanation: `Increase needed = 7 − ${startPh} = ${stepsToNeutral} pH units.`,
            expected_expression: String(stepsToNeutral),
            flawed_explanation: `Change = ${startPh}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(stepsToNeutral), [
          {
            latex: String(14 - startPh),
            misconception_tag: "confused-neutral-7-with-alkali-14",
            feedback: "pH 14 is a strong alkali—neutral is pH 7!",
          },
          {
            latex: String(7),
            misconception_tag: "gave-neutral-ph-instead-of-change",
            feedback: "Neutral is pH 7, so subtract the starting pH to find the increase!",
          },
          {
            latex: String(startPh),
            misconception_tag: "assumed-neutral-is-zero",
            feedback: "Neutral is pH 7 on the 0–14 pH scale, not pH 0.",
          },
        ]),
        hint_principle: "Acids have pH < 7, neutral solutions have pH = 7, and alkalis have pH > 7.",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 2–3: Logarithmic pH factor (each pH unit = factor of 10 in H+ concentration!)
    const diff = difficulty === 2 ? 2 : 3;
    const lowPh = randInt(rng, 1, 3);
    const highPh = lowPh + diff;
    const expected = 10 ** diff;

    return {
      id: `tpl-chem-ph-log-${seed}`,
      primary_skill_slug: "ph-indicators-neutralisation-salt-making",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-ph-scale",
      template_params_json: { lowPh, highPh, diff, expected, seed },
      prompt_markdown: `Acid X has pH ${lowPh} and Acid Y has pH ${highPh}. How many times greater is the H⁺ ion concentration in Acid X than in Acid Y?`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Find the difference in pH: ${highPh} − ${lowPh} = ${diff} pH units.`,
          expected_expression: String(diff),
          flawed_explanation: `Multiply the pH difference by 10: ${diff} × 10 = ${diff * 10}.`,
          is_flawed_step: true,
          mistake_reason: "Each pH unit multiplies H⁺ concentration by 10 (so a change of n units is 10ⁿ, not 10 × n)!",
        },
        {
          step_number: 2,
          explanation: `Each unit is a factor of 10: 10^${diff} = ${expected} times greater.`,
          expected_expression: String(expected),
          flawed_explanation: `Factor = ${diff * 10}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(diff * 10),
          misconception_tag: "linear-instead-of-logarithmic-ph",
          feedback: "The pH scale is logarithmic! Each step of 1 multiplies by 10, so use 10^(difference).",
        },
        {
          latex: String(diff),
          misconception_tag: "forgot-factor-of-10-per-ph-unit",
          feedback: `${diff} is the difference in pH units—each unit means 10× more H⁺ ions!`,
        },
        {
          latex: String(10 ** (diff + 1)),
          misconception_tag: "off-by-one-power-of-10",
          feedback: `Difference is ${highPh} − ${lowPh} = ${diff}, so evaluate 10^${diff}.`,
        },
      ]),
      hint_principle: "A decrease of 1 pH unit increases H⁺ ion concentration by a factor of 10 (so a change of n units = 10ⁿ).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 37. KS3 Biology (B3 Movement & Breathing): Breathing Rate & Experimental Mean
   */
  "science-breathing-rate": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 1) {
      const breathsIn15s = randInt(rng, 3, 7);
      const expected = breathsIn15s * 4;

      return {
        id: `tpl-bio-breath-${seed}`,
        primary_skill_slug: "gas-exchange-breathing-rate-and-smoking",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "science-breathing-rate",
        template_params_json: { breathsIn15s, expected, seed },
        prompt_markdown: `A student counts ${breathsIn15s} breaths in 15 seconds while resting. Calculate their breathing rate in breaths per minute.`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: "There are 60 seconds in 1 minute, and 60 ÷ 15 = 4 intervals.",
            expected_expression: "4",
            flawed_explanation: `Multiply ${breathsIn15s} by 15 seconds.`,
            is_flawed_step: true,
            mistake_reason: "To convert 15 seconds to 60 seconds (1 minute), multiply by 4 (since 60 ÷ 15 = 4)!",
          },
          {
            step_number: 2,
            explanation: `Breathing rate = ${breathsIn15s} × 4 = ${expected} breaths per minute.`,
            expected_expression: String(expected),
            flawed_explanation: `Rate = ${breathsIn15s * 15}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(breathsIn15s * 15),
            misconception_tag: "multiplied-by-seconds-instead-of-scaling-to-60",
            feedback: "There are four 15-second periods in 60 seconds—multiply by 4!",
          },
          {
            latex: String(breathsIn15s * 2),
            misconception_tag: "doubled-instead-of-quadrupled",
            feedback: "Multiplying by 2 only gives breaths in 30 seconds—multiply by 4 for 1 minute!",
          },
          {
            latex: String(breathsIn15s * 60),
            misconception_tag: "treated-15s-count-as-per-second",
            feedback: `${breathsIn15s} was counted over 15 seconds, not 1 second.`,
          },
        ]),
        hint_principle: "Rate per minute = (count in t seconds) × (60 ÷ t).",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 2–3: Experimental mean with an anomalous reading to exclude!
    const trueMean = randInt(rng, 14, 22);
    const t1 = trueMean - 1;
    const t2 = trueMean;
    const t3 = trueMean + 1;
    const anomaly = trueMean + 18;

    return {
      id: `tpl-bio-anom-${seed}`,
      primary_skill_slug: "gas-exchange-breathing-rate-and-smoking",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-breathing-rate",
      template_params_json: { t1, t2, t3, anomaly, trueMean, seed },
      prompt_markdown: `Four repeat measurements of resting breathing rate (breaths/min) are recorded: ${t1}, ${t2}, ${anomaly}, and ${t3}. Discard the anomalous result and calculate the mean of the valid readings.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(trueMean),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Identify and exclude the anomaly (${anomaly}), leaving 3 valid repeats: ${t1}, ${t2}, ${t3}.`,
          expected_expression: String(t1 + t2 + t3),
          flawed_explanation: `Include all 4 readings (${t1}, ${t2}, ${anomaly}, ${t3}) and divide by 4.`,
          is_flawed_step: true,
          mistake_reason: "An anomalous reading does not fit the pattern and MUST be excluded before calculating the mean (divide by 3, not 4)!",
        },
        {
          step_number: 2,
          explanation: `Mean of the 3 valid readings = (${t1} + ${t2} + ${t3}) ÷ 3 = ${trueMean}.`,
          expected_expression: String(trueMean),
          flawed_explanation: `Mean = ${Number(((t1 + t2 + t3 + anomaly) / 4).toFixed(1))}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(trueMean), [
        {
          latex: String(Number(((t1 + t2 + t3 + anomaly) / 4).toFixed(1))),
          misconception_tag: "included-anomaly-in-mean",
          feedback: `Exclude the outlier (${anomaly}) before finding the mean!`,
        },
        {
          latex: String(Number(((t1 + t2 + t3) / 4).toFixed(1))),
          misconception_tag: "divided-by-4-after-removing-anomaly",
          feedback: "Once you discard the anomaly, only 3 valid readings remain—divide by 3!",
        },
        {
          latex: String(t1 + t2 + t3),
          misconception_tag: "forgot-to-divide-for-mean",
          feedback: "Divide the sum of the 3 valid readings by 3!",
        },
      ]),
      hint_principle: "Working Scientifically: discard any obvious anomalous repeat, then divide the sum of the remaining valid readings by how many remain.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 38. KS3 Computing (Year 8): Binary & Hexadecimal to Denary Conversion
   */
  "cs-binary-denary": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty <= 2) {
      const value =
        difficulty === 1 ? randInt(rng, 5, 31) : randInt(rng, 35, 220);
      const bits = difficulty === 1 ? 5 : 8;
      const binary = value.toString(2).padStart(bits, "0");
      const onesCount = binary.split("").filter((b) => b === "1").length;
      const reversedVal = parseInt(binary.split("").reverse().join(""), 2);

      return {
        id: `tpl-cs-bin-${seed}`,
        primary_skill_slug: "binary-hex-addition-and-media-encoding",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Convert",
        mark_value: 2,
        template_id: "cs-binary-denary",
        template_params_json: { binary, value, bits, seed },
        prompt_markdown: `Convert the ${bits}-bit binary number ${binary} into denary (base 10).`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(value),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Write place-value column headings from right to left (1, 2, 4, 8, 16${
              bits === 8 ? ", 32, 64, 128" : ""
            }) under ${binary}.`,
            expected_expression: null,
            flawed_explanation: `Count how many 1s are in ${binary} (${onesCount}) or read the columns left-to-right starting at 1.`,
            is_flawed_step: true,
            mistake_reason: "Binary column values double from RIGHT to LEFT starting with 1 on the far right!",
          },
          {
            step_number: 2,
            explanation: `Add the place values where there is a 1: total = ${value}.`,
            expected_expression: String(value),
            flawed_explanation: `Result = ${reversedVal === value ? value + 2 : reversedVal}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(value), [
          {
            latex: String(reversedVal === value ? value + 4 : reversedVal),
            misconception_tag: "reversed-binary-place-values",
            feedback: "Place values start with 1 on the RIGHT and double moving left (128, 64, 32, 16, 8, 4, 2, 1)!",
          },
          {
            latex: String(value - 1),
            misconception_tag: "off-by-one-binary-addition",
            feedback: "Check the rightmost 1s column carefully!",
          },
          {
            latex: String(onesCount),
            misconception_tag: "counted-ones-instead-of-place-values",
            feedback: "Add the place values (1, 2, 4, 8, ...) of each 1 bit—don't just count the 1s.",
          },
        ]),
        hint_principle: "Binary place values double from right to left: ..., 16, 8, 4, 2, 1. Add the headings under every 1.",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3: Hexadecimal to Denary
    const hi = randInt(rng, 1, 9);
    const lo = randInt(rng, 10, 15);
    const hexChars = "0123456789ABCDEF";
    const hex = `${hexChars[hi]}${hexChars[lo]}`;
    const expected = hi * 16 + lo;
    const base10Trap = hi * 10 + lo;

    return {
      id: `tpl-cs-hex-${seed}`,
      primary_skill_slug: "binary-hex-addition-and-media-encoding",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Convert",
      mark_value: 2,
      template_id: "cs-binary-denary",
      template_params_json: { hex, hi, lo, expected, seed },
      prompt_markdown: `Convert the hexadecimal number ${hex} (base 16) into denary (base 10).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Multiply the left hex digit (${hi}) by 16: ${hi} × 16 = ${hi * 16}.`,
          expected_expression: String(hi * 16),
          flawed_explanation: `Multiply the left digit by 10: ${hi} × 10 = ${hi * 10}.`,
          is_flawed_step: true,
          mistake_reason: "Hexadecimal is base 16, so the second column is 16s—not 10s!",
        },
        {
          step_number: 2,
          explanation: `Convert ${hexChars[lo]} to ${lo} and add: ${hi * 16} + ${lo} = ${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `Result = ${base10Trap}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(base10Trap),
          misconception_tag: "used-base-10-for-hex-column",
          feedback: "Hex is base 16, so multiply the first digit by 16 (not 10)!",
        },
        {
          latex: String(hi * 16 + (lo - 1)),
          misconception_tag: "miscounted-hex-letter-value",
          feedback: "Remember: A=10, B=11, C=12, D=13, E=14, F=15.",
        },
        {
          latex: String(hi + lo),
          misconception_tag: "added-hex-digits-directly",
          feedback: `Multiply ${hi} by 16 first before adding ${lo}!`,
        },
      ]),
      hint_principle: "Hexadecimal uses base 16: A=10, B=11, C=12, D=13, E=14, F=15. Value = (first digit × 16) + second digit.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 39. KS3 Computing (Year 7 & Year 9): Bitmap File Size & Data Storage Units
   */
  "cs-bitmap-storage": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty === 1) {
      const bytes = randInt(rng, 3, 16);
      const bits = bytes * 8;

      return {
        id: `tpl-cs-bits-${seed}`,
        primary_skill_slug: "explain-hardware-fde-and-storage",
        secondary_skill_slugs: [],
        question_type: "free_response",
        difficulty,
        calculator_allowed: false,
        command_word: "Calculate",
        mark_value: 1,
        template_id: "cs-bitmap-storage",
        template_params_json: { bytes, bits, seed },
        prompt_markdown: `How many bits are there in ${bytes} bytes?`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(bits),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: "1 byte = 8 bits.",
            expected_expression: "8",
            flawed_explanation: "1 byte = 4 bits (a nibble).",
            is_flawed_step: true,
            mistake_reason: "4 bits is a nibble; 1 byte is 8 bits!",
          },
          {
            step_number: 2,
            explanation: `${bytes} × 8 = ${bits} bits.`,
            expected_expression: String(bits),
            flawed_explanation: `${bytes * 4} bits.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(bits), [
          {
            latex: String(bytes * 4),
            misconception_tag: "confused-nibble-and-byte",
            feedback: "A nibble is 4 bits—a byte is 8 bits!",
          },
          {
            latex: String(bytes * 10),
            misconception_tag: "used-10-bits-per-byte",
            feedback: "There are 8 bits in a byte, not 10.",
          },
          {
            latex: String(bytes + 8),
            misconception_tag: "added-instead-of-multiplied",
            feedback: "Multiply the number of bytes by 8.",
          },
        ]),
        hint_principle: "Data units: 4 bits = 1 nibble, 8 bits = 1 byte, 1000 bytes = 1 kilobyte (KB).",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 2–3: Bitmap image file size in BYTES
    const width = pick(rng, [8, 10, 16, 20]);
    const height = pick(rng, [8, 10, 12, 16]);
    const depth = difficulty === 2 ? pick(rng, [4, 8]) : pick(rng, [8, 16, 24]);
    const totalBits = width * height * depth;
    const totalBytes = totalBits / 8;

    return {
      id: `tpl-cs-img-${seed}`,
      primary_skill_slug: "justify-hardware-specs-os-and-licensing",
      secondary_skill_slugs: ["binary-hex-addition-and-media-encoding"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "cs-bitmap-storage",
      template_params_json: { width, height, depth, totalBits, totalBytes, seed },
      prompt_markdown: `A bitmap icon is ${width} pixels wide by ${height} pixels high, with a colour depth of ${depth} bits per pixel. Calculate its file size in BYTES (excluding metadata).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(totalBytes),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Find total bits = width × height × colour depth = ${width} × ${height} × ${depth} = ${totalBits} bits.`,
          expected_expression: String(totalBits),
          flawed_explanation: `Stop at ${totalBits} and report it as bytes.`,
          is_flawed_step: true,
          mistake_reason: "Width × height × colour depth gives BITS—divide by 8 to convert to BYTES!",
        },
        {
          step_number: 2,
          explanation: `Divide by 8 bits per byte: ${totalBits} ÷ 8 = ${totalBytes} bytes.`,
          expected_expression: String(totalBytes),
          flawed_explanation: `File size = ${totalBits} bytes.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(totalBytes), [
        {
          latex: String(totalBits),
          misconception_tag: "forgot-to-divide-bits-by-8",
          feedback: `${totalBits} is in BITS—divide by 8 to get BYTES!`,
        },
        {
          latex: String(width * height),
          misconception_tag: "forgot-colour-depth",
          feedback: "Multiply the pixel count by the colour depth (bits per pixel), then divide by 8.",
        },
        {
          latex: String(Math.round(totalBits / 4)),
          misconception_tag: "divided-by-4-instead-of-8",
          feedback: "There are 8 bits in 1 byte, so divide total bits by 8!",
        },
      ]),
      hint_principle: "Bitmap file size (bytes) = (width × height × colour depth in bits) ÷ 8.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 40. KS3 Computing (Year 8): Python Selection (if / elif / else) Trace
   */
  "cs-python-selection-trace": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const x = randInt(rng, 4, 18);
    const threshold = randInt(rng, 6, 15);
    const addAmt = randInt(rng, 3, 7);
    const mult = randInt(rng, 2, 3);

    const branch1 = x > threshold;
    const expected = branch1 ? x * mult : x + addAmt;
    const otherBranch = branch1 ? x + addAmt : x * mult;

    const code = `x = ${x}; if x > ${threshold}: y = x * ${mult}; else: y = x + ${addAmt}; print(y)`;

    return {
      id: `tpl-cs-pyif-${seed}`,
      primary_skill_slug: "python-selection-and-flowcharts",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Trace",
      mark_value: 2,
      template_id: "cs-python-selection-trace",
      template_params_json: { x, threshold, addAmt, mult, expected, seed },
      prompt_markdown: `Trace this Python code and write the exact number printed: ${code}`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Evaluate the condition (${x} > ${threshold}): this is ${
            branch1 ? "True" : "False"
          }, so Python runs the ${branch1 ? "if" : "else"} branch.`,
          expected_expression: null,
          flawed_explanation: `Run BOTH branches or pick the ${
            branch1 ? "else" : "if"
          } branch.`,
          is_flawed_step: true,
          mistake_reason: `In an if/else block, ONLY ONE branch executes—check whether ${x} > ${threshold} is strictly True!`,
        },
        {
          step_number: 2,
          explanation: branch1
            ? `y = ${x} * ${mult} = ${expected}.`
            : `y = ${x} + ${addAmt} = ${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `y = ${otherBranch}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(otherBranch),
          misconception_tag: "took-wrong-if-else-branch",
          feedback: `Carefully check whether ${x} > ${threshold} is True or False (note: > is strictly greater than)!`,
        },
        {
          latex: String(x * mult + addAmt),
          misconception_tag: "executed-both-branches",
          feedback: "An else branch ONLY runs when the if condition is False—never both!",
        },
        {
          latex: String(x),
          misconception_tag: "printed-unchanged-variable",
          feedback: "The code prints y after the if/else block updates it.",
        },
      ]),
      hint_principle: "Selection (if/else): evaluate the Boolean condition first, then run ONLY the matching branch.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 41. KS3 Computing (Year 7 & 8): Python Iteration (for / range loop trace)
   */
  "cs-python-loop-trace": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const start = difficulty === 1 ? 0 : randInt(rng, 1, 5);
    const count = difficulty === 1 ? randInt(rng, 3, 5) : randInt(rng, 4, 6);
    const step = difficulty <= 2 ? randInt(rng, 2, 4) : randInt(rng, 3, 5);

    const expected = start + count * step;
    const offByOneHigh = start + (count + 1) * step;
    const offByOneLow = start + (count - 1) * step;

    return {
      id: `tpl-cs-pyloop-${seed}`,
      primary_skill_slug: "python-for-while-validation-and-tracing",
      secondary_skill_slugs: ["python-turtle-sequences-and-loops"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Trace",
      mark_value: 2,
      template_id: "cs-python-loop-trace",
      template_params_json: { start, count, step, expected, seed },
      prompt_markdown: `Trace this Python loop and find the printed value of total: total = ${start}; for i in range(${count}): total = total + ${step}; print(total)`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `range(${count}) repeats the loop body exactly ${count} times (for i = 0, 1, ..., ${count - 1}).`,
          expected_expression: String(count),
          flawed_explanation: `range(${count}) runs ${count + 1} times (including ${count}).`,
          is_flawed_step: true,
          mistake_reason: `Python's range(${count}) stops BEFORE ${count}, so it runs exactly ${count} times!`,
        },
        {
          step_number: 2,
          explanation: `Start at ${start} and add ${step} a total of ${count} times: ${start} + (${count} × ${step}) = ${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `total = ${offByOneHigh}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(offByOneHigh),
          misconception_tag: "off-by-one-python-range",
          feedback: `range(${count}) runs ${count} times (0 to ${count - 1}), not ${count + 1} times!`,
        },
        {
          latex: String(offByOneLow),
          misconception_tag: "off-by-one-loop-count",
          feedback: `Count every iteration of range(${count}): there are ${count} passes.`,
        },
        {
          latex: String(count * step),
          misconception_tag: "forgot-initial-accumulator-value",
          feedback: `Don't forget total started at ${start} before the loop!`,
        },
      ]),
      hint_principle: "In Python, for i in range(n) iterates exactly n times (i = 0, 1, ..., n − 1). Use a trace table!",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 42. KS3 Computing (Year 8 & 9): Spreadsheets & Python Zero-Based List Indexing
   */
  "cs-spreadsheet-and-lists": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty <= 2) {
      const a1 = randInt(rng, 4, 12);
      const a2 = randInt(rng, 5, 14);
      const a3 = randInt(rng, 3, 11);
      const sum = a1 + a2 + a3;
      const mult = randInt(rng, 2, 4);
      const expected = difficulty === 1 ? sum : sum * mult;
      const formula =
        difficulty === 1 ? "=SUM(A1:A3)" : `=SUM(A1:A3) * ${mult}`;

      return {
        id: `tpl-cs-sheet-${seed}`,
        primary_skill_slug: "spreadsheet-modelling-and-conditional-functions",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Evaluate",
        mark_value: 2,
        template_id: "cs-spreadsheet-and-lists",
        template_params_json: { a1, a2, a3, mult, expected, seed },
        prompt_markdown: `In a spreadsheet, A1 = ${a1}, A2 = ${a2}, and A3 = ${a3}. What value is displayed by the formula ${formula}?`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `A1:A3 is a contiguous range including A1, A2, and A3: ${a1} + ${a2} + ${a3} = ${sum}.`,
            expected_expression: String(sum),
            flawed_explanation: `Add only the endpoints A1 and A3: ${a1} + ${a3} = ${a1 + a3}.`,
            is_flawed_step: true,
            mistake_reason: "A colon (A1:A3) means ALL cells from A1 THROUGH A3, including A2!",
          },
          {
            step_number: 2,
            explanation:
              difficulty === 1
                ? `SUM(A1:A3) = ${sum}.`
                : `Multiply by ${mult}: ${sum} × ${mult} = ${expected}.`,
            expected_expression: String(expected),
            flawed_explanation: `Result = ${
              difficulty === 1 ? a1 + a3 : (a1 + a3) * mult
            }.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(difficulty === 1 ? a1 + a3 : (a1 + a3) * mult),
            misconception_tag: "ignored-middle-cells-in-range",
            feedback: "The range A1:A3 includes EVERY cell between A1 and A3 (A1, A2, and A3)!",
          },
          {
            latex: String(difficulty === 1 ? a1 * a2 * a3 : a1 + a2 + a3 * mult),
            misconception_tag: "spreadsheet-bidmas-or-function-error",
            feedback: "Evaluate =SUM(A1:A3) first, then apply any operation outside it.",
          },
          {
            latex: String(expected + 2),
            misconception_tag: "arithmetic-slip",
            feedback: "Check your addition carefully.",
          },
        ]),
        hint_principle: "In spreadsheets, A1:A3 includes every cell from A1 to A3 inclusive; SUM adds them all.",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3 (Year 9): Zero-based Python list indexing!
    const nums = [
      randInt(rng, 10, 19),
      randInt(rng, 20, 29),
      randInt(rng, 30, 39),
      randInt(rng, 40, 49),
    ];
    const idx = pick(rng, [1, 2, 3]);
    const expected = nums[idx];
    const oneBasedTrap = nums[idx - 1];

    return {
      id: `tpl-cs-list-${seed}`,
      primary_skill_slug: "python-functions-lists-and-2d-linear-search",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "State",
      mark_value: 1,
      template_id: "cs-spreadsheet-and-lists",
      template_params_json: { nums, idx, expected, seed },
      prompt_markdown: `Given the Python list scores = [${nums.join(", ")}], what number is returned by scores[${idx}]?`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Python lists are ZERO-indexed: index 0 is ${nums[0]}, index 1 is ${nums[1]}, index 2 is ${nums[2]}, index 3 is ${nums[3]}.`,
          expected_expression: null,
          flawed_explanation: `Start counting at 1: item ${idx} is ${oneBasedTrap}.`,
          is_flawed_step: true,
          mistake_reason: "Python list indices ALWAYS start at 0, not 1!",
        },
        {
          step_number: 2,
          explanation: `Therefore scores[${idx}] = ${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `scores[${idx}] = ${oneBasedTrap}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(oneBasedTrap),
          misconception_tag: "used-one-based-list-indexing",
          feedback: "Python lists start at index 0! Count 0, 1, 2, 3 from the left.",
        },
        {
          latex: String(nums[0]),
          misconception_tag: "picked-first-element",
          feedback: `${nums[0]} is at scores[0], not scores[${idx}].`,
        },
        {
          latex: String(nums.length),
          misconception_tag: "returned-list-length-instead-of-element",
          feedback: `${nums.length} is len(scores), not the element at index ${idx}.`,
        },
      ]),
      hint_principle: "Python list indexing is 0-based: the first item is index 0, the second is index 1, etc.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 43. KS3 Computing (Year 7 & 8): Networks, Packet Switching & Cloud Bandwidth
   */
  "cs-networks-packets": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty <= 2) {
      const payloadKb = pick(rng, [2, 4, 5, 8]);
      const packets = randInt(rng, 5, 18);
      const fileKb = payloadKb * packets;

      return {
        id: `tpl-cs-pkt-${seed}`,
        primary_skill_slug: "network-diagrams-hardware-and-packet-routing",
        secondary_skill_slugs: ["cloud-organisation-and-presentations"],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: true,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "cs-networks-packets",
        template_params_json: { fileKb, payloadKb, packets, seed },
        prompt_markdown: `A ${fileKb} KB file is split into data packets, each carrying a ${payloadKb} KB payload. How many packets are needed to send the file across the network?`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(packets),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Divide total file size by the payload size per packet: ${fileKb} KB ÷ ${payloadKb} KB.`,
            expected_expression: null,
            flawed_explanation: `Multiply file size by packet size: ${fileKb} × ${payloadKb}.`,
            is_flawed_step: true,
            mistake_reason: "Splitting a file into packets divides the total size by each packet's payload!",
          },
          {
            step_number: 2,
            explanation: `${fileKb} ÷ ${payloadKb} = ${packets} packets.`,
            expected_expression: String(packets),
            flawed_explanation: `${fileKb * payloadKb} packets.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(packets), [
          {
            latex: String(fileKb * payloadKb),
            misconception_tag: "multiplied-instead-of-divided-packets",
            feedback: "Divide the total file size by the payload per packet.",
          },
          {
            latex: String(fileKb - payloadKb),
            misconception_tag: "subtracted-packet-size",
            feedback: "Packet count is a division (file size ÷ packet payload), not subtraction.",
          },
          {
            latex: String(packets + 2),
            misconception_tag: "arithmetic-slip",
            feedback: `Check ${fileKb} ÷ ${payloadKb} carefully.`,
          },
        ]),
        hint_principle: "Number of packets = Total file size ÷ payload size per packet (rounded up if there is a remainder).",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3: Cloud transfer time (MB to Megabits ÷ Mbps!)
    const mbps = pick(rng, [8, 16, 20, 40]);
    const seconds = randInt(rng, 4, 15);
    const fileMb = (mbps * seconds) / 8;

    return {
      id: `tpl-cs-bw-${seed}`,
      primary_skill_slug: "network-diagrams-hardware-and-packet-routing",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 3,
      template_id: "cs-networks-packets",
      template_params_json: { fileMb, mbps, seconds, seed },
      prompt_markdown: `A ${fileMb} MB (megabyte) video is uploaded to cloud storage over a ${mbps} Mbps (megabits per second) connection. How many seconds does the upload take? (1 byte = 8 bits)`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(seconds),
        unit: "s",
        require_unit: false,
        tolerance: 0.05,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Convert ${fileMb} MB (megabytes) to megabits by multiplying by 8: ${fileMb} × 8 = ${fileMb * 8} Mb.`,
          expected_expression: String(fileMb * 8),
          flawed_explanation: `Divide ${fileMb} MB directly by ${mbps} Mbps without converting bytes to bits.`,
          is_flawed_step: true,
          mistake_reason: "File size is in megaBYTES (MB), while network speed is in megaBITS per second (Mbps)—multiply MB by 8 first!",
        },
        {
          step_number: 2,
          explanation: `Time = ${fileMb * 8} Mb ÷ ${mbps} Mbps = ${seconds} seconds.`,
          expected_expression: String(seconds),
          flawed_explanation: `Time = ${Number((fileMb / mbps).toFixed(2))} s.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(seconds), [
        {
          latex: String(Number((fileMb / mbps).toFixed(2))),
          misconception_tag: "forgot-bytes-to-bits-bandwidth",
          feedback: "Multiply megabytes (MB) by 8 to convert to megabits (Mb) before dividing by Mbps!",
        },
        {
          latex: String(fileMb * 8),
          misconception_tag: "stopped-at-megabits",
          feedback: `${fileMb * 8} is the size in megabits—now divide by ${mbps} Mbps!`,
        },
        {
          latex: String(seconds * 2),
          misconception_tag: "arithmetic-slip",
          feedback: "Re-check (MB × 8) ÷ Mbps.",
        },
      ]),
      hint_principle: "Transfer time (s) = (File size in MB × 8) ÷ Bandwidth in Mbps.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 44. KS3 Computing (Year 7 Web Dev & Y9 IT): CSS Box Model Total Width
   */
  "cs-web-css-box-model": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const content = randInt(rng, 10, 30) * 10;
    const padding = randInt(rng, 1, 4) * 5;
    const border = difficulty === 1 ? 0 : randInt(rng, 1, 5);
    const margin = difficulty === 3 ? randInt(rng, 2, 5) * 5 : 0;
    const expected = content + 2 * padding + 2 * border + 2 * margin;
    const singleSideTrap = content + padding + border + margin;

    const props = [
      `width: ${content}px`,
      `padding: ${padding}px`,
      ...(border > 0 ? [`border: ${border}px solid`] : []),
      ...(margin > 0 ? [`margin: ${margin}px`] : []),
    ].join("; ");

    return {
      id: `tpl-cs-css-${seed}`,
      primary_skill_slug: "build-multipage-html-css-flexbox-site",
      secondary_skill_slugs: ["produce-cohesive-promotional-suite"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "cs-web-css-box-model",
      template_params_json: { content, padding, border, margin, expected, seed },
      prompt_markdown: `In the standard CSS content-box model, a card has: ${props}. What is its total horizontal space in pixels (px)?`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Remember padding${border > 0 ? ", border" : ""}${
            margin > 0 ? ", and margin" : ""
          } apply on BOTH the left and right sides!`,
          expected_expression: String(2 * (padding + border + margin)),
          flawed_explanation: `Add each value once: ${content} + ${padding}${
            border > 0 ? ` + ${border}` : ""
          }${margin > 0 ? ` + ${margin}` : ""} = ${singleSideTrap}px.`,
          is_flawed_step: true,
          mistake_reason: "Horizontal box-model width adds left AND right padding/border/margin (× 2)!",
        },
        {
          step_number: 2,
          explanation: `Total width = ${content} + 2 × (${padding + border + margin}) = ${expected}px.`,
          expected_expression: String(expected),
          flawed_explanation: `Total = ${singleSideTrap}px.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(singleSideTrap),
          misconception_tag: "added-css-box-sides-only-once",
          feedback: "Padding, border, and margin appear on BOTH left and right sides—multiply them by 2!",
        },
        {
          latex: String(content),
          misconception_tag: "ignored-padding-and-border",
          feedback: "In content-box sizing, padding and borders add to the content width.",
        },
        {
          latex: String(expected + padding),
          misconception_tag: "arithmetic-slip",
          feedback: "Double-check content + 2×padding + 2×border + 2×margin.",
        },
      ]),
      hint_principle: "CSS Box Model total horizontal space = content width + left/right padding + left/right border + left/right margin.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 45. KS3 Computing (Year 8): Cybersecurity — Brute-Force PIN Space & Caesar Shift
   */
  "cs-cybersecurity-password-space": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty <= 2) {
      const digits = difficulty === 1 ? pick(rng, [2, 3]) : pick(rng, [4, 5]);
      const expected = 10 ** digits;
      const linearTrap = 10 * digits;

      return {
        id: `tpl-cs-pin-${seed}`,
        primary_skill_slug: "analyse-cybersecurity-threats-and-defences",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "cs-cybersecurity-password-space",
        template_params_json: { digits, expected, seed },
        prompt_markdown: `A numeric padlock PIN has ${digits} digits, where each digit can be any number from 0 to 9. How many possible PIN combinations must a brute-force attack try in the worst case?`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `There are 10 choices (0–9) for each of the ${digits} positions, so multiply 10 by itself ${digits} times (10^${digits}).`,
            expected_expression: null,
            flawed_explanation: `Multiply 10 × ${digits} = ${linearTrap}.`,
            is_flawed_step: true,
            mistake_reason: "Password search space grows EXPONENTIALLY (10ⁿ), not linearly (10 × n)!",
          },
          {
            step_number: 2,
            explanation: `10^${digits} = ${expected} possible PIN combinations.`,
            expected_expression: String(expected),
            flawed_explanation: `${linearTrap} combinations.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(linearTrap),
            misconception_tag: "linear-instead-of-exponential-password-space",
            feedback: "Each extra character MULTIPLIES the combinations by 10 (10ⁿ), not 10 × n!",
          },
          {
            latex: String(9 ** digits),
            misconception_tag: "forgot-digit-zero-in-pin",
            feedback: "Digits 0 through 9 give 10 choices per position, not 9!",
          },
          {
            latex: String(10 ** (digits - 1)),
            misconception_tag: "off-by-one-power-of-10",
            feedback: `Check the exponent: ${digits} positions means 10^${digits}.`,
          },
        ]),
        hint_principle: "Brute-force search space = (alphabet size)^(password length). That's why longer passwords are exponentially stronger!",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3: Password cracking time at attempts/sec
    const combos = pick(rng, [10000, 50000, 100000]);
    const rate = pick(rng, [500, 1000, 2000]);
    const expected = combos / rate;

    return {
      id: `tpl-cs-crack-${seed}`,
      primary_skill_slug: "analyse-cybersecurity-threats-and-defences",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "cs-cybersecurity-password-space",
      template_params_json: { combos, rate, expected, seed },
      prompt_markdown: `An automated brute-force script tests ${rate} passwords per second. How many seconds will it take to test all ${combos} possible passwords?`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "s",
        require_unit: false,
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Time = total passwords ÷ rate per second = ${combos} ÷ ${rate}.`,
          expected_expression: null,
          flawed_explanation: `Multiply ${combos} × ${rate}.`,
          is_flawed_step: true,
          mistake_reason: "Divide total attempts by attempts per second to find time in seconds!",
        },
        {
          step_number: 2,
          explanation: `${combos} ÷ ${rate} = ${expected} seconds.`,
          expected_expression: String(expected),
          flawed_explanation: `${combos * rate} seconds.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(expected * 10),
          misconception_tag: "place-value-zero-cancellation-error",
          feedback: "Cancel the trailing zeros carefully when dividing!",
        },
        {
          latex: String(Number((rate / combos).toFixed(4))),
          misconception_tag: "inverted-rate-division",
          feedback: "Divide total passwords by passwords per second.",
        },
        {
          latex: String(combos - rate),
          misconception_tag: "subtracted-rate-from-total",
          feedback: "Divide total combinations by the rate per second.",
        },
      ]),
      hint_principle: "Cracking time (seconds) = total combinations ÷ guesses per second.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 46. KS3 Computing (Year 9 AI): Evaluating ML Classifier Accuracy (%)
   */
  "cs-ai-accuracy-metrics": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const total = difficulty === 1 ? pick(rng, [20, 40, 50]) : pick(rng, [80, 200, 400]);
    const pct = pick(rng, [70, 75, 80, 85, 90, 95]);
    const correct = Math.round((total * pct) / 100);
    const actualPct = Number(((correct / total) * 100).toFixed(1));
    const errors = total - correct;

    return {
      id: `tpl-cs-ai-${seed}`,
      primary_skill_slug: "evaluate-ai-systems-misinformation-and-ethics",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "cs-ai-accuracy-metrics",
      template_params_json: { total, correct, errors, pct: actualPct, seed },
      prompt_markdown: `An AI spam filter is evaluated on ${total} test emails. It classifies ${correct} emails correctly and gets ${errors} wrong. Calculate its percentage accuracy (include %).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(actualPct),
        unit: "%",
        require_unit: false,
        tolerance: 0.05,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Accuracy (%) = (correct predictions ÷ total test examples) × 100.`,
          expected_expression: null,
          flawed_explanation: `Divide errors (${errors}) by total (${total}) × 100.`,
          is_flawed_step: true,
          mistake_reason: "Errors ÷ total gives the ERROR rate—accuracy uses CORRECT predictions ÷ total!",
        },
        {
          step_number: 2,
          explanation: `(${correct} ÷ ${total}) × 100 = ${actualPct}%.`,
          expected_expression: String(actualPct),
          flawed_explanation: `${Number((100 - actualPct).toFixed(1))}%.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(actualPct), [
        {
          latex: String(Number((100 - actualPct).toFixed(1))),
          misconception_tag: "calculated-error-rate-instead-of-accuracy",
          feedback: `${Number((100 - actualPct).toFixed(1))}% is the error rate—accuracy is (correct ÷ total) × 100!`,
        },
        {
          latex: String(correct),
          misconception_tag: "reported-raw-count-instead-of-percentage",
          feedback: `Divide ${correct} by ${total} and multiply by 100 to convert to a percentage.`,
        },
        {
          latex: String(errors),
          misconception_tag: "reported-error-count",
          feedback: "Convert correct predictions out of total into a percentage.",
        },
        {
          latex: String(Math.max(5, Math.round(actualPct - 10))),
          misconception_tag: "arithmetic-slip",
          feedback: `Check (${correct} ÷ ${total}) × 100 carefully.`,
        },
      ]),
      hint_principle: "ML Accuracy (%) = (number of correct predictions ÷ total test examples) × 100.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 47. KS3 Computing (Year 9 Capstone): Tracing Decomposed Python Functions (RPG Damage)
   */
  "cs-python-function-return": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const atk = randInt(rng, 8, 22);
    const def = randInt(rng, 2, 7);
    const mult = difficulty === 1 ? 1 : difficulty === 2 ? 2 : 3;
    const bonus = difficulty === 3 ? randInt(rng, 3, 8) : 0;
    const expected = Math.max(1, atk * mult - def + bonus);
    const noMultTrap = atk - def + bonus;

    const code =
      difficulty === 1
        ? `def calc_damage(atk, shield): return atk - shield; print(calc_damage(${atk}, ${def}))`
        : difficulty === 2
          ? `def calc_damage(atk, shield): return (atk * ${mult}) - shield; print(calc_damage(${atk}, ${def}))`
          : `def calc_damage(atk, shield): dmg = (atk * ${mult}) - shield; return dmg + ${bonus}; print(calc_damage(${atk}, ${def}))`;

    return {
      id: `tpl-cs-fn-${seed}`,
      primary_skill_slug: "design-code-and-debug-python-rpg",
      secondary_skill_slugs: ["python-functions-lists-and-2d-linear-search"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Trace",
      mark_value: 2,
      template_id: "cs-python-function-return",
      template_params_json: { atk, def, mult, bonus, expected, seed },
      prompt_markdown: `Trace this Python RPG function call and write the exact number printed: ${code}`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Bind parameters in order: atk = ${atk}, shield = ${def}.`,
          expected_expression: null,
          flawed_explanation: `Swap the parameter values (atk = ${def}, shield = ${atk}).`,
          is_flawed_step: true,
          mistake_reason: "Positional arguments bind in exact left-to-right order (first argument → first parameter)!",
        },
        {
          step_number: 2,
          explanation: `Evaluate return expression: (${atk} × ${mult}) − ${def}${
            bonus > 0 ? ` + ${bonus}` : ""
          } = ${expected}.`,
          expected_expression: String(expected),
          flawed_explanation: `Returns ${def * mult - atk + bonus}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(atk * mult + def + bonus),
          misconception_tag: "added-shield-instead-of-subtracting",
          feedback: "Check the operator: the function subtracts shield!",
        },
        {
          latex: String(noMultTrap === expected ? expected + 2 : noMultTrap),
          misconception_tag: "missed-multiplier-or-bonus-step",
          feedback: "Trace every arithmetic operation inside the function carefully.",
        },
        {
          latex: String(def * mult - atk + bonus),
          misconception_tag: "swapped-function-arguments",
          feedback: `First argument (${atk}) goes into atk; second (${def}) goes into shield.`,
        },
      ]),
      hint_principle: "Match positional arguments to parameters left-to-right, then evaluate each line up to `return`.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 48. KS3 Biology (B2/B4): Quadrat Population Estimation & 10% Trophic Energy Transfer
   */
  "science-quadrats-ecosystems": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty <= 2) {
      const meanPerM2 = difficulty === 1 ? randInt(rng, 3, 9) : pick(rng, [2.5, 3.5, 4.5, 6.5]);
      const width = randInt(rng, 4, 10) * 2;
      const length = randInt(rng, 5, 12);
      const area = width * length;
      const expected = Math.round(meanPerM2 * area);

      return {
        id: `tpl-bio-quad-${seed}`,
        primary_skill_slug: "ecosystems-quadrats-and-predator-prey",
        secondary_skill_slugs: ["reproductive-systems-and-data-tables"],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: true,
        command_word: "Estimate",
        mark_value: 2,
        template_id: "science-quadrats-ecosystems",
        template_params_json: { meanPerM2, width, length, area, expected, seed },
        prompt_markdown: `A school field measures ${width} m by ${length} m. Random 1 m² quadrat sampling finds a mean of ${meanPerM2} daisies per m². Estimate the total daisy population in the field.`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Calculate total field area = ${width} m × ${length} m = ${area} m².`,
            expected_expression: String(area),
            flawed_explanation: `Find the perimeter instead of area: 2 × (${width} + ${length}) = ${2 * (width + length)}.`,
            is_flawed_step: true,
            mistake_reason: "Quadrats measure area (m²), so multiply by the field's AREA (length × width), not perimeter!",
          },
          {
            step_number: 2,
            explanation: `Estimated population = mean per m² × total area = ${meanPerM2} × ${area} = ${expected} daisies.`,
            expected_expression: String(expected),
            flawed_explanation: `${Math.round(meanPerM2 * 2 * (width + length))} daisies.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(Math.round(meanPerM2 * 2 * (width + length))),
            misconception_tag: "used-perimeter-instead-of-area-quadrat",
            feedback: "Multiply the mean per m² by the AREA (length × width), not the perimeter!",
          },
          {
            latex: String(area),
            misconception_tag: "stopped-at-field-area",
            feedback: `${area} m² is the area—now multiply by ${meanPerM2} daisies per m²!`,
          },
          {
            latex: String(Math.round(area / meanPerM2)),
            misconception_tag: "divided-area-by-mean",
            feedback: "Multiply mean density per m² by total area to estimate total population.",
          },
        ]),
        hint_principle: "Population estimate = (mean number per m²) × (total habitat area in m²).",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3: Pyramid of Biomass / 10% energy transfer across trophic levels
    const producerKj = pick(rng, [2000, 4000, 5000, 8000, 12000]);
    const expected = producerKj * 0.01; // 2 steps: producer -> primary -> secondary (10% × 10% = 1%)

    return {
      id: `tpl-bio-troph-${seed}`,
      primary_skill_slug: "ecosystems-quadrats-and-predator-prey",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-quadrats-ecosystems",
      template_params_json: { producerKj, expected, seed },
      prompt_markdown: `Grass (producers) stores ${producerKj} kJ of biomass energy. Only 10% of energy is transferred at each trophic level. How much energy (in kJ) reaches the secondary consumers (grass → rabbit → fox)?`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "kJ",
        require_unit: false,
        tolerance: 0.1,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Primary consumers (rabbits) receive 10% of ${producerKj} kJ = ${producerKj * 0.1} kJ.`,
          expected_expression: String(producerKj * 0.1),
          flawed_explanation: `Apply 10% only once to reach foxes: ${producerKj * 0.1} kJ.`,
          is_flawed_step: true,
          mistake_reason: "Grass → rabbit → fox has TWO transfers (10% of 10% = 1%)!",
        },
        {
          step_number: 2,
          explanation: `Secondary consumers (foxes) receive 10% of ${producerKj * 0.1} kJ = ${expected} kJ.`,
          expected_expression: String(expected),
          flawed_explanation: `${producerKj * 0.1} kJ.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(producerKj * 0.1),
          misconception_tag: "only-applied-one-trophic-transfer",
          feedback: `${producerKj * 0.1} kJ is for the primary consumer (rabbit)—take 10% again for the fox!`,
        },
        {
          latex: String(producerKj * 0.2),
          misconception_tag: "added-percentages-instead-of-compounding",
          feedback: "Each trophic transfer multiplies by 0.1 (10%), so two steps is 0.1 × 0.1 = 0.01 (1%).",
        },
        {
          latex: String(producerKj * 0.8),
          misconception_tag: "subtracted-20-percent",
          feedback: "Only 10% is KEPT at each step (90% is lost via respiration, heat, and waste).",
        },
      ]),
      hint_principle: "Roughly 10% of biomass energy transfers to the next trophic level: multiply by 0.1 for each arrow in the food chain.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 49. KS3/GCSE Biology (B5 Digestion & Y9 Organisation): Food Energy & Enzyme Reaction Rate
   */
  "science-food-energy-enzymes": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty <= 2) {
      const per100g = pick(rng, [800, 1200, 1500, 1600, 2000]);
      const servingG = difficulty === 1 ? pick(rng, [25, 50, 200]) : pick(rng, [30, 40, 60, 75]);
      const expected = Math.round((per100g * servingG) / 100);

      return {
        id: `tpl-bio-food-${seed}`,
        primary_skill_slug: "nutrition-enzymes-and-food-labels",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: true,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "science-food-energy-enzymes",
        template_params_json: { per100g, servingG, expected, seed },
        prompt_markdown: `A cereal box states an energy content of ${per100g} kJ per 100 g. Calculate the energy (in kJ) in a ${servingG} g serving.`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(expected),
          unit: "kJ",
          require_unit: false,
          tolerance: 0.1,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Find energy per 1 g: ${per100g} ÷ 100 = ${per100g / 100} kJ/g.`,
            expected_expression: String(per100g / 100),
            flawed_explanation: `Divide ${per100g} by ${servingG}.`,
            is_flawed_step: true,
            mistake_reason: "Divide by 100 first to find energy per gram, then multiply by the serving size!",
          },
          {
            step_number: 2,
            explanation: `Multiply by ${servingG} g: ${per100g / 100} × ${servingG} = ${expected} kJ.`,
            expected_expression: String(expected),
            flawed_explanation: `${Math.round(per100g / servingG)} kJ.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(expected), [
          {
            latex: String(Math.round(per100g / servingG)),
            misconception_tag: "divided-by-serving-size",
            feedback: "Find energy per 1 g (÷ 100) then multiply by the serving mass!",
          },
          {
            latex: String(per100g / 100),
            misconception_tag: "stopped-at-unit-gram",
            feedback: `${per100g / 100} kJ is for 1 g—now multiply by ${servingG} g!`,
          },
          {
            latex: String(per100g * servingG),
            misconception_tag: "forgot-to-divide-by-100",
            feedback: `${per100g} kJ is per 100 g, not per 1 g—divide by 100!`,
          },
        ]),
        hint_principle: "Serving energy = (energy per 100 g ÷ 100) × serving mass in grams.",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3 (GCSE Organisation): Rate of enzyme reaction (1000 / time or product / time)
    const vol = pick(rng, [18, 24, 30, 36, 48, 60]);
    const secs = pick(rng, [12, 15, 20, 30]);
    const expected = Number((vol / secs).toFixed(2));

    return {
      id: `tpl-bio-enz-${seed}`,
      primary_skill_slug: "aqa-organisation-enzymes-circulation-plants",
      secondary_skill_slugs: ["nutrition-enzymes-and-food-labels"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-food-energy-enzymes",
      template_params_json: { vol, secs, expected, seed },
      prompt_markdown: `Catalase enzyme breaks down hydrogen peroxide, producing ${vol} cm³ of oxygen gas in ${secs} seconds. Calculate the mean rate of reaction in cm³/s.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0.02,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Rate of reaction = volume of product formed ÷ time taken = ${vol} ÷ ${secs}.`,
          expected_expression: null,
          flawed_explanation: `Divide time by volume: ${secs} ÷ ${vol}.`,
          is_flawed_step: true,
          mistake_reason: "Look at the unit cm³/s — cm³ divided by seconds (volume ÷ time)!",
        },
        {
          step_number: 2,
          explanation: `${vol} ÷ ${secs} = ${expected} cm³/s.`,
          expected_expression: String(expected),
          flawed_explanation: `${Number((secs / vol).toFixed(2))} cm³/s.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(Number((secs / vol).toFixed(2))),
          misconception_tag: "inverted-rate-formula",
          feedback: "Rate in cm³/s is volume divided by time (not time ÷ volume)!",
        },
        {
          latex: String(vol * secs),
          misconception_tag: "multiplied-volume-by-time",
          feedback: "Divide volume produced by time taken.",
        },
        {
          latex: String(vol - secs),
          misconception_tag: "subtracted-time-from-volume",
          feedback: "Mean rate is a ratio: product formed ÷ time.",
        },
      ]),
      hint_principle: "Rate of reaction = quantity of product formed ÷ time taken.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 50. KS3 Biology (B6/B7): Photosynthesis Bubble Rate & Potometer Transpiration Rate
   */
  "science-photosynthesis-transpiration": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const rate = randInt(rng, 4, 16);
    const mins = difficulty === 1 ? pick(rng, [2, 3, 5]) : pick(rng, [4, 5, 6, 8]);
    const total = rate * mins;

    const isTranspiration = difficulty >= 2;
    return {
      id: `tpl-bio-photo-${seed}`,
      primary_skill_slug: isTranspiration
        ? "leaf-structure-pollination-and-means"
        : "respiration-photosynthesis-graphs",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-photosynthesis-transpiration",
      template_params_json: { total, mins, rate, isTranspiration, seed },
      prompt_markdown: isTranspiration
        ? `In a potometer experiment, an air bubble moves ${total} mm along the capillary tube in ${mins} minutes. Calculate the rate of transpiration in mm/min.`
        : `Pondweed releases ${total} oxygen bubbles in ${mins} minutes under bright light. Calculate the rate of photosynthesis in bubbles per minute.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(rate),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Rate per minute = total measured ÷ time in minutes = ${total} ÷ ${mins}.`,
          expected_expression: null,
          flawed_explanation: `Multiply ${total} × ${mins}.`,
          is_flawed_step: true,
          mistake_reason: "To find the rate PER minute, divide the total by the number of minutes!",
        },
        {
          step_number: 2,
          explanation: `${total} ÷ ${mins} = ${rate} ${isTranspiration ? "mm/min" : "bubbles/min"}.`,
          expected_expression: String(rate),
          flawed_explanation: `${total * mins}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(rate), [
        {
          latex: String(total * mins),
          misconception_tag: "multiplied-instead-of-divided-rate",
          feedback: "Divide the total count/distance by the time in minutes!",
        },
        {
          latex: String(total - mins),
          misconception_tag: "subtracted-time-from-total",
          feedback: "Rate is division (total ÷ time), not subtraction.",
        },
        {
          latex: String(rate + 2),
          misconception_tag: "arithmetic-slip",
          feedback: `Check ${total} ÷ ${mins} carefully.`,
        },
      ]),
      hint_principle: "Rate = quantity measured ÷ time taken (check the units required per minute).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 51. KS3 Chemistry (C1/C2): Chromatography Rf Value & Solubility
   */
  "science-solubility-rf": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty <= 2) {
      const solvent = pick(rng, [5, 8, 10, 12]);
      const rf = pick(rng, [0.25, 0.4, 0.5, 0.6, 0.75, 0.8]);
      const spot = Number((solvent * rf).toFixed(2));

      return {
        id: `tpl-chem-rf-${seed}`,
        primary_skill_slug: "choose-separation-techniques-and-solubility",
        secondary_skill_slugs: ["particle-model-variables-and-graphs"],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: true,
        command_word: "Calculate",
        mark_value: 2,
        template_id: "science-solubility-rf",
        template_params_json: { spot, solvent, rf, seed },
        prompt_markdown: `In paper chromatography, a dye spot travels ${spot} cm and the solvent front travels ${solvent} cm from the pencil baseline. Calculate the Rf value of the dye.`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(rf),
          tolerance: 0.01,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Use Rf = distance moved by spot ÷ distance moved by solvent = ${spot} ÷ ${solvent}.`,
            expected_expression: null,
            flawed_explanation: `Divide solvent distance by spot distance: ${solvent} ÷ ${spot}.`,
            is_flawed_step: true,
            mistake_reason: "An Rf value is ALWAYS less than 1 because the spot can never overtake the solvent front!",
          },
          {
            step_number: 2,
            explanation: `Rf = ${spot} ÷ ${solvent} = ${rf} (no units).`,
            expected_expression: String(rf),
            flawed_explanation: `Rf = ${Number((solvent / spot).toFixed(2))}.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(rf), [
          {
            latex: String(Number((solvent / spot).toFixed(2))),
            misconception_tag: "inverted-rf-value-greater-than-1",
            feedback: "Rf is ALWAYS between 0 and 1! Divide spot distance by solvent distance.",
          },
          {
            latex: String(Number((solvent - spot).toFixed(2))),
            misconception_tag: "subtracted-distances-for-rf",
            feedback: "Rf is a ratio (spot distance ÷ solvent distance), not a difference.",
          },
          {
            latex: String(Math.round(rf * 100)),
            misconception_tag: "gave-rf-as-percentage",
            feedback: "Write Rf as a decimal between 0 and 1 (don't multiply by 100).",
          },
        ]),
        hint_principle: "Rf = (distance moved by substance) ÷ (distance moved by solvent). Always ≤ 1 with no units!",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3: Solubility scaling (g per 100 g water)
    const per100 = randInt(rng, 24, 68);
    const waterMass = pick(rng, [25, 50, 200, 250]);
    const expected = Number(((per100 * waterMass) / 100).toFixed(2));

    return {
      id: `tpl-chem-sol-${seed}`,
      primary_skill_slug: "choose-separation-techniques-and-solubility",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-solubility-rf",
      template_params_json: { per100, waterMass, expected, seed },
      prompt_markdown: `The solubility of a salt at 20°C is ${per100} g per 100 g of water. What maximum mass of this salt (in g) can dissolve in ${waterMass} g of water at 20°C?`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "g",
        require_unit: false,
        tolerance: 0.05,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Scale from 100 g of water to ${waterMass} g: factor = ${waterMass} ÷ 100 = ${waterMass / 100}.`,
          expected_expression: String(waterMass / 100),
          flawed_explanation: `Keep ${per100} g unchanged regardless of water volume.`,
          is_flawed_step: true,
          mistake_reason: "More water dissolves proportionally more solute; less water dissolves less!",
        },
        {
          step_number: 2,
          explanation: `Maximum mass = ${per100} × ${waterMass / 100} = ${expected} g.`,
          expected_expression: String(expected),
          flawed_explanation: `${per100} g.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(per100),
          misconception_tag: "ignored-water-mass-scaling",
          feedback: `Solubility is given per 100 g of water—scale it for ${waterMass} g of water!`,
        },
        {
          latex: String(Number(((per100 * 100) / waterMass).toFixed(1))),
          misconception_tag: "inverted-solubility-scaling",
          feedback: `Multiply ${per100} by (${waterMass} ÷ 100).`,
        },
        {
          latex: String(per100 + waterMass),
          misconception_tag: "added-solute-and-solvent",
          feedback: "Scale proportionally rather than adding the masses.",
        },
      ]),
      hint_principle: "Max solute mass = (solubility per 100 g water) × (mass of water ÷ 100).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 52. KS3/GCSE Chemistry (C6 & Y9 Periodic Table): Electron Shells -> Group & Period
   */
  "science-periodic-shells": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const atoms = [
      { name: "Lithium", z: 3, config: "2,1", group: 1, period: 2 },
      { name: "Carbon", z: 6, config: "2,4", group: 4, period: 2 },
      { name: "Oxygen", z: 8, config: "2,6", group: 6, period: 2 },
      { name: "Fluorine", z: 9, config: "2,7", group: 7, period: 2 },
      { name: "Sodium", z: 11, config: "2,8,1", group: 1, period: 3 },
      { name: "Magnesium", z: 12, config: "2,8,2", group: 2, period: 3 },
      { name: "Aluminium", z: 13, config: "2,8,3", group: 3, period: 3 },
      { name: "Sulfur", z: 16, config: "2,8,6", group: 6, period: 3 },
      { name: "Chlorine", z: 17, config: "2,8,7", group: 7, period: 3 },
      { name: "Potassium", z: 19, config: "2,8,8,1", group: 1, period: 4 },
      { name: "Calcium", z: 20, config: "2,8,8,2", group: 2, period: 4 },
    ];
    const atom = pick(rng, atoms);
    const askPeriod = difficulty === 3;
    const expected = askPeriod ? atom.period : atom.group;

    return {
      id: `tpl-chem-pt-${seed}`,
      primary_skill_slug: "predict-periodic-table-trends",
      secondary_skill_slugs: ["aqa-periodic-trends-and-halogen-displacement"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Deduce",
      mark_value: 2,
      template_id: "science-periodic-shells",
      template_params_json: { ...atom, askPeriod, seed },
      prompt_markdown:
        difficulty === 1
          ? `An atom of ${atom.name} has the electronic structure ${atom.config}. Which GROUP of the Periodic Table is it in?`
          : askPeriod
            ? `${atom.name} has atomic number ${atom.z} (shells fill 2, 8, 8, 2). Which PERIOD (row) of the Periodic Table is it in?`
            : `${atom.name} has atomic number ${atom.z} (shells fill 2, 8, 8, 2). Which GROUP of the Periodic Table is it in?`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Fill shells (2, 8, 8, 2) for ${atom.z} electrons: electronic structure is ${atom.config}.`,
          expected_expression: null,
          flawed_explanation: askPeriod
            ? `Read the outer-shell electron count (${atom.group}) as the period.`
            : `Count the number of shells (${atom.period}) as the group.`,
          is_flawed_step: true,
          mistake_reason: "GROUP = electrons in the outer shell; PERIOD = number of occupied electron shells!",
        },
        {
          step_number: 2,
          explanation: askPeriod
            ? `There are ${atom.period} occupied shells, so ${atom.name} is in Period ${atom.period}.`
            : `There ${atom.group === 1 ? "is 1 electron" : `are ${atom.group} electrons`} in the outer shell, so ${atom.name} is in Group ${atom.group}.`,
          expected_expression: String(expected),
          flawed_explanation: `${askPeriod ? atom.group : atom.period}.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(askPeriod ? atom.group : atom.period),
          misconception_tag: "swapped-group-and-period",
          feedback: "Group = outer shell electrons; Period = number of occupied shells!",
        },
        {
          latex: String(atom.z),
          misconception_tag: "used-atomic-number-as-group",
          feedback: `${atom.z} is total electrons—work out the shell structure (${atom.config}) first.`,
        },
        {
          latex: String(expected + 1),
          misconception_tag: "miscounted-shells-or-outer-electrons",
          feedback: `Double-check the shell structure ${atom.config}.`,
        },
      ]),
      hint_principle: "Group number = number of electrons in the outer shell. Period number = number of occupied electron shells.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 53. KS3 Chemistry (C4/C8): Exothermic/Endothermic ΔT & Earth's Atmosphere Volume
   */
  "science-metal-reactivity-atmosphere": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    if (difficulty <= 2) {
      const tStart = randInt(rng, 18, 23);
      const delta = randInt(rng, 6, 19);
      const isExo = rng() > 0.35;
      const tEnd = isExo ? tStart + delta : tStart - delta;

      return {
        id: `tpl-chem-dt-${seed}`,
        primary_skill_slug: "metal-reactions-displacement-and-catalysts",
        secondary_skill_slugs: [],
        question_type: "worked_problem",
        difficulty,
        calculator_allowed: false,
        command_word: "Calculate",
        mark_value: 1,
        template_id: "science-metal-reactivity-atmosphere",
        template_params_json: { tStart, tEnd, delta, isExo, seed },
        prompt_markdown: `In a metal-acid experiment, the solution starts at ${tStart}°C and reaches ${tEnd}°C (${
          isExo ? "exothermic" : "endothermic"
        }). Calculate the magnitude of the temperature change (in °C).`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(delta),
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: `Temperature change = |final temperature − starting temperature| = |${tEnd} − ${tStart}|.`,
            expected_expression: null,
            flawed_explanation: `Add the two thermometer readings: ${tStart} + ${tEnd}.`,
            is_flawed_step: true,
            mistake_reason: "Temperature change is the DIFFERENCE between final and initial temperatures, not their sum!",
          },
          {
            step_number: 2,
            explanation: `ΔT = ${delta}°C.`,
            expected_expression: String(delta),
            flawed_explanation: `${tStart + tEnd}°C.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(delta), [
          {
            latex: String(tStart + tEnd),
            misconception_tag: "added-temperatures-for-change",
            feedback: "Subtract initial from final temperature to find the temperature change!",
          },
          {
            latex: String(tEnd),
            misconception_tag: "reported-final-temperature-as-change",
            feedback: `${tEnd}°C is the final temperature—subtract the starting temperature (${tStart}°C)!`,
          },
          {
            latex: String(delta + 2),
            misconception_tag: "arithmetic-slip",
            feedback: `Check the difference between ${tStart} and ${tEnd}.`,
          },
        ]),
        hint_principle: "Exothermic reactions transfer energy to the surroundings (temperature rises); endothermic reactions absorb energy (temperature drops).",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 3 (C8 Earth's Atmosphere): Oxygen (~21%) / Nitrogen (~78%) volume in air
    const airVol = pick(rng, [100, 200, 400, 500, 1000]);
    const askOxygen = rng() > 0.4;
    const pct = askOxygen ? 21 : 78;
    const expected = (airVol * pct) / 100;

    return {
      id: `tpl-chem-air-${seed}`,
      primary_skill_slug: "earth-rocks-extraction-and-climate",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-metal-reactivity-atmosphere",
      template_params_json: { airVol, askOxygen, pct, expected, seed },
      prompt_markdown: `Dry air in Earth's modern atmosphere is approximately 78% nitrogen and 21% oxygen. Calculate the volume (in cm³) of ${
        askOxygen ? "oxygen" : "nitrogen"
      } in a ${airVol} cm³ sample of dry air.`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "cm^3",
        require_unit: false,
        tolerance: 0.1,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `${askOxygen ? "Oxygen" : "Nitrogen"} makes up ${pct}% of dry air (${pct / 100} as a decimal).`,
          expected_expression: String(pct / 100),
          flawed_explanation: `Use ${askOxygen ? "78%" : "21%"} for ${askOxygen ? "oxygen" : "nitrogen"}.`,
          is_flawed_step: true,
          mistake_reason: "Earth's atmosphere is ~78% nitrogen and ~21% oxygen (don't swap them)!",
        },
        {
          step_number: 2,
          explanation: `${pct / 100} × ${airVol} = ${expected} cm³.`,
          expected_expression: String(expected),
          flawed_explanation: `${(airVol * (askOxygen ? 78 : 21)) / 100} cm³.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String((airVol * (askOxygen ? 78 : 21)) / 100),
          misconception_tag: "swapped-nitrogen-and-oxygen-percentages",
          feedback: "Remember: ~78% nitrogen and ~21% oxygen!",
        },
        {
          latex: String(pct),
          misconception_tag: "gave-percentage-instead-of-volume",
          feedback: `${pct}% is the percentage—calculate ${pct}% of ${airVol} cm³!`,
        },
        {
          latex: String(airVol - expected),
          misconception_tag: "calculated-remaining-gases",
          feedback: `Multiply ${airVol} by ${pct / 100}.`,
        },
      ]),
      hint_principle: "Modern dry air: ~78% nitrogen, ~21% oxygen, ~0.9% argon, ~0.04% CO₂.",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 54. KS3/GCSE Physics (P2 Thermal): Specific Heat Capacity (ΔE = m × c × Δθ)
   */
  "science-thermal-shc": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const mass = difficulty === 1 ? pick(rng, [1, 2]) : pick(rng, [0.5, 2, 3, 4]);
    const c = difficulty === 1 ? 4200 : pick(rng, [900, 380, 4200]);
    const dT = randInt(rng, 5, 25);
    const expected = Math.round(mass * c * dT);

    return {
      id: `tpl-phys-shc-${seed}`,
      primary_skill_slug: "explain-thermal-transfer-and-cooling-graphs",
      secondary_skill_slugs: ["aqa-density-shc-latent-heat-and-gas-pressure"],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: true,
      command_word: "Calculate",
      mark_value: 3,
      template_id: "science-thermal-shc",
      template_params_json: { mass, c, dT, expected, seed },
      prompt_markdown: `A ${mass} kg block (specific heat capacity c = ${c} J/kg°C) is heated so its temperature rises by ${dT}°C. Calculate the thermal energy transferred using ΔE = m × c × Δθ (include unit J).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "J",
        require_unit: true,
        tolerance: 1,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `Substitute m = ${mass} kg, c = ${c} J/kg°C, and Δθ = ${dT}°C into ΔE = m × c × Δθ.`,
          expected_expression: null,
          flawed_explanation: `Multiply only c × Δθ (${c * dT}) and forget the mass ${mass} kg.`,
          is_flawed_step: true,
          mistake_reason: "Include all three factors: mass (kg) × specific heat capacity × temperature change!",
        },
        {
          step_number: 2,
          explanation: `ΔE = ${mass} × ${c} × ${dT} = ${expected} J.`,
          expected_expression: String(expected),
          flawed_explanation: `ΔE = ${c * dT} J.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(Math.round(c * dT === expected ? c * (dT + 1) : c * dT)),
          misconception_tag: "omitted-mass-in-shc",
          feedback: "Remember to multiply by mass (m), specific heat capacity (c), AND temperature rise (Δθ)!",
        },
        {
          latex: String(Math.round(mass * c)),
          misconception_tag: "omitted-temperature-change-in-shc",
          feedback: `Don't forget to multiply by the temperature rise (${dT}°C)!`,
        },
        {
          latex: String(Math.round((mass * c) / dT)),
          misconception_tag: "divided-by-temperature-change",
          feedback: "Energy transferred is ΔE = m × c × Δθ (multiply all three).",
        },
      ]),
      hint_principle: "Thermal energy change ΔE (J) = mass (kg) × specific heat capacity c (J/kg°C) × temperature change Δθ (°C).",
      source: "template",
      status: "verified_auto",
    };
  },

  /**
   * 55. KS3 Physics (P8 Light): Law of Reflection & Normal Line Angle Trap
   */
  "science-light-reflection": (difficulty, seed = Date.now()) => {
    const rng = mulberry32(seed);
    const angleFromMirror = randInt(rng, 18, 72);
    const safeMirrorAngle = angleFromMirror === 45 ? 32 : angleFromMirror;
    const angleOfIncidence = 90 - safeMirrorAngle;

    if (difficulty === 1) {
      return {
        id: `tpl-phys-ref1-${seed}`,
        primary_skill_slug: "ray-diagrams-colour-and-em-spectrum",
        secondary_skill_slugs: [],
        question_type: "free_response",
        difficulty,
        calculator_allowed: false,
        command_word: "State",
        mark_value: 1,
        template_id: "science-light-reflection",
        template_params_json: { angleOfIncidence, seed },
        prompt_markdown: `A ray of light hits a plane mirror at an angle of incidence of ${angleOfIncidence}° to the normal. What is the angle of reflection (in °)?`,
        diagram_spec: null,
        answer_spec: {
          check_mode: "numeric",
          expected_latex: String(angleOfIncidence),
          unit: "°",
          require_unit: false,
          tolerance: 0,
        },
        worked_solution_steps: [
          {
            step_number: 1,
            explanation: "By the Law of Reflection, the angle of reflection ALWAYS equals the angle of incidence.",
            expected_expression: null,
            flawed_explanation: `Subtract from 90°: 90° − ${angleOfIncidence}° = ${safeMirrorAngle}°.`,
            is_flawed_step: true,
            mistake_reason: "When the angle to the NORMAL is already given, angle of reflection = angle of incidence directly!",
          },
          {
            step_number: 2,
            explanation: `Angle of reflection = ${angleOfIncidence}°.`,
            expected_expression: String(angleOfIncidence),
            flawed_explanation: `${safeMirrorAngle}°.`,
            is_flawed_step: false,
          },
        ],
        faded_step_indices: [2],
        distractors_json: dedupeDistractors(String(angleOfIncidence), [
          {
            latex: String(safeMirrorAngle),
            misconception_tag: "subtracted-from-90-unnecessarily",
            feedback: "The angle was already measured from the normal—angle of reflection equals angle of incidence!",
          },
          {
            latex: String(2 * angleOfIncidence),
            misconception_tag: "doubled-angle-of-incidence",
            feedback: `${2 * angleOfIncidence}° is the total angle between incident and reflected rays, not the angle of reflection.`,
          },
          {
            latex: String(180 - angleOfIncidence),
            misconception_tag: "subtracted-from-180",
            feedback: "Law of reflection: angle of incidence = angle of reflection.",
          },
        ]),
        hint_principle: "Law of reflection: angle of incidence (i) = angle of reflection (r), both measured from the normal line (90° to mirror).",
        source: "template",
        status: "verified_auto",
      };
    }

    // Tier 2–3: Classic KS3 exam trap — angle given from MIRROR SURFACE instead of NORMAL!
    const expected = difficulty === 3 ? 2 * angleOfIncidence : angleOfIncidence;
    return {
      id: `tpl-phys-ref2-${seed}`,
      primary_skill_slug: "ray-diagrams-colour-and-em-spectrum",
      secondary_skill_slugs: [],
      question_type: "worked_problem",
      difficulty,
      calculator_allowed: false,
      command_word: "Calculate",
      mark_value: 2,
      template_id: "science-light-reflection",
      template_params_json: { safeMirrorAngle, angleOfIncidence, expected, seed },
      prompt_markdown:
        difficulty === 3
          ? `A ray of light strikes a plane mirror at an angle of ${safeMirrorAngle}° to the MIRROR SURFACE. Calculate the total angle between the incident ray and the reflected ray (in °).`
          : `A ray of light strikes a plane mirror at an angle of ${safeMirrorAngle}° to the MIRROR SURFACE. Calculate the angle of reflection (in °).`,
      diagram_spec: null,
      answer_spec: {
        check_mode: "numeric",
        expected_latex: String(expected),
        unit: "°",
        require_unit: false,
        tolerance: 0,
      },
      worked_solution_steps: [
        {
          step_number: 1,
          explanation: `The normal is at 90° to the mirror surface, so angle of incidence i = 90° − ${safeMirrorAngle}° = ${angleOfIncidence}°.`,
          expected_expression: String(angleOfIncidence),
          flawed_explanation: `Use ${safeMirrorAngle}° directly as the angle of incidence.`,
          is_flawed_step: true,
          mistake_reason: "Angles of incidence and reflection are ALWAYS measured from the NORMAL (90° to the mirror), never from the mirror surface!",
        },
        {
          step_number: 2,
          explanation:
            difficulty === 3
              ? `Since r = i = ${angleOfIncidence}°, total angle between rays = i + r = ${angleOfIncidence}° + ${angleOfIncidence}° = ${expected}°.`
              : `By the Law of Reflection, angle of reflection r = i = ${angleOfIncidence}°.`,
          expected_expression: String(expected),
          flawed_explanation: `${difficulty === 3 ? 2 * safeMirrorAngle : safeMirrorAngle}°.`,
          is_flawed_step: false,
        },
      ],
      faded_step_indices: [2],
      distractors_json: dedupeDistractors(String(expected), [
        {
          latex: String(difficulty === 3 ? 2 * safeMirrorAngle : safeMirrorAngle),
          misconception_tag: "measured-angle-from-mirror-instead-of-normal",
          feedback: "Always measure angles of incidence and reflection from the NORMAL (subtract from 90° first)!",
        },
        {
          latex: String(difficulty === 3 ? angleOfIncidence : 2 * angleOfIncidence),
          misconception_tag: "confused-single-and-total-ray-angle",
          feedback:
            difficulty === 3
              ? "Add BOTH the angle of incidence and angle of reflection (i + r)!"
              : "Angle of reflection is measured from the normal to the reflected ray only.",
        },
        {
          latex: String(180 - safeMirrorAngle),
          misconception_tag: "subtracted-from-180-instead-of-90",
          feedback: "The normal meets the mirror at 90°, not 180°.",
        },
      ]),
      hint_principle: "Always subtract the mirror-surface angle from 90° first to get the angle to the normal!",
      source: "template",
      status: "verified_auto",
    };
  },
};

export function generateFromTemplate(
  templateId: string,
  difficulty: DifficultyTier = 2,
  seed?: number
): GeneratedQuestion {
  const gen = TEMPLATE_REGISTRY[templateId];
  if (!gen) {
    throw new Error(`Unknown template_id: "${templateId}"`);
  }
  return gen(difficulty, seed);
}

export function listTemplateIds(): string[] {
  return Object.keys(TEMPLATE_REGISTRY);
}
