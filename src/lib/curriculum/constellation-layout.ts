import type { DemoTopic } from "@/lib/demo-data";
import type { YearGroup } from "@/lib/types";

export type ConstellationOrientation = "horizontal" | "vertical";

export interface PositionedStar {
  topic: DemoTopic;
  x: number;
  y: number;
  shortLabel: string;
  strandIndex: number;
}

export interface YearZoneBox {
  year: YearGroup;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StrandBandMeta {
  strand: string;
  strandIndex: number;
  yCenter: number;
}

export interface ConstellationLayoutResult {
  orientation: ConstellationOrientation;
  width: number;
  height: number;
  stars: PositionedStar[];
  zones: YearZoneBox[];
  strandBands: StrandBandMeta[];
}

/**
 * Generates a crisp, readable 2-4 word star caption so labels never crowd
 * the SVG sky, while the inspector panel always shows the full topic title.
 */
export function buildShortStarLabel(title: string): string {
  // Strip leading unit codes like "B1: ", "C5: ", "GCSE Biology 4.1: "
  let clean = title
    .replace(/^GCSE\s+(Biology|Chemistry|Physics|History|Geography|RS)\s*[\d.]*:?\s*/i, "")
    .replace(/^(B|C|P)\d+:\s*/i, "")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Keep concise before colon unless the prefix is a generic subject label (e.g. "Python")
  if (clean.includes(":")) {
    const [left, right] = clean.split(":").map((s) => s.trim());
    const genericPrefixes = new Set([
      "python",
      "capstone project",
      "how computers work",
    ]);
    if (genericPrefixes.has(left.toLowerCase()) && right) {
      const rightFirst = right.split(/[,&]/)[0].trim();
      clean =
        left.toLowerCase() === "python"
          ? `Python: ${rightFirst}`
          : rightFirst;
    } else {
      clean = left.length >= 6 && left.length <= 22 ? left : right || left;
    }
  }

  const stripDangling = (s: string) =>
    s
      .replace(/[\s,&:;–—-]+$/g, "")
      .replace(/\s+(?:and|of|in|to|for|with|&)$/i, "")
      .replace(/[\s,&:;–—-]+$/g, "")
      .trim();

  if (clean.length <= 21) return stripDangling(clean);

  // Trim cleanly at word boundary and strip any trailing commas/ampersands
  const words = clean.split(" ");
  let out = "";
  for (const w of words) {
    const next = out ? `${out} ${w}` : w;
    if (next.length > 20) break;
    out = next;
  }
  return stripDangling(out || clean.slice(0, 20));
}

/**
 * Computes deterministic, non-overlapping star coordinates for any TGGS subject
 * in both horizontal (desktop/iPad: Y7 -> Y8 -> Y9) and vertical (phone: Y7 -> Y8 -> Y9) modes.
 */
export function computeConstellationLayout(
  topics: DemoTopic[],
  strands: string[],
  orientation: ConstellationOrientation
): ConstellationLayoutResult {
  const sorted = [...topics].sort((a, b) => a.order_index - b.order_index);
  const strandIndexMap = new Map<string, number>();
  strands.forEach((s, i) => strandIndexMap.set(s, i));

  const hasGcseY9 = sorted.some((t) => t.year_group === 9 && t.gcse_bridge);

  if (orientation === "horizontal") {
    return computeHorizontalLayout(sorted, strands, strandIndexMap, hasGcseY9);
  }
  return computeVerticalLayout(sorted, strands, strandIndexMap, hasGcseY9);
}

function computeHorizontalLayout(
  topics: DemoTopic[],
  strands: string[],
  strandIndexMap: Map<string, number>,
  hasGcseY9: boolean
): ConstellationLayoutResult {
  const padX = 18;
  const zoneGap = 16;
  const topHeader = 58;
  const bottomLegend = 48;

  // Determine how many topics sit in each (strand, year) cell so we allocate plenty of height & width
  const cellCounts = new Map<string, number>();
  const yearMaxPerStrand: Record<YearGroup, number> = { 7: 1, 8: 1, 9: 1 };

  for (const t of topics) {
    const key = `${t.strand}::${t.year_group}`;
    const c = (cellCounts.get(key) ?? 0) + 1;
    cellCounts.set(key, c);
    if (c > yearMaxPerStrand[t.year_group]) {
      yearMaxPerStrand[t.year_group] = c;
    }
  }

  // Each zone width adapts cleanly to the densest strand in that year
  const zoneWidth = (y: YearGroup) => {
    const maxInCell = yearMaxPerStrand[y];
    if (maxInCell >= 3) return 460;
    if (maxInCell === 2) return 400;
    return 360;
  };

  const w7 = zoneWidth(7);
  const w8 = zoneWidth(8);
  const w9 = zoneWidth(9);
  const width = padX * 2 + w7 + w8 + w9 + zoneGap * 2;

  // Per-strand band height: taller when a strand has >= 3 topics in any single year so we can stagger two sub-rows
  const bandHeights = strands.map((strand) => {
    const maxInStrand = Math.max(
      cellCounts.get(`${strand}::7`) ?? 0,
      cellCounts.get(`${strand}::8`) ?? 0,
      cellCounts.get(`${strand}::9`) ?? 0
    );
    if (maxInStrand >= 3) return 174;
    if (maxInStrand === 2) return 138;
    return 118;
  });

  const totalBandsHeight = bandHeights.reduce((acc, h) => acc + h, 0);
  const height = Math.max(420, topHeader + totalBandsHeight + bottomLegend);

  // Compute y-origin and y-center of each strand band
  const bandTops: number[] = [];
  const strandBands: StrandBandMeta[] = [];
  let cursorY = topHeader;
  strands.forEach((strand, idx) => {
    bandTops.push(cursorY);
    strandBands.push({
      strand,
      strandIndex: idx,
      yCenter: cursorY + bandHeights[idx] / 2,
    });
    cursorY += bandHeights[idx];
  });

  const x7 = padX;
  const x8 = x7 + w7 + zoneGap;
  const x9 = x8 + w8 + zoneGap;

  const zoneMap: Record<YearGroup, { x: number; w: number }> = {
    7: { x: x7, w: w7 },
    8: { x: x8, w: w8 },
    9: { x: x9, w: w9 },
  };

  const zones: YearZoneBox[] = [
    {
      year: 7,
      title: "YEAR 7",
      subtitle: "Unverified / Foundations",
      x: x7,
      y: 14,
      width: w7,
      height: height - bottomLegend - 10,
    },
    {
      year: 8,
      title: "YEAR 8",
      subtitle: "Current Year",
      x: x8,
      y: 14,
      width: w8,
      height: height - bottomLegend - 10,
    },
    {
      year: 9,
      title: "YEAR 9",
      subtitle: hasGcseY9 ? "Fog of War · GCSE Start" : "Fog of War",
      x: x9,
      y: 14,
      width: w9,
      height: height - bottomLegend - 10,
    },
  ];

  // Position topics inside each (strand, year) cell with organic constellation wave + zero overlap
  const stars: PositionedStar[] = [];
  const grouped = new Map<string, DemoTopic[]>();

  for (const t of topics) {
    const key = `${t.strand}::${t.year_group}`;
    const list = grouped.get(key) ?? [];
    list.push(t);
    grouped.set(key, list);
  }

  for (const [key, cellTopics] of grouped.entries()) {
    const [strand, yearStr] = key.split("::");
    const year = Number(yearStr) as YearGroup;
    const strandIdx = strandIndexMap.get(strand) ?? 0;
    const { x: zx, w: zw } = zoneMap[year];
    const bandTop = bandTops[strandIdx] ?? topHeader;
    const bandH = bandHeights[strandIdx] ?? 108;
    const bandCenterY = bandTop + bandH / 2;

    const innerPad = 84;
    const usableW = Math.max(96, zw - innerPad * 2);
    const n = cellTopics.length;

    cellTopics.forEach((topic, i) => {
      let x: number;
      let y: number;

      if (n === 1) {
        // Gentle deterministic offset so vertical columns feel like natural constellations
        const driftX = (((strandIdx * 37 + year * 19) % 3) - 1) * 20;
        const driftY = (((strandIdx * 23 + year * 11) % 3) - 1) * 11;
        x = zx + zw / 2 + driftX;
        y = bandCenterY + driftY;
      } else if (n === 2) {
        const frac = i === 0 ? 0.16 : 0.84;
        x = zx + innerPad + usableW * frac;
        // Opposite vertical stagger gives labels ample horizontal & vertical clearance
        const dir = (strandIdx + year) % 2 === 0 ? 1 : -1;
        y = bandCenterY + (i === 0 ? -22 : 22) * dir;
      } else {
        // 3 or 4 topics in a single cell: stagger into 2 clean sub-rows (top/bottom)
        const frac = n === 1 ? 0.5 : i / (n - 1);
        x = zx + innerPad + usableW * frac;
        const rowSign = i % 2 === 0 ? -1 : 1;
        y = bandCenterY + rowSign * 36;
      }

      stars.push({
        topic,
        x: Math.round(x),
        y: Math.round(y),
        shortLabel: buildShortStarLabel(topic.title),
        strandIndex: strandIdx,
      });
    });
  }

  return {
    orientation: "horizontal",
    width,
    height,
    stars,
    zones,
    strandBands,
  };
}

function computeVerticalLayout(
  topics: DemoTopic[],
  strands: string[],
  strandIndexMap: Map<string, number>,
  hasGcseY9: boolean
): ConstellationLayoutResult {
  const width = 440;
  const padX = 14;
  const zoneGap = 18;
  const rowStep = 94;
  const zoneHeaderH = 44;
  const zoneBottomPad = 24;

  const years: YearGroup[] = [7, 8, 9];
  const stars: PositionedStar[] = [];
  const zones: YearZoneBox[] = [];

  let cursorY = 14;

  for (const year of years) {
    const yearTopics = topics.filter((t) => t.year_group === year);
    const cols = yearTopics.length <= 2 ? Math.max(1, yearTopics.length) : 2;
    const rows = Math.max(1, Math.ceil(yearTopics.length / cols));
    const zoneH = zoneHeaderH + rows * rowStep + zoneBottomPad;

    zones.push({
      year,
      title: `YEAR ${year}`,
      subtitle:
        year === 7
          ? "Unverified / Foundations"
          : year === 8
            ? "Current Year"
            : hasGcseY9
              ? "Fog of War · GCSE Start"
              : "Fog of War",
      x: padX,
      y: cursorY,
      width: width - padX * 2,
      height: zoneH,
    });

    yearTopics.forEach((topic, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const itemsInThisRow = Math.min(cols, yearTopics.length - r * cols);
      const strandIdx = strandIndexMap.get(topic.strand) ?? 0;

      let x: number;
      if (itemsInThisRow === 1) {
        x = width / 2 + (r % 2 === 0 ? -18 : 18);
      } else {
        // 2 columns with subtle organic constellation sway
        const baseX = c === 0 ? width * 0.28 : width * 0.72;
        const sway = (r % 2 === 0 ? -10 : 10) * (c === 0 ? 1 : -1);
        x = baseX + sway;
      }

      const y =
        cursorY +
        zoneHeaderH +
        34 +
        r * rowStep +
        (itemsInThisRow === 2 ? (c === 0 ? -8 : 10) : 0);

      stars.push({
        topic,
        x: Math.round(x),
        y: Math.round(y),
        shortLabel: buildShortStarLabel(topic.title),
        strandIndex: strandIdx,
      });
    });

    cursorY += zoneH + zoneGap;
  }

  return {
    orientation: "vertical",
    width,
    height: cursorY + 34,
    stars,
    zones,
    strandBands: strands.map((strand, idx) => ({
      strand,
      strandIndex: idx,
      yCenter: 0,
    })),
  };
}
