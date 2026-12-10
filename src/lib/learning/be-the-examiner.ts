import type { DemoTopic } from "@/lib/demo-data";
import { generateFromTemplate } from "@/lib/math/templates";
import { formatMathDisplay } from "@/lib/math/display";
import type {
  DifficultyTier,
  GeneratedQuestion,
  ReviewStateRecord,
  YearGroup,
} from "@/lib/types";

export type ExaminerSubjectFilter =
  | "mixed"
  | "ks3-maths"
  | "ks3-science"
  | "ks3-computing";

export type ExaminerYearFilter = "all" | YearGroup;

export interface GlitchWorkingStep {
  stepNumber: number;
  text: string;
  isFlawedStep: boolean;
}

export interface ExaminerReasonOption {
  id: string;
  label: string;
  isCorrectReason: boolean;
  misconceptionTag: string | null;
}

export interface ExaminerPaperItem {
  id: string;
  questionNumber: number;
  topicId: string;
  topicSlug: string;
  topicTitle: string;
  subjectSlug: string;
  subjectName: string;
  yearGroup: YearGroup;
  strand: string;
  question: GeneratedQuestion;
  /** Whether Glitch actually got this question right or fell into a KS3 trap */
  glitchIsCorrect: boolean;
  glitchQuip: string;
  glitchSteps: GlitchWorkingStep[];
  glitchFinalAnswer: string;
  correctFinalAnswer: string;
  /** Non-empty only when Glitch made a mistake */
  flawedStepNumber: number | null;
  trueFlawReason: string | null;
  trueMisconceptionTag: string | null;
  /** 3–4 examiner reason chips shown when she grabs the Red Pen */
  reasonOptions: ExaminerReasonOption[];
}

export interface ExaminerPaper {
  id: string;
  seed: number;
  paperCode: string;
  subjectFilter: ExaminerSubjectFilter;
  yearFilter: ExaminerYearFilter;
  targetSeconds: number;
  items: ExaminerPaperItem[];
  flawedCount: number;
  correctCount: number;
  relaxedFilters: boolean;
}

export interface ExaminerMarkEvaluation {
  /** 1 = full examiner credit, 0.5 = spotted flaw but missed reason, 0 = wrong pen */
  marksAwarded: 0 | 0.5 | 1;
  /** Full Good/Easy FSRS credit requires both spotting AND explaining the flaw */
  fsrsCorrect: boolean;
  fsrsHintsUsed: 0 | 1;
  verdictCorrect: boolean;
  reasonCorrect: boolean | null;
  headline: string;
  detail: string;
  glitchReaction: string;
  misconceptionTag: string | null;
}

export interface ExaminerPaperSummary {
  totalMarks: number;
  maxMarks: number;
  percent: number;
  trapsTotal: number;
  trapsCaughtAndExplained: number;
  trapsSpottedOnly: number;
  correctConfirmed: number;
  rankTitle: string;
  rankSubtitle: string;
  glitchClosingQuote: string;
}

const PAPER_QUESTION_COUNT = 5;
const TARGET_ROUND_SECONDS = 180; // Playful 3-minute round

const GLITCH_QUIPS_CONFIDENT = [
  "Easy peasy — I didn't even need my calculator for that one!",
  "Look how neat my working is. Surely that's full marks?",
  "100% confident. My circuits never slip up!",
  "Classic KS3 question — I sped through this in 2 seconds.",
  "Trust the process! Boxed my answer and everything.",
  "I definitely remembered this rule from last term… probably.",
  "Check out that final answer. Put a big green tick on it!",
  "Zero hesitation. Next question please!",
];

const FALLBACK_DISTRACTOR_REASONS: Record<string, string[]> = {
  "ks3-maths": [
    "Mixed up addition and multiplication in the final arithmetic step.",
    "Rounded the answer too early before finishing the calculation.",
    "Forgot to convert the final answer into standard form or simplest fraction.",
    "Flipped the numerator and denominator when rearranging the expression.",
    "Applied the inverse operation to only one side of the equation.",
  ],
  "ks3-science": [
    "Forgot to convert grams/cm/minutes into standard SI units first.",
    "Rearranged the formula triangle upside down (multiplied instead of dividing).",
    "Used the wrong number of significant figures when rounding the final reading.",
    "Swapped the independent and dependent variables in the calculation.",
    "Misread the scale division on the measuring apparatus.",
  ],
  "ks3-computing": [
    "Counted column place values from left to right instead of powers of 2 from the right.",
    "Used 1-based indexing instead of 0-based indexing for the sequence.",
    "Multiplied bits and bytes without converting by 8 first.",
    "Evaluated the loop stop value inclusively instead of stopping one before.",
    "Confused logical AND with logical OR in the condition check.",
  ],
};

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

