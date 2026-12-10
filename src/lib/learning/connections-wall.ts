import type { DemoTopic } from "@/lib/demo-data";
import type { GeneratedQuestion, YearGroup } from "@/lib/types";
import {
  getCuratedWallEntry,
  type CuratedWallTile,
  type WallTileKind,
} from "./connections-wall-bank";

export type WallSubjectFilter =
  | "mixed"
  | "ks3-maths"
  | "ks3-science"
  | "ks3-computing"
  | "ks3-english"
  | "ks3-history"
  | "ks3-geography"
  | "ks3-rpe";

export type WallYearFilter = "all" | YearGroup;
export type WallRowColor = "amber" | "emerald" | "sky" | "violet";

const ROW_COLORS: WallRowColor[] = ["amber", "emerald", "sky", "violet"];

export interface WallTile {
  id: string;
  groupId: string;
  topicId: string;
  text: string;
  kind: WallTileKind;
}

export interface WallGroup {
  id: string;
  topicId: string;
  topicSlug: string;
  subjectSlug: string;
  subjectName: string;
  yearGroup: YearGroup;
  strand: string;
  connectionTitle: string;
  linkHint: string;
  contrastNote: string;
  color: WallRowColor;
  tileIds: string[];
  tiles: WallTile[];
  confusableWithGroupIds: string[];
}

export interface WallConfusablePair {
  groupAId: string;
  groupBId: string;
  titleA: string;
  titleB: string;
}

export interface ConnectionsWall {
  id: string;
  seed: number;
  subjectFilter: WallSubjectFilter;
  yearFilter: WallYearFilter;
  groups: WallGroup[];
  tiles: WallTile[];
  confusablePairCount: number;
  confusablePairs: WallConfusablePair[];
  relaxedYearFilter: boolean;
  relaxedUnlockFilter: boolean;
}

export interface BuildConnectionsWallOptions {
  topics: DemoTopic[];
  subjectFilter?: WallSubjectFilter;
  yearFilter?: WallYearFilter;
  unlockedOnly?: boolean;
  seed?: number;
}

export interface WallGuessResult {
  status: "solved" | "one_away" | "incorrect" | "already_tried" | "invalid";
  solvedGroup: WallGroup | null;
  /** True when a 3-of-4 miss had its stray 4th tile come from a `confusable_with` partner topic */
  isConfusableTrap: boolean;
  guessKey: string;
}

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