function formatAnswerWithUnit(latex: string, unit?: string | null): string {
  const clean = formatMathDisplay(latex);
  if (!unit) return clean;
  const trimmedUnit = unit.trim();
  if (!trimmedUnit) return clean;
  if (clean.includes(trimmedUnit)) return clean;
  return trimmedUnit === "°" || trimmedUnit === "%"
    ? `${clean}${trimmedUnit}`
    : `${clean} ${trimmedUnit}`;
}

function cleanReasonSentence(raw: string): string {
  const trimmed = raw.replace(/\s+/g, " ").trim();
  if (!trimmed) return "";
  // Strip leading "Careful! " / "Oops! " so it reads like a crisp examiner rubric reason
  const withoutInterjection = trimmed.replace(
    /^(careful|watch out|remember|oops|tip)\s*[!:,—-]\s*/i,
    ""
  );
  const capitalised =
    withoutInterjection.charAt(0).toUpperCase() + withoutInterjection.slice(1);
  return capitalised.endsWith(".") ? capitalised : `${capitalised}.`;
}

function normalizeReasonKey(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function buildReasonOptionsForItem(
  question: GeneratedQuestion,
  subjectSlug: string,
  trueReason: string,
  trueTag: string | null,
  rng: () => number
): ExaminerReasonOption[] {
  const cleanTrue = cleanReasonSentence(trueReason);
  const seen = new Set<string>([normalizeReasonKey(cleanTrue)]);
  const options: ExaminerReasonOption[] = [
    {
      id: "reason-true",
      label: cleanTrue,
      isCorrectReason: true,
      misconceptionTag: trueTag,
    },
  ];

  // Pull alternative plausible reasons from the question's other distractors first
  for (let i = 1; i < question.distractors_json.length; i++) {
    const dist = question.distractors_json[i];
    if (!dist?.feedback) continue;
    const candidate = cleanReasonSentence(dist.feedback);
    const key = normalizeReasonKey(candidate);
    if (!candidate || seen.has(key)) continue;
    seen.add(key);
    options.push({
      id: `reason-dist-${i}`,
      label: candidate,
      isCorrectReason: false,
      misconceptionTag: dist.misconception_tag ?? null,
    });
    if (options.length >= 4) break;
  }

  // Pad up to 4 crisp examiner choices from subject-appropriate KS3 traps
  const fallbacks = seededShuffle(
    FALLBACK_DISTRACTOR_REASONS[subjectSlug] ??
      FALLBACK_DISTRACTOR_REASONS["ks3-maths"],
    rng
  );
  let padIdx = 0;
  for (const fb of fallbacks) {
    if (options.length >= 4) break;
    const key = normalizeReasonKey(fb);
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({
      id: `reason-fb-${padIdx++}`,
      label: fb,
      isCorrectReason: false,
      misconceptionTag: null,
    });
  }

  return seededShuffle(options, rng);
}

export interface BuildExaminerPaperOptions {
  topics: DemoTopic[];
  reviewStates?: Record<string, ReviewStateRecord>;
  subjectFilter?: ExaminerSubjectFilter;
  yearFilter?: ExaminerYearFilter;
  unlockedOnly?: boolean;
  seed?: number;
}

/**
 * Generates a 5-question KS3 mini-paper sat by Glitch.
 * Guarantees 3 classic KS3 traps (from `distractors_json` and `worked_solution_steps.flawed_explanation`)
 * and 2 genuinely correct answers, shuffled deterministically by seed.
 */
export function buildExaminerPaper(
  options: BuildExaminerPaperOptions
): ExaminerPaper {
  const {
    topics,
    reviewStates,
    subjectFilter = "mixed",
    yearFilter = "all",
    unlockedOnly = false,
    seed = 1,
  } = options;

  const rng = mulberry32(seed * 7919 + 31);
  const templateBacked = topics.filter((t) => Boolean(t.template_id));

  let pool = templateBacked.filter((t) => {
    if (subjectFilter !== "mixed" && t.subject_slug !== subjectFilter) {
      return false;
    }
    if (yearFilter !== "all" && t.year_group !== yearFilter) {
      return false;
    }
    if (unlockedOnly && t.unlock_state === "locked") {
      return false;
    }
    return true;
  });

  let relaxedFilters = false;
  if (pool.length < PAPER_QUESTION_COUNT) {
    relaxedFilters = true;
    pool = templateBacked.filter((t) =>
      subjectFilter === "mixed" ? true : t.subject_slug === subjectFilter
    );
  }
  if (pool.length < PAPER_QUESTION_COUNT) {
    pool = templateBacked;
  }

  // When mixed, try to get a balanced spread across Maths, Science & Computing
  let chosenTopics: DemoTopic[] = [];
  if (subjectFilter === "mixed") {
    const bySubj = new Map<string, DemoTopic[]>();
    for (const t of seededShuffle(pool, rng)) {
      const list = bySubj.get(t.subject_slug) ?? [];
      list.push(t);
      bySubj.set(t.subject_slug, list);
    }
    const order = seededShuffle(
      ["ks3-maths", "ks3-science", "ks3-computing"],
      rng
    );
    let cursor = 0;
    while (chosenTopics.length < Math.min(PAPER_QUESTION_COUNT, pool.length)) {
      const s = order[cursor % order.length];
      const bucket = bySubj.get(s);
      if (bucket && bucket.length > 0) {
        chosenTopics.push(bucket.shift()!);
      } else {
        // Pull from any remaining bucket
        const fallbackTopic = seededShuffle(pool, rng).find(
          (cand) => !chosenTopics.some((c) => c.id === cand.id)
        );
        if (!fallbackTopic) break;
        chosenTopics.push(fallbackTopic);
      }
      cursor++;
    }
  } else {
    chosenTopics = seededShuffle(pool, rng).slice(0, PAPER_QUESTION_COUNT);
  }

  // Decide which 3 questions are flawed traps and which 2 are right (shuffled)
  const itemCount = chosenTopics.length;
  const flawedTarget = Math.min(3, Math.max(1, Math.ceil(itemCount * 0.6)));
  const flawFlags: boolean[] = Array.from({ length: itemCount }, (_, i) => i < flawedTarget);
  const shuffledFlawFlags = seededShuffle(flawFlags, rng);
  const quips = seededShuffle(GLITCH_QUIPS_CONFIDENT, rng);

  const items: ExaminerPaperItem[] = chosenTopics.map((topic, idx) => {
    const tier: DifficultyTier =
      reviewStates?.[topic.skill_id]?.difficulty_tier ?? 2;
    const qSeed = seed * 1009 + idx * 137 + topic.slug.length * 17;
    const question = generateFromTemplate(topic.template_id!, tier, qSeed);
    const shouldFlaw = shuffledFlawFlags[idx];
    const correctFinalAnswer = formatAnswerWithUnit(
      question.answer_spec.expected_latex,
      question.answer_spec.unit
    );

    const flawedStep = question.worked_solution_steps.find(
      (s) => s.is_flawed_step && s.flawed_explanation
    );
    const primaryDistractor = question.distractors_json[0] ?? null;

    // Can only build a genuine trap if we have either a flawed step or a distractor
    const glitchIsCorrect = !shouldFlaw || (!flawedStep && !primaryDistractor);

    if (glitchIsCorrect) {
      const glitchSteps: GlitchWorkingStep[] = question.worked_solution_steps.map(
        (s) => ({
          stepNumber: s.step_number,
          text: s.explanation,
          isFlawedStep: false,
        })
      );
      return {
        id: `exam-q-${seed}-${idx + 1}`,
        questionNumber: idx + 1,
        topicId: topic.id,
        topicSlug: topic.slug,
        topicTitle: topic.title,
        subjectSlug: topic.subject_slug,
        subjectName: topic.subject_name,
        yearGroup: topic.year_group,
        strand: topic.strand,
        question,
        glitchIsCorrect: true,
        glitchQuip: quips[idx % quips.length],
        glitchSteps,
        glitchFinalAnswer: correctFinalAnswer,
        correctFinalAnswer,
        flawedStepNumber: null,
        trueFlawReason: null,
        trueMisconceptionTag: null,
        reasonOptions: [],
      };
    }

    // Build Glitch's flawed working directly from worked_solution_steps.flawed_explanation + distractors_json
    const glitchSteps: GlitchWorkingStep[] = question.worked_solution_steps.map(
      (s, stepIdx) => {
        const useFlawed = Boolean(s.flawed_explanation);
        const isLast = stepIdx === question.worked_solution_steps.length - 1;
        let text = useFlawed ? s.flawed_explanation! : s.explanation;
        if (!flawedStep && isLast && primaryDistractor) {
          text = `Therefore the final answer is ${formatAnswerWithUnit(
            primaryDistractor.latex,
            question.answer_spec.unit
          )}.`;
        }
        return {
          stepNumber: s.step_number,
          text,
          isFlawedStep: Boolean(s.is_flawed_step) || (!flawedStep && isLast),
        };
      }
    );

    const glitchFinalAnswer = primaryDistractor
      ? formatAnswerWithUnit(
          primaryDistractor.latex,
          question.answer_spec.unit
        )
      : `Not ${correctFinalAnswer}`;

    const trueFlawReason = cleanReasonSentence(
      flawedStep?.mistake_reason ||
        primaryDistractor?.feedback ||
        `Glitch slipped in Step ${flawedStep?.step_number ?? glitchSteps.length} and landed on ${glitchFinalAnswer} instead of ${correctFinalAnswer}.`
    );

    const trueMisconceptionTag =
      primaryDistractor?.misconception_tag ?? `examiner-trap:${topic.slug}`;

    const reasonOptions = buildReasonOptionsForItem(
      question,
      topic.subject_slug,
      trueFlawReason,
      trueMisconceptionTag,
      rng
    );

    return {
      id: `exam-q-${seed}-${idx + 1}`,
      questionNumber: idx + 1,
      topicId: topic.id,
      topicSlug: topic.slug,
      topicTitle: topic.title,
      subjectSlug: topic.subject_slug,
      subjectName: topic.subject_name,
      yearGroup: topic.year_group,
      strand: topic.strand,
      question,
      glitchIsCorrect: false,
      glitchQuip: quips[idx % quips.length],
      glitchSteps,
      glitchFinalAnswer,
      correctFinalAnswer,
      flawedStepNumber:
        flawedStep?.step_number ??
        glitchSteps[glitchSteps.length - 1]?.stepNumber ??
        1,
      trueFlawReason,
      trueMisconceptionTag,
      reasonOptions,
    };
  });

  const flawedCount = items.filter((i) => !i.glitchIsCorrect).length;
  const correctCount = items.length - flawedCount;
  const codeSuffix = String((seed * 47 + 100) % 900 + 100);

  return {
    id: `examiner-paper-${subjectFilter}-${yearFilter}-${seed}`,
    seed,
    paperCode: `GLITCH-KS3-${codeSuffix}`,
    subjectFilter,
    yearFilter,
    targetSeconds: TARGET_ROUND_SECONDS,
    items,
    flawedCount,
    correctCount,
    relaxedFilters,
  };
}

/**
 * Evaluates the student's examiner mark (Green Pen = correct, Red Pen = flawed + flaw reason).
 * High cognitive load: awards full unassisted FSRS credit (eligible for Good/Easy)
 * ONLY when she accurately confirms a right script OR both spots AND explains Glitch's flaw.
 */
export function evaluateExaminerMark(params: {
  item: ExaminerPaperItem;
  verdict: "correct" | "flawed";
  selectedReasonId?: string | null;
}): ExaminerMarkEvaluation {
  const { item, verdict, selectedReasonId = null } = params;

  // Case 1: Glitch actually got it right
  if (item.glitchIsCorrect) {
    if (verdict === "correct") {
      return {
        marksAwarded: 1,
        fsrsCorrect: true,
        fsrsHintsUsed: 0,
        verdictCorrect: true,
        reasonCorrect: null,
        headline: "Spot on — Green Pen tick awarded!",
        detail: `Glitch followed every step properly and arrived at ${item.correctFinalAnswer}.`,
        glitchReaction: "YES! Wait… I actually got one right?! Frame this paper!",
        misconceptionTag: null,
      };
    }

    return {
      marksAwarded: 0,
      fsrsCorrect: false,
      fsrsHintsUsed: 0,
      verdictCorrect: false,
      reasonCorrect: null,
      headline: "Harsh marking — Glitch actually nailed this one!",
      detail: `Check the working again: every step is valid and ${item.correctFinalAnswer} is completely correct.`,
      glitchReaction: "Hey! Don't dock my marks when I finally got one right!",
      misconceptionTag: `false-positive-error:${item.topicSlug}`,
    };
  }

  // Case 2: Glitch fell into a KS3 trap
  if (verdict === "correct") {
    return {
      marksAwarded: 0,
      fsrsCorrect: false,
      fsrsHintsUsed: 0,
      verdictCorrect: false,
      reasonCorrect: false,
      headline: "Glitch snuck a classic trap past you!",
      detail: `Glitch wrote ${item.glitchFinalAnswer} instead of ${item.correctFinalAnswer}. ${item.trueFlawReason ?? ""}`,
      glitchReaction: "Hehehe! My sneaky trap worked! You gave me a tick!",
      misconceptionTag: item.trueMisconceptionTag,
    };
  }

  // Student correctly grabbed the Red Pen — now check her flaw diagnosis
  const picked = item.reasonOptions.find((r) => r.id === selectedReasonId);
  if (picked?.isCorrectReason) {
    return {
      marksAwarded: 1,
      fsrsCorrect: true,
      fsrsHintsUsed: 0,
      verdictCorrect: true,
      reasonCorrect: true,
      headline: "Busted! Spotted AND diagnosed Glitch's trap!",
      detail: `${item.trueFlawReason ?? ""} Correct answer: ${item.correctFinalAnswer}.`,
      glitchReaction: "Ugh, foiled again! You caught my exact mistake!",
      misconceptionTag: null,
    };
  }

  return {
    marksAwarded: 0.5,
    fsrsCorrect: true,
    fsrsHintsUsed: 1,
    verdictCorrect: true,
    reasonCorrect: false,
    headline: "Good catch with the Red Pen — but check WHY it lost marks!",
    detail: `You rightly spotted Glitch was wrong (${item.glitchFinalAnswer} vs ${item.correctFinalAnswer}), earning half examiner credit. The real flaw: ${item.trueFlawReason ?? ""}`,
    glitchReaction: "Okay fine, I got it wrong… but you didn't catch my exact trick!",
    misconceptionTag: item.trueMisconceptionTag,
  };
}

export function summarizeExaminerPaper(
  paper: ExaminerPaper,
  evaluations: Record<string, ExaminerMarkEvaluation>
): ExaminerPaperSummary {
  let totalMarks = 0;
  let trapsCaughtAndExplained = 0;
  let trapsSpottedOnly = 0;
  let correctConfirmed = 0;

  for (const item of paper.items) {
    const ev = evaluations[item.id];
    if (!ev) continue;
    totalMarks += ev.marksAwarded;
    if (!item.glitchIsCorrect) {
      if (ev.marksAwarded === 1) trapsCaughtAndExplained++;
      else if (ev.marksAwarded === 0.5) trapsSpottedOnly++;
    } else if (ev.marksAwarded === 1) {
      correctConfirmed++;
    }
  }

  const maxMarks = paper.items.length;
  const percent = maxMarks > 0 ? Math.round((totalMarks / maxMarks) * 100) : 0;

  let rankTitle = "Trainee Examiner";
  let rankSubtitle = "Keep your Red Pen sharp — Glitch's traps are sneaky!";
  let glitchClosingQuote = "Mwahahaha! I slipped a few cheeky mistakes past you!";

  if (percent >= 90) {
    rankTitle = "Chief Examiner";
    rankSubtitle = "Eagle-eyed marking! Nothing gets past your Red Pen.";
    glitchClosingQuote = "No fair! You spotted every single trap I set!";
  } else if (percent >= 75) {
    rankTitle = "Senior Examiner";
    rankSubtitle = "Strong error diagnosis — Glitch is sweating!";
    glitchClosingQuote = "Whoa, tough crowd… I'll have to try harder next paper!";
  } else if (percent >= 50) {
    rankTitle = "Associate Marker";
    rankSubtitle = "Solid catches! Review the traps Glitch snuck past you.";
    glitchClosingQuote = "Not bad, Examiner — I only tricked you once or twice!";
  }

  return {
    totalMarks: Number(totalMarks.toFixed(1)),
    maxMarks,
    percent,
    trapsTotal: paper.flawedCount,
    trapsCaughtAndExplained,
    trapsSpottedOnly,
    correctConfirmed,
    rankTitle,
    rankSubtitle,
    glitchClosingQuote,
  };
}