function normalizeTileText(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Fallback tile extractor for custom or parent-imported topics that don't yet have
 * an explicit entry in `CONNECTIONS_WALL_BANK`.
 */
function extractFallbackTilesForTopic(topic: DemoTopic): {
  connectionTitle: string;
  linkHint: string;
  contrastNote: string;
  tiles: CuratedWallTile[];
} {
  const candidates: CuratedWallTile[] = [];
  const seen = new Set<string>();

  const pushUnique = (raw: string, kind: WallTileKind) => {
    const cleaned = raw.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
    if (cleaned.length < 3 || cleaned.length > 46) return;
    const norm = normalizeTileText(cleaned);
    if (seen.has(norm)) return;
    seen.add(norm);
    candidates.push({ text: cleaned, kind });
  };

  // 1. Bold key concepts in recap_markdown
  const boldMatches = topic.recap_markdown.matchAll(/\*\*([^*]{3,44})\*\*/g);
  for (const m of boldMatches) {
    pushUnique(m[1], "term");
  }

  // 2. Reference materials
  for (const ref of topic.reference_materials) {
    pushUnique(ref.title, "fact");
  }

  // 3. Key principles short answers / worked examples
  for (const p of topic.principles) {
    if (p.worked_example) {
      const firstClause = p.worked_example.split(/[.;]/)[0] ?? "";
      pushUnique(firstClause, "fact");
    }
    const shortAns = p.answer.split(/[.;]/)[0] ?? "";
    pushUnique(shortAns, "term");
  }

  // 4. Skill misconception tags humanised as last resort
  for (const sk of topic.skills) {
    for (const tag of sk.misconception_tags) {
      pushUnique(tag.replace(/-/g, " "), "fact");
    }
  }

  // Guarantee at least 4 items
  let padIdx = 1;
  while (candidates.length < 4) {
    pushUnique(`${topic.strand} concept ${padIdx++}`, "term");
  }

  return {
    connectionTitle: topic.title,
    linkHint: `${topic.subject_name} • Year ${topic.year_group} (${topic.strand})`,
    contrastNote:
      topic.principles[0]?.answer ??
      `Core ideas from ${topic.title} (${topic.strand}).`,
    tiles: candidates.slice(0, 6),
  };
}

function getTopicWallContent(topic: DemoTopic): {
  curated: boolean;
  connectionTitle: string;
  linkHint: string;
  contrastNote: string;
  tiles: CuratedWallTile[];
} {
  const curated = getCuratedWallEntry(topic.slug);
  if (curated && curated.tiles.length >= 4) {
    return {
      curated: true,
      connectionTitle: curated.connectionTitle,
      linkHint: curated.linkHint,
      contrastNote: curated.contrastNote,
      tiles: curated.tiles,
    };
  }
  return {
    curated: false,
    ...extractFallbackTilesForTopic(topic),
  };
}

/**
 * Builds an undirected adjacency map of `confusable_with` topic links so
 * discriminative contrast pairs are discovered regardless of link direction.
 */
function buildUndirectedConfusableMap(
  topics: DemoTopic[]
): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const t of topics) {
    if (!map.has(t.id)) map.set(t.id, new Set());
    for (const otherId of t.confusable_topic_ids) {
      map.get(t.id)!.add(otherId);
      if (!map.has(otherId)) map.set(otherId, new Set());
      map.get(otherId)!.add(t.id);
    }
  }
  return map;
}

function collectConfusablePairs(
  pool: DemoTopic[],
  confusableMap: Map<string, Set<string>>
): Array<[DemoTopic, DemoTopic]> {
  const byId = new Map(pool.map((t) => [t.id, t]));
  const seenPairs = new Set<string>();
  const pairs: Array<[DemoTopic, DemoTopic]> = [];

  for (const a of pool) {
    const neighbours = confusableMap.get(a.id);
    if (!neighbours) continue;
    for (const bId of neighbours) {
      const b = byId.get(bId);
      if (!b || b.id === a.id) continue;
      const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);
      pairs.push([a, b]);
    }
  }
  return pairs;
}

/**
 * Deterministically builds a 4×4 Connections Wall (4 topic groups × 4 tiles = 16 tiles)
 * across any single KS3 subject or a mixed cross-subject wall, actively prioritising
 * `confusable_with` pairs for discriminative contrast.
 */
export function buildConnectionsWall(
  options: BuildConnectionsWallOptions
): ConnectionsWall {
  const {
    topics,
    subjectFilter = "mixed",
    yearFilter = "all",
    unlockedOnly = false,
    seed = 1,
  } = options;

  const rng = mulberry32(seed * 7919 + subjectFilter.length * 131 + (yearFilter === "all" ? 17 : yearFilter * 37));
  const confusableMap = buildUndirectedConfusableMap(topics);

  // Step 1: Subject filtering
  const subjectPool =
    subjectFilter === "mixed"
      ? topics
      : topics.filter((t) => t.subject_slug === subjectFilter);

  // Prefer curated bank entries when at least 4 are available
  const preferCurated = (list: DemoTopic[]): DemoTopic[] => {
    const curated = list.filter((t) => Boolean(getCuratedWallEntry(t.slug)));
    return curated.length >= 4 ? curated : list;
  };

  // Step 2: Optional unlock filtering (relax gracefully if <4 topics)
  let relaxedUnlockFilter = false;
  let workingPool = subjectPool;
  if (unlockedOnly) {
    const unlocked = subjectPool.filter((t) => t.unlock_state !== "locked");
    if (unlocked.length >= 4) {
      workingPool = unlocked;
    } else {
      relaxedUnlockFilter = true;
    }
  }

  // Step 3: Optional year filtering (keep primary year pool, relax only for remaining slots)
  let relaxedYearFilter = false;
  const primaryPool = preferCurated(
    yearFilter === "all"
      ? workingPool
      : workingPool.filter((t) => t.year_group === yearFilter)
  );
  const backupPool = preferCurated(workingPool);

  if (primaryPool.length < 4 && yearFilter !== "all") {
    relaxedYearFilter = true;
  }

  const chosen: DemoTopic[] = [];
  const chosenIds = new Set<string>();

  const addTopic = (t: DemoTopic): boolean => {
    if (chosenIds.has(t.id) || chosen.length >= 4) return false;
    chosenIds.add(t.id);
    chosen.push(t);
    return true;
  };

  if (subjectFilter === "mixed") {
    // Mixed cross-subject wall:
    // - On odd seeds, include 1 confusable_with pair + 2 other distinct subjects!
    // - On even seeds, draw from 4 distinct subjects across the 7 KS3 subjects!
    const useConfusablePairInMixed = seed % 2 === 1;
    const usedSubjects = new Set<string>();

    if (useConfusablePairInMixed) {
      const pairs = seededShuffle(
        collectConfusablePairs(
          primaryPool.length >= 4 ? primaryPool : backupPool,
          confusableMap
        ),
        rng
      );
      if (pairs.length > 0) {
        const [a, b] = pairs[0];
        addTopic(a);
        addTopic(b);
        usedSubjects.add(a.subject_slug);
        usedSubjects.add(b.subject_slug);
      }
    }

    const fillFromDifferentSubjects = (pool: DemoTopic[]) => {
      const bySubject = new Map<string, DemoTopic[]>();
      for (const t of pool) {
        if (chosenIds.has(t.id)) continue;
        if (!bySubject.has(t.subject_slug)) bySubject.set(t.subject_slug, []);
        bySubject.get(t.subject_slug)!.push(t);
      }
      const subjects = seededShuffle([...bySubject.keys()], rng);
      for (const sub of subjects) {
        if (chosen.length >= 4) break;
        if (usedSubjects.has(sub)) continue;
        const candidates = seededShuffle(bySubject.get(sub) ?? [], rng);
        if (candidates[0]) {
          addTopic(candidates[0]);
          usedSubjects.add(sub);
        }
      }
    };

    fillFromDifferentSubjects(primaryPool);
    if (chosen.length < 4) {
      fillFromDifferentSubjects(backupPool);
    }
    if (chosen.length < 4) {
      for (const t of seededShuffle(backupPool, rng)) {
        if (chosen.length >= 4) break;
        addTopic(t);
      }
    }
  } else {
    // Single-subject wall: actively prioritise 1–2 confusable_with pairs!
    const pickConfusablePairsFrom = (pool: DemoTopic[]) => {
      const pairs = seededShuffle(collectConfusablePairs(pool, confusableMap), rng);
      for (const [a, b] of pairs) {
        if (chosen.length >= 4) break;
        if (chosenIds.has(a.id) || chosenIds.has(b.id)) continue;
        if (chosen.length <= 2) {
          addTopic(a);
          addTopic(b);
        }
      }
    };

    pickConfusablePairsFrom(primaryPool);
    // Fill remaining from primaryPool (preferring a topic confusable with an already-chosen one if 1 slot left)
    for (const t of seededShuffle(primaryPool, rng)) {
      if (chosen.length >= 4) break;
      addTopic(t);
    }
    // If year filter had <4 topics in this subject, top up from backupPool (prioritising confusables of chosen!)
    if (chosen.length < 4) {
      const confusableBackups = backupPool.filter(
        (cand) =>
          !chosenIds.has(cand.id) &&
          chosen.some((c) => confusableMap.get(c.id)?.has(cand.id))
      );
      for (const t of seededShuffle(confusableBackups, rng)) {
        if (chosen.length >= 4) break;
        addTopic(t);
      }
      for (const t of seededShuffle(backupPool, rng)) {
        if (chosen.length >= 4) break;
        addTopic(t);
      }
    }
  }

  // Sort chosen groups slightly by yearGroup + title for consistent difficulty progression of colour rows
  const orderedChosen = [...chosen].sort(
    (a, b) => a.year_group - b.year_group || a.order_index - b.order_index
  );

  // Step 4: Build 4 WallGroups with 4 unique tiles each
  const usedTileNorms = new Set<string>();
  const groups: WallGroup[] = [];
  const allTiles: WallTile[] = [];

  orderedChosen.forEach((topic, idx) => {
    const content = getTopicWallContent(topic);
    const groupId = `grp-${idx}-${topic.slug}`;
    const shuffledPool = seededShuffle(content.tiles, rng);

    const selectedTiles: WallTile[] = [];
    for (const item of shuffledPool) {
      if (selectedTiles.length >= 4) break;
      const norm = normalizeTileText(item.text);
      if (usedTileNorms.has(norm)) continue;
      usedTileNorms.add(norm);
      selectedTiles.push({
        id: `${groupId}::t${selectedTiles.length}`,
        groupId,
        topicId: topic.id,
        text: item.text,
        kind: item.kind,
      });
    }

    // Safety fallback if cross-topic text collision ever left <4 tiles
    let extra = 1;
    while (selectedTiles.length < 4) {
      const fallbackText = `${topic.strand}: ${topic.title.slice(0, 22)} (${extra++})`;
      selectedTiles.push({
        id: `${groupId}::t${selectedTiles.length}`,
        groupId,
        topicId: topic.id,
        text: fallbackText,
        kind: "term",
      });
    }

    groups.push({
      id: groupId,
      topicId: topic.id,
      topicSlug: topic.slug,
      subjectSlug: topic.subject_slug,
      subjectName: topic.subject_name,
      yearGroup: topic.year_group,
      strand: topic.strand,
      connectionTitle: content.connectionTitle,
      linkHint: content.linkHint,
      contrastNote: content.contrastNote,
      color: ROW_COLORS[idx % ROW_COLORS.length],
      tileIds: selectedTiles.map((t) => t.id),
      tiles: selectedTiles,
      confusableWithGroupIds: [],
    });

    allTiles.push(...selectedTiles);
  });

  // Step 5: Wire intra-wall confusable_with links for contrast badges & trap detection
  const confusablePairs: WallConfusablePair[] = [];
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const ga = groups[i];
      const gb = groups[j];
      if (confusableMap.get(ga.topicId)?.has(gb.topicId)) {
        ga.confusableWithGroupIds.push(gb.id);
        gb.confusableWithGroupIds.push(ga.id);
        confusablePairs.push({
          groupAId: ga.id,
          groupBId: gb.id,
          titleA: ga.connectionTitle,
          titleB: gb.connectionTitle,
        });
      }
    }
  }

  // Step 6: Shuffle 16 tiles, avoiding any pre-solved horizontal row of 4
  let shuffledTiles = seededShuffle(allTiles, rng);
  for (let attempt = 0; attempt < 8; attempt++) {
    let hasPreSolvedRow = false;
    for (let row = 0; row < 4; row++) {
      const slice = shuffledTiles.slice(row * 4, row * 4 + 4);
      if (
        slice.length === 4 &&
        slice.every((t) => t.groupId === slice[0].groupId)
      ) {
        hasPreSolvedRow = true;
        break;
      }
    }
    if (!hasPreSolvedRow) break;
    shuffledTiles = seededShuffle(allTiles, rng);
  }

  return {
    id: `wall-${subjectFilter}-${yearFilter}-${seed}`,
    seed,
    subjectFilter,
    yearFilter,
    groups,
    tiles: shuffledTiles,
    confusablePairCount: confusablePairs.length,
    confusablePairs,
    relaxedYearFilter,
    relaxedUnlockFilter,
  };
}

export function makeGuessKey(tileIds: readonly string[]): string {
  return [...tileIds].sort().join("|");
}

/**
 * Evaluates a 4-tile selection on the Connections Wall:
 * - Protects against duplicate guesses (no life lost)
 * - Detects exact 4/4 solve
 * - Detects classic 3/4 "One away!" and flags whether the stray 4th tile came from
 *   a `confusable_with` partner topic
 */
export function evaluateWallGuess(params: {
  selectedTileIds: string[];
  remainingGroups: WallGroup[];
  allTiles: WallTile[];
  previousGuessKeys: Set<string>;
}): WallGuessResult {
  const { selectedTileIds, remainingGroups, allTiles, previousGuessKeys } =
    params;

  if (selectedTileIds.length !== 4) {
    return {
      status: "invalid",
      solvedGroup: null,
      isConfusableTrap: false,
      guessKey: "",
    };
  }

  const guessKey = makeGuessKey(selectedTileIds);
  if (previousGuessKeys.has(guessKey)) {
    return {
      status: "already_tried",
      solvedGroup: null,
      isConfusableTrap: false,
      guessKey,
    };
  }

  const tileById = new Map(allTiles.map((t) => [t.id, t]));
  const counts = new Map<string, number>();

  for (const id of selectedTileIds) {
    const tile = tileById.get(id);
    if (!tile) continue;
    counts.set(tile.groupId, (counts.get(tile.groupId) ?? 0) + 1);
  }

  // Exact match
  for (const group of remainingGroups) {
    if (counts.get(group.id) === 4) {
      return {
        status: "solved",
        solvedGroup: group,
        isConfusableTrap: false,
        guessKey,
      };
    }
  }

  // 3-of-4 ("One away!")
  for (const group of remainingGroups) {
    if (counts.get(group.id) === 3) {
      const strayGroupId = [...counts.keys()].find((gId) => gId !== group.id);
      const isConfusableTrap = Boolean(
        strayGroupId && group.confusableWithGroupIds.includes(strayGroupId)
      );
      return {
        status: "one_away",
        solvedGroup: null,
        isConfusableTrap,
        guessKey,
      };
    }
  }

  return {
    status: "incorrect",
    solvedGroup: null,
    isConfusableTrap: false,
    guessKey,
  };
}

/**
 * Creates a clean GeneratedQuestion snapshot representing a Connections Wall row
 * so attempts log cleanly into local history and Supabase `attempts.rendered_instance_json`.
 */
export function createWallAttemptQuestion(
  group: WallGroup,
  wallId: string
): GeneratedQuestion {
  return {
    id: `${wallId}::${group.id}`,
    primary_skill_slug: group.topicSlug,
    secondary_skill_slugs: [],
    question_type: "mcq",
    difficulty: group.yearGroup === 9 ? 3 : group.yearGroup === 8 ? 2 : 1,
    calculator_allowed: false,
    command_word: "Categorise",
    mark_value: 1,
    template_id: null,
    template_params_json: {
      game: "connections_wall",
      wall_id: wallId,
      subject_slug: group.subjectSlug,
      tiles: group.tiles.map((t) => t.text),
      confusable_pairs: group.confusableWithGroupIds.length,
    },
    prompt_markdown: `Connections Wall — Group the 4 tiles for: ${group.connectionTitle}`,
    diagram_spec: null,
    answer_spec: {
      check_mode: "algebraic",
      expected_latex: group.tiles.map((t) => t.text).join(" | "),
    },
    worked_solution_steps: [],
    faded_step_indices: [],
    distractors_json: [],
    hint_principle: group.linkHint,
    source: "seed",
    status: "verified_auto",
  };
}
