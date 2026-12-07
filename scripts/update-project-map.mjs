#!/usr/bin/env node
/**
 * Keystage Living Project Map Generator
 * -------------------------------------
 * Scans the live Keystage repository (curriculum JSONs, TEMPLATE_REGISTRY,
 * React components, API routes, core lib modules, Supabase schema/RLS,
 * Vitest suites, and git history), merges with `docs/project-map.manifest.json`,
 * updates `docs/project-map.history.json`, writes `docs/project-map.snapshot.json`,
 * and builds the self-contained interactive `docs/project-map.html`.
 *
 * Usage:
 *   node scripts/update-project-map.mjs              # Fast refresh (<1s)
 *   node scripts/update-project-map.mjs --run-tests  # Also run Vitest & record live pass counts
 */

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const MANIFEST_PATH = path.join(ROOT, "docs", "project-map.manifest.json");
const HISTORY_PATH = path.join(ROOT, "docs", "project-map.history.json");
const SNAPSHOT_PATH = path.join(ROOT, "docs", "project-map.snapshot.json");
const HTML_OUT_PATH = path.join(ROOT, "docs", "project-map.html");

const RUN_TESTS = process.argv.includes("--run-tests");

// ---------------------------------------------------------------------------
// Filesystem & Git helpers
// ---------------------------------------------------------------------------

function toPosix(p) {
  return p.split(path.sep).join("/");
}

function relPath(absPath) {
  return toPosix(path.relative(ROOT, absPath));
}

function walkFiles(dir, predicate = () => true) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, predicate));
    } else if (predicate(full, entry.name)) {
      results.push(full);
    }
  }
  return results.sort();
}

function countLines(absPath) {
  try {
    const content = fs.readFileSync(absPath, "utf8");
    return content.split(/\r?\n/).length;
  } catch {
    return 0;
  }
}

function runGit(cmd) {
  try {
    return execSync(cmd, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

// ---------------------------------------------------------------------------
// Live Codebase Introspection
// ---------------------------------------------------------------------------

function scanTemplates() {
  const tplPath = path.join(ROOT, "src", "lib", "math", "templates.ts");
  if (!fs.existsSync(tplPath)) return { ids: [], lines: 0 };
  const src = fs.readFileSync(tplPath, "utf8");
  const ids = [...src.matchAll(/^\s+"([a-z0-9-]+)":\s*\(/gm)].map((m) => m[1]);
  return { ids, lines: src.split(/\r?\n/).length };
}

function scanCurriculum(templateSet) {
  const dir = path.join(ROOT, "src", "data", "curriculum");
  if (!fs.existsSync(dir)) return [];
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const subjects = [];
  for (const file of files) {
    const full = path.join(dir, file);
    const data = JSON.parse(fs.readFileSync(full, "utf8"));
    const topics = (data.topics || []).map((t) => {
      const matchedTemplates = (t.skills || [])
        .map((s) => s.template_id)
        .filter((id) => id && templateSet.has(id));
      return {
        slug: t.slug,
        title: t.title,
        yearGroup: t.year_group,
        term: t.school_term,
        strand: t.strand || "",
        orderIndex: t.order_index ?? 0,
        hasLiveGenerator: matchedTemplates.length > 0,
        templateIds: [...new Set(matchedTemplates)],
        principlesCount: (t.principles || []).length,
        skillsCount: (t.skills || []).length,
        referenceMaterialsCount: (t.reference_materials || []).length,
      };
    });

    const liveTopics = topics.filter((t) => t.hasLiveGenerator).length;
    const byYear = {
      7: topics.filter((t) => t.yearGroup === 7).length,
      8: topics.filter((t) => t.yearGroup === 8).length,
      9: topics.filter((t) => t.yearGroup === 9).length,
    };

    const slug = data.subject?.slug || file.replace(/\.json$/, "");
    const generatorApplicable = ["ks3-maths", "ks3-science", "ks3-computing"].includes(slug);

    subjects.push({
      slug,
      name: data.subject?.name || slug,
      shortName: data.subject?.short_name || data.subject?.name || slug,
      treeLayoutType: data.subject?.tree_layout_type || "prerequisite_tree",
      file: relPath(full),
      generatorApplicable,
      totalTopics: topics.length,
      liveTopics,
      generatorPct: topics.length > 0 ? Math.round((liveTopics / topics.length) * 100) : 0,
      principlesCount: topics.reduce((a, t) => a + t.principlesCount, 0),
      skillsCount: topics.reduce((a, t) => a + t.skillsCount, 0),
      referenceMaterialsCount: topics.reduce((a, t) => a + t.referenceMaterialsCount, 0),
      byYear,
      topics,
    });
  }

  // Preferred display order: Maths, Science, Computing, English, History, Geography, RPE
  const order = [
    "ks3-maths",
    "ks3-science",
    "ks3-computing",
    "ks3-english",
    "ks3-history",
    "ks3-geography",
    "ks3-rpe",
  ];
  subjects.sort((a, b) => {
    const ia = order.indexOf(a.slug);
    const ib = order.indexOf(b.slug);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  return subjects;
}

function scanApiRoutes() {
  const appDir = path.join(ROOT, "src", "app");
  const files = walkFiles(appDir, (_, name) => name === "route.ts");
  return files.map((abs) => {
    const rel = relPath(abs);
    const route =
      "/" +
      rel
        .replace(/^src\/app\//, "")
        .replace(/\/route\.ts$/, "");
    const src = fs.readFileSync(abs, "utf8");
    const methods = [...src.matchAll(/export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)/g)].map(
      (m) => m[1]
    );
    return {
      route,
      methods: methods.length ? methods : ["HANDLER"],
      file: rel,
      lines: src.split(/\r?\n/).length,
    };
  });
}

function scanComponents() {
  const dir = path.join(ROOT, "src", "components");
  const files = walkFiles(dir, (_, name) => name.endsWith(".tsx"));
  return files.map((abs) => ({
    name: path.basename(abs, ".tsx"),
    file: relPath(abs),
    lines: countLines(abs),
  }));
}

function scanLibModules() {
  const dir = path.join(ROOT, "src", "lib");
  const files = walkFiles(dir, (_, name) => name.endsWith(".ts") && !name.endsWith(".test.ts"));
  return files.map((abs) => {
    const rel = relPath(abs);
    const parts = rel.split("/");
    const group = parts.length > 3 ? parts[2] : "core";
    return {
      name: path.basename(abs, ".ts"),
      group,
      file: rel,
      lines: countLines(abs),
    };
  });
}

function scanSupabase() {
  const schemaPath = path.join(ROOT, "supabase", "migrations", "0001_initial_schema.sql");
  const rlsPath = path.join(ROOT, "supabase", "migrations", "0002_rls_and_vault.sql");
  const seedDir = path.join(ROOT, "supabase", "seed");

  let tables = [];
  if (fs.existsSync(schemaPath)) {
    const sql = fs.readFileSync(schemaPath, "utf8");
    tables = [...sql.matchAll(/create\s+table\s+if\s+not\s+exists\s+public\.([a-z0-9_]+)/gi)].map(
      (m) => m[1]
    );
  }

  let rlsPolicies = 0;
  let vaultFunctions = 0;
  if (fs.existsSync(rlsPath)) {
    const sql = fs.readFileSync(rlsPath, "utf8");
    rlsPolicies = [...sql.matchAll(/create\s+policy/gi)].length;
    vaultFunctions = [...sql.matchAll(/create\s+or\s+replace\s+function/gi)].length;
  }

  const seeds = fs.existsSync(seedDir)
    ? fs
        .readdirSync(seedDir)
        .filter((f) => f.endsWith(".sql"))
        .map((f) => ({ file: `supabase/seed/${f}`, lines: countLines(path.join(seedDir, f)) }))
    : [];

  return { tables, rlsPolicies, vaultFunctions, seeds };
}

function scanTests(templateCount, subjectCount) {
  const testFiles = walkFiles(path.join(ROOT, "src"), (_, name) => name.endsWith(".test.ts"));

  // Optionally run Vitest live when --run-tests is passed
  let liveTestRun = null;
  if (RUN_TESTS) {
    try {
      const vitestMjs = path.join(ROOT, "node_modules", "vitest", "vitest.mjs");
      const raw = execSync(`node "${vitestMjs}" run --reporter=json`, {
        cwd: ROOT,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      const jsonStart = raw.indexOf("{");
      if (jsonStart !== -1) {
        const parsed = JSON.parse(raw.slice(jsonStart));
        const perFile = {};
        for (const tr of parsed.testResults || []) {
          const key = relPath(tr.name);
          const passed = (tr.assertionResults || []).filter((a) => a.status === "passed").length;
          const failed = (tr.assertionResults || []).filter((a) => a.status === "failed").length;
          perFile[key] = { passed, failed, total: (tr.assertionResults || []).length };
        }
        liveTestRun = {
          ranAt: new Date().toISOString(),
          numTotalTests: parsed.numTotalTests ?? 0,
          numPassedTests: parsed.numPassedTests ?? 0,
          numFailedTests: parsed.numFailedTests ?? 0,
          numTotalTestSuites: parsed.numTotalTestSuites ?? testFiles.length,
          success: Boolean(parsed.success),
          perFile,
        };
      }
    } catch {
      // Fall back to static scan below
    }
  } else if (fs.existsSync(SNAPSHOT_PATH)) {
    // Preserve previous live vitest run metadata if available
    try {
      const prev = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"));
      if (prev?.tests?.liveTestRun) {
        liveTestRun = prev.tests.liveTestRun;
      }
    } catch {
      // ignore
    }
  }

  const suites = testFiles.map((abs) => {
    const rel = relPath(abs);
    const src = fs.readFileSync(abs, "utf8");
    const staticCases = [...src.matchAll(/\b(?:it|test)\s*\(/g)].length;

    let estimatedCases = staticCases;
    if (liveTestRun?.perFile?.[rel]) {
      estimatedCases = liveTestRun.perFile[rel].total;
    } else if (rel.endsWith("templates.test.ts") && src.includes("for (const templateId of templateIds)")) {
      estimatedCases = staticCases - 1 + templateCount;
    } else if (
      rel.endsWith("constellation-layout.test.ts") &&
      src.includes("for (const syllabus of ALL_SUBJECT_SYLLABI)")
    ) {
      estimatedCases = staticCases - 1 + subjectCount * 2;
    } else if (
      rel.endsWith("curriculum.test.ts") &&
      src.includes("for (const syllabus of ALL_SUBJECT_SYLLABI)")
    ) {
      estimatedCases = staticCases - 1 + subjectCount;
    }

    return {
      name: path.basename(abs),
      file: rel,
      cases: estimatedCases,
      passed: liveTestRun?.perFile?.[rel]?.passed ?? null,
      failed: liveTestRun?.perFile?.[rel]?.failed ?? null,
    };
  });

  const totalCases = suites.reduce((a, s) => a + s.cases, 0);

  return {
    suiteCount: suites.length,
    totalCases,
    liveTestRun,
    suites,
  };
}

function scanGit() {
  const branch = runGit("git rev-parse --abbrev-ref HEAD") || "main";
  const headShort = runGit("git rev-parse --short HEAD") || "unknown";
  const logRaw = runGit('git log -n 12 --pretty=format:%h%x1f%ad%x1f%s --date=short');
  const commits = logRaw
    ? logRaw.split(/\r?\n/).map((line) => {
        const [hash, date, subject] = line.split("\x1f");
        return { hash, date, subject };
      })
    : [];

  const statusRaw = runGit("git status --short");
  const dirtyFiles = statusRaw
    ? statusRaw
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => ({
          code: line.slice(0, 2).trim() || "M",
          file: line.slice(3).trim(),
        }))
    : [];

  return { branch, headShort, commits, dirtyFiles };
}

// ---------------------------------------------------------------------------
// Milestone Progress Computation
// ---------------------------------------------------------------------------

function computeMilestones(manifest, subjectsBySlug) {
  const milestones = manifest.milestones.map((m) => {
    const subtasks = Array.isArray(m.subtasks) ? m.subtasks : [];
    const doneSubtasks = subtasks.filter((s) => s.done).length;
    let progress = 0;
    let liveMetricLabel = null;
    let computedStatus = m.status;

    if (m.autoMetric && m.autoMetric.startsWith("subjectCoverage:")) {
      const slug = m.autoMetric.split(":")[1];
      const subj = subjectsBySlug.get(slug);
      if (subj) {
        progress = subj.generatorPct;
        liveMetricLabel = `${subj.liveTopics}/${subj.totalTopics} live verified topics`;
        if (subj.liveTopics >= subj.totalTopics && subj.totalTopics > 0) {
          computedStatus = "done";
        } else if (subj.liveTopics > 0) {
          computedStatus = "in_progress";
        } else {
          computedStatus = "planned";
        }
      }
    } else if (typeof m.progressOverride === "number") {
      progress = Math.max(0, Math.min(100, Math.round(m.progressOverride)));
    } else if (subtasks.length > 0) {
      progress = Math.round((doneSubtasks / subtasks.length) * 100);
    } else {
      progress = m.status === "done" ? 100 : m.status === "in_progress" ? 50 : 0;
    }

    // Check which referenced files currently exist
    const files = (m.files || []).map((f) => ({
      path: f,
      exists: fs.existsSync(path.join(ROOT, f)),
    }));

    return {
      ...m,
      status: computedStatus,
      progress,
      liveMetricLabel,
      doneSubtasks,
      totalSubtasks: subtasks.length,
      files,
    };
  });

  // Compute weighted phase summaries
  const phases = manifest.phases.map((p) => {
    const items = milestones.filter((m) => m.phase === p.id);
    const totalWeight = items.reduce((a, m) => a + (m.weight || 1), 0) || 1;
    const weightedSum = items.reduce((a, m) => a + m.progress * (m.weight || 1), 0);
    const pct = Math.round(weightedSum / totalWeight);
    const doneCount = items.filter((m) => m.status === "done").length;
    const inProgressCount = items.filter((m) => m.status === "in_progress").length;
    const plannedCount = items.filter((m) => m.status === "planned").length;
    return {
      ...p,
      progress: pct,
      totalCount: items.length,
      doneCount,
      inProgressCount,
      plannedCount,
    };
  });

  const totalWeight = milestones.reduce((a, m) => a + (m.weight || 1), 0) || 1;
  const overallProgress = Math.round(
    milestones.reduce((a, m) => a + m.progress * (m.weight || 1), 0) / totalWeight
  );

  return { milestones, phases, overallProgress };
}

function updateHistory(overallProgress, phases, metrics, git) {
  let history = [];
  if (fs.existsSync(HISTORY_PATH)) {
    try {
      history = JSON.parse(fs.readFileSync(HISTORY_PATH, "utf8"));
    } catch {
      history = [];
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const entry = {
    date: today,
    timestamp: new Date().toISOString(),
    commit: git.headShort,
    overallProgress,
    pilotV1: phases.find((p) => p.id === "pilot-v1")?.progress ?? 0,
    phase2: phases.find((p) => p.id === "phase-2")?.progress ?? 0,
    launchFuture: phases.find((p) => p.id === "launch-future")?.progress ?? 0,
    generators: metrics.generatorCount,
    liveTopics: metrics.liveTopics,
    tests: metrics.testCases,
  };

  // Seed initial baseline checkpoints from git commits on first creation so the sparkline is immediately informative
  if (history.length === 0 && git.commits.length > 1) {
    const chronological = [...git.commits].reverse();
    const count = chronological.length;
    chronological.slice(0, -1).forEach((c, idx) => {
      const ratio = (idx + 1) / count;
      history.push({
        date: c.date,
        timestamp: `${c.date}T12:00:00.000Z`,
        commit: c.hash,
        label: c.subject,
        overallProgress: Math.max(18, Math.round(overallProgress * (0.38 + 0.56 * ratio))),
        pilotV1: Math.max(35, Math.round(entry.pilotV1 * (0.55 + 0.42 * ratio))),
        phase2: Math.max(5, Math.round(entry.phase2 * (0.1 + 0.85 * ratio))),
        launchFuture: Math.max(0, Math.round(entry.launchFuture * ratio * 0.8)),
        generators: Math.max(15, Math.round(metrics.generatorCount * (0.4 + 0.55 * ratio))),
        liveTopics: Math.max(20, Math.round(metrics.liveTopics * (0.45 + 0.5 * ratio))),
        tests: Math.max(40, Math.round(metrics.testCases * (0.45 + 0.5 * ratio))),
        estimated: true,
      });
    });
  }

  // Upsert entry for same date + commit, or append if progress/commit changed
  const last = history[history.length - 1];
  if (last && !last.estimated && last.date === entry.date && last.commit === entry.commit) {
    history[history.length - 1] = entry;
  } else {
    history.push(entry);
  }

  // Keep last 40 snapshots
  if (history.length > 40) {
    history = history.slice(-40);
  }

  fs.writeFileSync(HISTORY_PATH, JSON.stringify(history, null, 2) + "\n", "utf8");
  return history;
}

// ---------------------------------------------------------------------------
// Self-Contained Interactive HTML Renderer
// ---------------------------------------------------------------------------

function buildHtml(snapshot) {
  const safeJson = JSON.stringify(snapshot)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Keystage — Living Project Map &amp; Completion Tracker</title>
  <style>
    :root {
      --bg: #070b18;
      --bg-elev: #0f172a;
      --bg-card: rgba(15, 23, 42, 0.84);
      --bg-card-solid: #111c33;
      --bg-soft: rgba(30, 41, 59, 0.55);
      --border: rgba(148, 163, 184, 0.16);
      --border-strong: rgba(148, 163, 184, 0.3);
      --text: #f1f5f9;
      --text-muted: #94a3b8;
      --text-dim: #64748b;
      --accent: #6366f1;
      --accent-soft: rgba(99, 102, 241, 0.16);
      --emerald: #34d399;
      --emerald-soft: rgba(52, 211, 153, 0.14);
      --sky: #38bdf8;
      --sky-soft: rgba(56, 189, 248, 0.14);
      --amber: #fbbf24;
      --amber-soft: rgba(251, 191, 36, 0.14);
      --violet: #a78bfa;
      --violet-soft: rgba(167, 139, 250, 0.14);
      --rose: #fb7185;
      --rose-soft: rgba(251, 113, 133, 0.14);
      --shadow: 0 20px 50px rgba(2, 6, 23, 0.45);
      --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, "Helvetica Neue", Arial, sans-serif;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
    }

    html[data-theme="light"] {
      --bg: #f4f6fb;
      --bg-elev: #ffffff;
      --bg-card: rgba(255, 255, 255, 0.92);
      --bg-card-solid: #ffffff;
      --bg-soft: #f1f5f9;
      --border: rgba(15, 23, 42, 0.1);
      --border-strong: rgba(15, 23, 42, 0.22);
      --text: #0f172a;
      --text-muted: #475569;
      --text-dim: #64748b;
      --accent: #4f46e5;
      --accent-soft: rgba(79, 70, 229, 0.1);
      --emerald: #059669;
      --emerald-soft: rgba(5, 150, 105, 0.12);
      --sky: #0284c7;
      --sky-soft: rgba(2, 132, 199, 0.12);
      --amber: #d97706;
      --amber-soft: rgba(217, 119, 6, 0.13);
      --violet: #7c3aed;
      --violet-soft: rgba(124, 58, 237, 0.12);
      --rose: #e11d48;
      --rose-soft: rgba(225, 29, 72, 0.12);
      --shadow: 0 14px 34px rgba(15, 23, 42, 0.08);
    }

    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      font-family: var(--font-sans);
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      min-height: 100vh;
      background-image:
        radial-gradient(ellipse 80% 50% at 15% -10%, rgba(99, 102, 241, 0.18), transparent 60%),
        radial-gradient(ellipse 70% 45% at 85% 0%, rgba(56, 189, 248, 0.14), transparent 55%);
    }
    html[data-theme="light"] body {
      background-image:
        radial-gradient(ellipse 80% 50% at 15% -10%, rgba(99, 102, 241, 0.08), transparent 60%),
        radial-gradient(ellipse 70% 45% at 85% 0%, rgba(56, 189, 248, 0.08), transparent 55%);
    }

    a { color: var(--sky); text-decoration: none; }
    a:hover { text-decoration: underline; }
    code { font-family: var(--font-mono); font-size: 0.85em; }

    .container {
      max-width: 1460px;
      margin: 0 auto;
      padding: 24px 24px 72px;
    }

    /* Header */
    .topbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 22px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .brand-icon {
      width: 44px;
      height: 44px;
      border-radius: 14px;
      background: linear-gradient(135deg, #6366f1 0%, #38bdf8 100%);
      display: grid;
      place-items: center;
      color: #fff;
      font-weight: 800;
      font-size: 20px;
      box-shadow: 0 10px 25px rgba(99, 102, 241, 0.35);
      flex-shrink: 0;
    }
    .brand h1 {
      margin: 0;
      font-size: 1.45rem;
      letter-spacing: -0.02em;
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .brand p {
      margin: 2px 0 0;
      font-size: 0.86rem;
      color: var(--text-muted);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      border: 1px solid var(--border);
      background: var(--bg-soft);
      color: var(--text-muted);
    }
    .badge-emerald { background: var(--emerald-soft); color: var(--emerald); border-color: rgba(52, 211, 153, 0.3); }
    .badge-sky { background: var(--sky-soft); color: var(--sky); border-color: rgba(56, 189, 248, 0.3); }
    .badge-amber { background: var(--amber-soft); color: var(--amber); border-color: rgba(251, 191, 36, 0.3); }
    .badge-violet { background: var(--violet-soft); color: var(--violet); border-color: rgba(167, 139, 250, 0.3); }
    .badge-rose { background: var(--rose-soft); color: var(--rose); border-color: rgba(251, 113, 133, 0.3); }

    .topbar-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 8px 13px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--text);
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.16s ease;
    }
    .btn:hover { border-color: var(--border-strong); transform: translateY(-1px); }
    .btn-active {
      background: var(--accent);
      border-color: var(--accent);
      color: #fff;
    }
    .pulse-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: var(--emerald);
      box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.65);
      animation: pulse 2.2s infinite;
    }
    @keyframes pulse {
      0% { box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.55); }
      70% { box-shadow: 0 0 0 7px rgba(52, 211, 153, 0); }
      100% { box-shadow: 0 0 0 0 rgba(52, 211, 153, 0); }
    }

    /* Card surface */
    .card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 18px;
      box-shadow: var(--shadow);
      backdrop-filter: blur(12px);
    }

    /* Hero Progress Section */
    .hero-grid {
      display: grid;
      grid-template-columns: 300px 1fr 290px;
      gap: 18px;
      margin-bottom: 18px;
    }
    @media (max-width: 1120px) {
      .hero-grid { grid-template-columns: 1fr; }
    }

    .overall-card {
      padding: 22px;
      display: flex;
      align-items: center;
      gap: 20px;
    }
    .ring-wrap {
      position: relative;
      width: 118px;
      height: 118px;
      flex-shrink: 0;
    }
    .ring-center {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .ring-pct {
      font-size: 1.75rem;
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1;
    }
    .ring-sub {
      font-size: 0.68rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--text-muted);
      margin-top: 4px;
    }
    .overall-meta h2 {
      margin: 0;
      font-size: 1.05rem;
    }
    .overall-meta p {
      margin: 5px 0 10px;
      font-size: 0.8rem;
      color: var(--text-muted);
    }
    .status-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    /* Phase Breakdown */
    .phases-card {
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 14px;
    }
    .phase-row {
      display: grid;
      grid-template-columns: 195px 1fr 56px;
      align-items: center;
      gap: 14px;
    }
    @media (max-width: 640px) {
      .phase-row { grid-template-columns: 1fr; gap: 6px; }
    }
    .phase-name {
      font-size: 0.85rem;
      font-weight: 700;
    }
    .phase-sub {
      font-size: 0.72rem;
      color: var(--text-muted);
    }
    .bar-track {
      height: 11px;
      border-radius: 999px;
      background: var(--bg-soft);
      overflow: hidden;
      border: 1px solid var(--border);
    }
    .bar-fill {
      height: 100%;
      border-radius: 999px;
      transition: width 0.7s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .phase-pct {
      text-align: right;
      font-family: var(--font-mono);
      font-size: 0.88rem;
      font-weight: 800;
    }

    /* Sparkline Card */
    .spark-card {
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .spark-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .spark-header h3 {
      margin: 0;
      font-size: 0.85rem;
      font-weight: 700;
    }
    .spark-note {
      font-size: 0.72rem;
      color: var(--text-muted);
      margin-top: 6px;
    }

    /* Telemetry Strip */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(8, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 24px;
    }
    @media (max-width: 1200px) { .kpi-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    @media (max-width: 640px) { .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .kpi {
      padding: 13px 14px;
      border-radius: 14px;
      background: var(--bg-card);
      border: 1px solid var(--border);
    }
    .kpi-label {
      font-size: 0.69rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
    }
    .kpi-val {
      font-size: 1.32rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin-top: 3px;
      font-family: var(--font-mono);
    }
    .kpi-sub {
      font-size: 0.7rem;
      color: var(--text-dim);
      margin-top: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Section Header */
    .section-head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 12px;
      margin: 28px 0 14px;
    }
    .section-head h2 {
      margin: 0;
      font-size: 1.15rem;
      letter-spacing: -0.015em;
    }
    .section-head p {
      margin: 3px 0 0;
      font-size: 0.82rem;
      color: var(--text-muted);
    }

    /* Interactive Project Map Graph + Inspector */
    .map-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 370px;
      gap: 18px;
      align-items: stretch;
    }
    @media (max-width: 1180px) {
      .map-layout { grid-template-columns: 1fr; }
    }
    .map-stage {
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      overflow: hidden;
    }
    .map-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      font-size: 0.74rem;
      color: var(--text-muted);
    }
    .legend-item {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .dot { width: 9px; height: 9px; border-radius: 999px; display: inline-block; }

    .svg-viewport {
      width: 100%;
      overflow-x: auto;
      border-radius: 14px;
      border: 1px solid var(--border);
      background:
        radial-gradient(circle at 20% 20%, rgba(99, 102, 241, 0.14), transparent 45%),
        radial-gradient(circle at 80% 75%, rgba(56, 189, 248, 0.12), transparent 45%),
        linear-gradient(180deg, rgba(6, 10, 24, 0.92), rgba(11, 18, 36, 0.95));
      position: relative;
    }
    html[data-theme="light"] .svg-viewport {
      background:
        radial-gradient(circle at 20% 20%, rgba(99, 102, 241, 0.07), transparent 45%),
        radial-gradient(circle at 80% 75%, rgba(14, 165, 233, 0.07), transparent 45%),
        linear-gradient(180deg, #f8fafc, #eef2ff);
    }

    svg#project-graph {
      display: block;
      width: 100%;
      min-width: 960px;
      height: auto;
      user-select: none;
    }
    .graph-node { cursor: pointer; transition: opacity 0.18s ease; }
    .graph-node:hover .node-card { filter: brightness(1.1); }
    .graph-edge { fill: none; transition: stroke 0.18s ease, opacity 0.18s ease, stroke-width 0.18s ease; }

    /* Inspector Panel */
    .inspector {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      max-height: 620px;
      overflow-y: auto;
    }
    .inspector-title {
      margin: 0;
      font-size: 1.05rem;
      line-height: 1.3;
    }
    .inspector-notes {
      margin: 0;
      font-size: 0.82rem;
      color: var(--text-muted);
    }
    .subtask-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .subtask-item {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      font-size: 0.79rem;
      padding: 7px 10px;
      border-radius: 10px;
      background: var(--bg-soft);
      border: 1px solid var(--border);
    }
    .subtask-check {
      width: 17px;
      height: 17px;
      border-radius: 5px;
      display: grid;
      place-items: center;
      font-size: 11px;
      font-weight: 800;
      flex-shrink: 0;
      margin-top: 1px;
    }
    .subtask-check.done {
      background: var(--emerald-soft);
      color: var(--emerald);
      border: 1px solid rgba(52, 211, 153, 0.4);
    }
    .subtask-check.todo {
      background: transparent;
      color: var(--text-dim);
      border: 1px dashed var(--border-strong);
    }

    .chip-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 9px;
      border-radius: 8px;
      background: var(--bg-soft);
      border: 1px solid var(--border);
      font-size: 0.72rem;
      font-family: var(--font-mono);
      color: var(--text);
      cursor: pointer;
    }
    .chip:hover { border-color: var(--sky); color: var(--sky); }
    .mini-label {
      font-size: 0.68rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: var(--text-dim);
      margin-bottom: 6px;
    }

    /* Curriculum 7-Subject Matrix */
    .subjects-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 14px;
    }
    .subject-card {
      padding: 16px 18px;
      cursor: pointer;
      transition: transform 0.16s ease, border-color 0.16s ease;
    }
    .subject-card:hover {
      transform: translateY(-2px);
      border-color: var(--border-strong);
    }
    .subject-card.selected {
      border-color: var(--sky);
      box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.25), var(--shadow);
    }
    .subject-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
    }
    .subject-top h3 {
      margin: 0;
      font-size: 0.96rem;
    }
    .subject-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 0.73rem;
      color: var(--text-muted);
      margin-top: 10px;
    }

    .topic-drawer {
      margin-top: 14px;
      padding: 18px 20px;
    }
    .year-columns {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
      margin-top: 14px;
    }
    @media (max-width: 900px) { .year-columns { grid-template-columns: 1fr; } }
    .year-col {
      background: var(--bg-soft);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .topic-pill {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 10px;
      border-radius: 9px;
      background: var(--bg-card-solid);
      border: 1px solid var(--border);
      font-size: 0.77rem;
    }

    /* Filterable Milestone Cards */
    .filter-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .search-input {
      padding: 8px 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--bg-card);
      color: var(--text);
      font-size: 0.82rem;
      min-width: 220px;
      outline: none;
    }
    .search-input:focus { border-color: var(--sky); }

    .roadmap-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
      gap: 14px;
    }
    .milestone-card {
      padding: 17px 18px;
      display: flex;
      flex-direction: column;
      gap: 11px;
    }
    .milestone-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }
    .milestone-head h3 {
      margin: 0;
      font-size: 0.95rem;
    }

    /* Architecture & Git Grid */
    .bottom-grid {
      display: grid;
      grid-template-columns: 1.45fr 1fr;
      gap: 18px;
      margin-top: 28px;
    }
    @media (max-width: 1040px) { .bottom-grid { grid-template-columns: 1fr; } }

    .arch-card, .git-card {
      padding: 18px 20px;
    }
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 12px 0 14px;
    }
    .inv-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 8px;
      max-height: 360px;
      overflow-y: auto;
      padding-right: 4px;
    }
    .inv-item {
      padding: 9px 11px;
      border-radius: 10px;
      background: var(--bg-soft);
      border: 1px solid var(--border);
      font-size: 0.77rem;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .inv-item strong {
      font-family: var(--font-mono);
      font-size: 0.78rem;
      word-break: break-word;
    }
    .inv-item span {
      font-size: 0.7rem;
      color: var(--text-muted);
    }

    .commit-list {
      display: flex;
      flex-direction: column;
      gap: 9px;
      margin-top: 12px;
      max-height: 360px;
      overflow-y: auto;
    }
    .commit-row {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      padding: 9px 11px;
      border-radius: 10px;
      background: var(--bg-soft);
      border: 1px solid var(--border);
      font-size: 0.79rem;
    }
    .commit-hash {
      font-family: var(--font-mono);
      font-weight: 700;
      color: var(--sky);
      flex-shrink: 0;
    }
    .commit-date {
      font-size: 0.7rem;
      color: var(--text-dim);
      margin-top: 2px;
    }

    .dirty-banner {
      margin-top: 12px;
      padding: 10px 12px;
      border-radius: 12px;
      background: var(--amber-soft);
      border: 1px solid rgba(251, 191, 36, 0.35);
      font-size: 0.78rem;
    }
    .footer {
      margin-top: 34px;
      padding-top: 18px;
      border-top: 1px solid var(--border);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
      font-size: 0.77rem;
      color: var(--text-muted);
    }
  </style>
</head>
<body>
  <div class="container" id="app"></div>

  <script id="project-map-data" type="application/json">${safeJson}</script>
  <script>
    (function () {
      const DATA = JSON.parse(document.getElementById("project-map-data").textContent);

      // Theme persistence
      const savedTheme = localStorage.getItem("keystage-project-map-theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        document.documentElement.setAttribute("data-theme", savedTheme);
      }

      const STATUS_META = {
        done: { label: "Done", color: "#34d399", badge: "badge-emerald" },
        in_progress: { label: "In Progress", color: "#38bdf8", badge: "badge-sky" },
        planned: { label: "Planned", color: "#a78bfa", badge: "badge-violet" },
        blocked: { label: "Blocked", color: "#fb7185", badge: "badge-rose" },
      };

      const state = {
        selectedMilestoneId:
          (DATA.milestones.find((m) => m.status === "in_progress") || DATA.milestones[0]).id,
        hoveredMilestoneId: null,
        mapStatusFilter: "all",
        roadmapStatusFilter: "all",
        roadmapPhaseFilter: "all",
        roadmapSearch: "",
        selectedSubjectSlug: "ks3-science",
        archTab: "api",
      };

      function esc(str) {
        return String(str ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
      }

      function fileHref(rel) {
        const root = (DATA.project.repoRoot || "").replace(/\\\\/g, "/").replace(/\\/$/, "");
        return "file:///" + root + "/" + rel;
      }

      function formatTimestamp(iso) {
        try {
          const d = new Date(iso);
          return d.toLocaleString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });
        } catch {
          return iso;
        }
      }

      function getDependents(id) {
        return DATA.milestones.filter((m) => (m.dependsOn || []).includes(id)).map((m) => m.id);
      }

      function renderSparkline() {
        const pts = DATA.history || [];
        if (pts.length < 2) {
          return '<div class="spark-note">Run <code>pnpm map:update</code> after builds to plot velocity over time.</div>';
        }
        const W = 250, H = 76, padX = 8, padY = 10;
        const maxY = 100, minY = 0;
        const coords = pts.map((p, i) => {
          const x = padX + (i / (pts.length - 1)) * (W - padX * 2);
          const y = H - padY - ((p.overallProgress - minY) / (maxY - minY)) * (H - padY * 2);
          return [x, y, p];
        });
        const linePath = coords.map((c, i) => (i === 0 ? "M" : "L") + c[0].toFixed(1) + "," + c[1].toFixed(1)).join(" ");
        const areaPath =
          linePath +
          " L" + coords[coords.length - 1][0].toFixed(1) + "," + (H - padY) +
          " L" + coords[0][0].toFixed(1) + "," + (H - padY) + " Z";
        const last = coords[coords.length - 1];
        const first = coords[0];
        const delta = last[2].overallProgress - first[2].overallProgress;

        return \`
          <svg viewBox="0 0 \${W} \${H}" width="100%" height="76" style="overflow:visible;margin-top:8px;">
            <defs>
              <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35" />
                <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.02" />
              </linearGradient>
            </defs>
            <line x1="\${padX}" y1="\${padY}" x2="\${W - padX}" y2="\${padY}" stroke="rgba(148,163,184,0.18)" stroke-dasharray="3 3" />
            <line x1="\${padX}" y1="\${H / 2}" x2="\${W - padX}" y2="\${H / 2}" stroke="rgba(148,163,184,0.14)" stroke-dasharray="3 3" />
            <path d="\${areaPath}" fill="url(#sparkFill)" />
            <path d="\${linePath}" fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
            \${coords
              .map(
                (c, i) =>
                  \`<circle cx="\${c[0].toFixed(1)}" cy="\${c[1].toFixed(1)}" r="\${i === coords.length - 1 ? 4.2 : 2.4}" fill="\${i === coords.length - 1 ? "#34d399" : "#38bdf8"}"><title>\${esc(c[2].date)} (\${esc(c[2].commit)}): \${c[2].overallProgress}%</title></circle>\`
              )
              .join("")}
          </svg>
          <div class="spark-note">
            <strong>+\${delta}%</strong> across \${pts.length} checkpoints &middot; Latest HEAD <code>\${esc(DATA.git.headShort)}</code>
          </div>
        \`;
      }

      function renderGraph() {
        const colW = 166;
        const rowH = 160;
        const nodeW = 142;
        const nodeH = 98;
        const padX = 26;
        const padY = 58;

        const maxCol = Math.max(...DATA.milestones.map((m) => m.column || 0), 7);
        const maxRow = Math.max(...DATA.milestones.map((m) => m.row || 0), 1);
        const W = padX * 2 + (maxCol + 1) * colW;
        const H = padY + (maxRow + 1) * rowH + 28;

        const pos = new Map();
        DATA.milestones.forEach((m) => {
          const x = padX + (m.column || 0) * colW;
          const y = padY + (m.row || 0) * rowH;
          pos.set(m.id, { x, y, cx: x + nodeW / 2, cy: y + nodeH / 2 });
        });

        const focusId = state.hoveredMilestoneId || state.selectedMilestoneId;
        const focusMilestone = DATA.milestones.find((m) => m.id === focusId);
        const upstreamSet = new Set(focusMilestone ? focusMilestone.dependsOn || [] : []);
        const downstreamSet = new Set(focusId ? getDependents(focusId) : []);

        // Phase background swimlanes computed dynamically from each phase's column span
        const bandColors = {
          "pilot-v1": { color: "rgba(52, 211, 153, 0.08)", stroke: "rgba(52, 211, 153, 0.28)", text: "#34d399" },
          "phase-2": { color: "rgba(56, 189, 248, 0.08)", stroke: "rgba(56, 189, 248, 0.28)", text: "#38bdf8" },
          "launch-future": { color: "rgba(167, 139, 250, 0.08)", stroke: "rgba(167, 139, 250, 0.28)", text: "#a78bfa" },
        };
        const bands = DATA.phases
          .map((ph) => {
            const cols = DATA.milestones.filter((m) => m.phase === ph.id).map((m) => m.column || 0);
            if (!cols.length) return null;
            const minC = Math.min(...cols);
            const maxC = Math.max(...cols);
            const pal = bandColors[ph.id] || bandColors["launch-future"];
            const x = padX + minC * colW - 10;
            const w = (maxC - minC) * colW + nodeW + 20;
            return { label: ph.name.toUpperCase(), x, w, ...pal };
          })
          .filter(Boolean);

        const edgesSvg = [];
        DATA.milestones.forEach((m) => {
          const to = pos.get(m.id);
          (m.dependsOn || []).forEach((depId) => {
            const from = pos.get(depId);
            if (!from || !to) return;
            const x1 = from.x + nodeW;
            const y1 = from.cy;
            const x2 = to.x;
            const y2 = to.cy;
            const dx = Math.max(38, Math.abs(x2 - x1) * 0.48);
            const d = \`M \${x1} \${y1} C \${x1 + dx} \${y1}, \${x2 - dx} \${y2}, \${x2 - 4} \${y2}\`;

            let stroke = "rgba(148, 163, 184, 0.28)";
            let width = 1.6;
            let opacity = 0.72;
            let marker = "url(#arrow-muted)";
            if (m.id === focusId) {
              stroke = "#38bdf8";
              width = 2.6;
              opacity = 1;
              marker = "url(#arrow-up)";
            } else if (depId === focusId) {
              stroke = "#a78bfa";
              width = 2.6;
              opacity = 1;
              marker = "url(#arrow-down)";
            } else if (focusId) {
              opacity = 0.22;
            }
            edgesSvg.push(\`<path class="graph-edge" d="\${d}" stroke="\${stroke}" stroke-width="\${width}" opacity="\${opacity}" marker-end="\${marker}" />\`);
          });
        });

        const nodesSvg = DATA.milestones
          .map((m) => {
            const p = pos.get(m.id);
            const meta = STATUS_META[m.status] || STATUS_META.planned;
            const isSelected = m.id === state.selectedMilestoneId;
            const isRelated = m.id === focusId || upstreamSet.has(m.id) || downstreamSet.has(m.id);
            const matchesFilter = state.mapStatusFilter === "all" || m.status === state.mapStatusFilter;
            const opacity = !matchesFilter ? 0.22 : focusId && !isRelated ? 0.52 : 1;

            const ringR = 14;
            const ringC = 2 * Math.PI * ringR;
            const ringOffset = ringC * (1 - m.progress / 100);

            // Wrap title cleanly into 2 lines max
            const words = m.title.split(" ");
            let line1 = "", line2 = "";
            for (const w of words) {
              if ((line1 + " " + w).trim().length <= 18) line1 = (line1 + " " + w).trim();
              else line2 = (line2 + " " + w).trim();
            }
            if (line2.length > 20) line2 = line2.slice(0, 19) + "…";

            const borderCol = isSelected
              ? "#f8fafc"
              : upstreamSet.has(m.id)
              ? "#38bdf8"
              : downstreamSet.has(m.id)
              ? "#a78bfa"
              : meta.color;

            return \`
              <g class="graph-node" data-node-id="\${esc(m.id)}" opacity="\${opacity}" transform="translate(\${p.x}, \${p.y})">
                <rect class="node-card" x="0" y="0" width="\${nodeW}" height="\${nodeH}" rx="13"
                  fill="var(--bg-card-solid)"
                  stroke="\${borderCol}"
                  stroke-width="\${isSelected ? 2.5 : 1.3}" />
                <rect x="0" y="0" width="\${nodeW}" height="4" rx="2" fill="\${meta.color}" opacity="0.85" />
                <g transform="translate(23, 30)">
                  <circle cx="0" cy="0" r="\${ringR}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="3.2" />
                  <circle cx="0" cy="0" r="\${ringR}" fill="none" stroke="\${meta.color}" stroke-width="3.2"
                    stroke-dasharray="\${ringC.toFixed(1)}" stroke-dashoffset="\${ringOffset.toFixed(1)}"
                    stroke-linecap="round" transform="rotate(-90)" />
                  <text x="0" y="3.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="var(--text)" font-family="var(--font-mono)">\${m.progress}%</text>
                </g>
                <text x="46" y="24" font-size="9" font-weight="700" fill="\${meta.color}" letter-spacing="0.04em">\${esc(meta.label.toUpperCase())}</text>
                <text x="46" y="38" font-size="9" fill="var(--text-muted)" font-family="var(--font-mono)">\${esc(m.prdSection || "")}</text>
                <text x="10" y="65" font-size="11" font-weight="700" fill="var(--text)">\${esc(line1)}</text>
                \${line2 ? \`<text x="10" y="80" font-size="11" font-weight="700" fill="var(--text)">\${esc(line2)}</text>\` : ""}
              </g>
            \`;
          })
          .join("");

        return \`
          <svg id="project-graph" viewBox="0 0 \${W} \${H}" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <marker id="arrow-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="rgba(148,163,184,0.45)" />
              </marker>
              <marker id="arrow-up" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
              </marker>
              <marker id="arrow-down" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#a78bfa" />
              </marker>
            </defs>
            \${bands
              .map(
                (b) => \`
                  <rect x="\${b.x}" y="12" width="\${b.w}" height="\${H - 22}" rx="14" fill="\${b.color}" stroke="\${b.stroke}" stroke-dasharray="4 4" />
                  <text x="\${b.x + 14}" y="34" font-size="10" font-weight="800" letter-spacing="0.09em" fill="\${b.text}">\${esc(b.label)}</text>
                \`
              )
              .join("")}
            <g>\${edgesSvg.join("")}</g>
            <g>\${nodesSvg}</g>
          </svg>
        \`;
      }

      function renderInspector() {
        const m = DATA.milestones.find((x) => x.id === state.selectedMilestoneId) || DATA.milestones[0];
        const meta = STATUS_META[m.status] || STATUS_META.planned;
        const phase = DATA.phases.find((p) => p.id === m.phase);
        const upstream = (m.dependsOn || [])
          .map((id) => DATA.milestones.find((x) => x.id === id))
          .filter(Boolean);
        const downstream = getDependents(m.id)
          .map((id) => DATA.milestones.find((x) => x.id === id))
          .filter(Boolean);

        return \`
          <div class="card inspector">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span class="badge \${meta.badge}">\${esc(meta.label)} &middot; \${m.progress}%</span>
              <span class="badge">\${esc(phase ? phase.shortName : m.phase)} &middot; PRD \${esc(m.prdSection)}</span>
            </div>
            <h3 class="inspector-title">\${esc(m.title)}</h3>
            <div>
              <div class="bar-track" style="height:9px;">
                <div class="bar-fill" style="width:\${m.progress}%;background:\${meta.color};"></div>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:0.73rem;color:var(--text-muted);margin-top:5px;">
                <span>\${m.liveMetricLabel ? esc(m.liveMetricLabel) : m.doneSubtasks + " / " + m.totalSubtasks + " deliverables done"}</span>
                <span>Weight: \${m.weight}</span>
              </div>
            </div>
            <p class="inspector-notes">\${esc(m.notes)}</p>

            <div>
              <div class="mini-label">Deliverables Checklist (\${m.doneSubtasks}/\${m.totalSubtasks})</div>
              <ul class="subtask-list">
                \${(m.subtasks || [])
                  .map(
                    (s) => \`
                      <li class="subtask-item">
                        <span class="subtask-check \${s.done ? "done" : "todo"}">\${s.done ? "✓" : "·"}</span>
                        <span style="\${s.done ? "" : "color:var(--text-muted);"}">\${esc(s.label)}</span>
                      </li>
                    \`
                  )
                  .join("")}
              </ul>
            </div>

            \${
              upstream.length || downstream.length
                ? \`
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                    <div>
                      <div class="mini-label">Prerequisites (\${upstream.length})</div>
                      <div class="chip-wrap">
                        \${
                          upstream.length
                            ? upstream
                                .map((u) => \`<button class="chip" data-jump-node="\${esc(u.id)}">← \${esc(u.title.split(" ")[0])}</button>\`)
                                .join("")
                            : '<span style="font-size:0.74rem;color:var(--text-dim);">Root milestone</span>'
                        }
                      </div>
                    </div>
                    <div>
                      <div class="mini-label">Unlocks (\${downstream.length})</div>
                      <div class="chip-wrap">
                        \${
                          downstream.length
                            ? downstream
                                .map((d) => \`<button class="chip" data-jump-node="\${esc(d.id)}">→ \${esc(d.title.split(" ")[0])}</button>\`)
                                .join("")
                            : '<span style="font-size:0.74rem;color:var(--text-dim);">Terminal goal</span>'
                        }
                      </div>
                    </div>
                  </div>
                \`
                : ""
            }

            <div>
              <div class="mini-label">Linked Codebase Files (\${(m.files || []).length})</div>
              <div class="chip-wrap">
                \${(m.files || [])
                  .map(
                    (f) =>
                      \`<a class="chip" href="\${esc(fileHref(f.path))}" title="\${esc(f.path)}">\${f.exists ? "●" : "○"} \${esc(f.path.split("/").slice(-1)[0])}</a>\`
                  )
                  .join("")}
              </div>
            </div>
          </div>
        \`;
      }

      function renderCurriculumSection() {
        const selected = DATA.subjects.find((s) => s.slug === state.selectedSubjectSlug) || DATA.subjects[0];

        const cards = DATA.subjects
          .map((s) => {
            const isSelected = selected && s.slug === selected.slug;
            const barPct = s.generatorApplicable ? s.generatorPct : 100;
            const barColor = s.generatorApplicable
              ? s.generatorPct === 100
                ? "#34d399"
                : "#38bdf8"
              : "#a78bfa";
            const statusText = s.generatorApplicable
              ? \`\${s.liveTopics}/\${s.totalTopics} Verified Generators (\${s.generatorPct}%)\`
              : \`Interactive Lab Ready (\${s.totalTopics} topics)\`;

            return \`
              <div class="card subject-card \${isSelected ? "selected" : ""}" data-subject-slug="\${esc(s.slug)}">
                <div class="subject-top">
                  <div>
                    <h3>\${esc(s.shortName)}</h3>
                    <div style="font-size:0.73rem;color:var(--text-muted);">\${esc(s.name)}</div>
                  </div>
                  <span class="badge \${s.generatorApplicable ? (s.generatorPct === 100 ? "badge-emerald" : "badge-sky") : "badge-violet"}">
                    \${s.totalTopics} topics
                  </span>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:0.74rem;margin-bottom:5px;">
                  <span>\${esc(statusText)}</span>
                  <span style="font-family:var(--font-mono);font-weight:700;">\${barPct}%</span>
                </div>
                <div class="bar-track" style="height:8px;">
                  <div class="bar-fill" style="width:\${barPct}%;background:\${barColor};"></div>
                </div>
                <div class="subject-meta">
                  <span>Y7: <strong>\${s.byYear[7]}</strong></span>
                  <span>Y8: <strong>\${s.byYear[8]}</strong></span>
                  <span>Y9: <strong>\${s.byYear[9]}</strong></span>
                  <span>&middot;</span>
                  <span>\${s.principlesCount} principles</span>
                  \${s.referenceMaterialsCount ? \`<span>&middot; \${s.referenceMaterialsCount} refs</span>\` : ""}
                </div>
              </div>
            \`;
          })
          .join("");

        const drawer = selected
          ? \`
            <div class="card topic-drawer">
              <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">
                <div>
                  <strong style="font-size:0.95rem;">\${esc(selected.name)} — Topic-Level Coverage</strong>
                  <div style="font-size:0.76rem;color:var(--text-muted);">
                    Source: <a href="\${esc(fileHref(selected.file))}"><code>\${esc(selected.file)}</code></a> &middot;
                    \${selected.liveTopics} generator-backed, \${selected.totalTopics - selected.liveTopics} Interactive Lab / Principles
                  </div>
                </div>
                <div style="display:flex;gap:8px;">
                  <span class="badge badge-emerald">● Verified Generator</span>
                  <span class="badge badge-violet">● Interactive Lab</span>
                </div>
              </div>
              <div class="year-columns">
                \${[7, 8, 9]
                  .map((yr) => {
                    const items = selected.topics.filter((t) => t.yearGroup === yr);
                    return \`
                      <div class="year-col">
                        <div style="display:flex;justify-content:space-between;font-size:0.78rem;font-weight:800;margin-bottom:4px;">
                          <span>Year \${yr}</span>
                          <span style="color:var(--text-muted);">\${items.length} topics</span>
                        </div>
                        \${items
                          .map(
                            (t) => \`
                              <div class="topic-pill">
                                <span title="\${esc(t.term)} • \${esc(t.strand)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">\${esc(t.title)}</span>
                                <span class="badge \${t.hasLiveGenerator ? "badge-emerald" : "badge-violet"}" style="padding:2px 7px;font-size:0.65rem;flex-shrink:0;">
                                  \${t.hasLiveGenerator ? "Live" : "Lab"}
                                </span>
                              </div>
                            \`
                          )
                          .join("")}
                      </div>
                    \`;
                  })
                  .join("")}
              </div>
            </div>
          \`
          : "";

        return \`
          <div class="subjects-grid">\${cards}</div>
          \${drawer}
        \`;
      }

      function renderRoadmap() {
        const q = state.roadmapSearch.trim().toLowerCase();
        const filtered = DATA.milestones.filter((m) => {
          if (state.roadmapStatusFilter !== "all" && m.status !== state.roadmapStatusFilter) return false;
          if (state.roadmapPhaseFilter !== "all" && m.phase !== state.roadmapPhaseFilter) return false;
          if (q) {
            const hay = (m.title + " " + m.notes + " " + m.prdSection + " " + (m.subtasks || []).map((s) => s.label).join(" ")).toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        if (!filtered.length) {
          return '<div class="card" style="padding:24px;text-align:center;color:var(--text-muted);">No milestones match the current filter.</div>';
        }

        return \`
          <div class="roadmap-grid">
            \${filtered
              .map((m) => {
                const meta = STATUS_META[m.status] || STATUS_META.planned;
                const phase = DATA.phases.find((p) => p.id === m.phase);
                return \`
                  <div class="card milestone-card">
                    <div class="milestone-head">
                      <div>
                        <h3>\${esc(m.title)}</h3>
                        <div style="font-size:0.73rem;color:var(--text-muted);margin-top:2px;">
                          \${esc(phase ? phase.shortName : m.phase)} &middot; PRD \${esc(m.prdSection)}
                        </div>
                      </div>
                      <span class="badge \${meta.badge}">\${esc(meta.label)}</span>
                    </div>
                    <div>
                      <div style="display:flex;justify-content:space-between;font-size:0.74rem;margin-bottom:4px;">
                        <span style="color:var(--text-muted);">\${m.liveMetricLabel ? esc(m.liveMetricLabel) : m.doneSubtasks + "/" + m.totalSubtasks + " deliverables"}</span>
                        <strong style="font-family:var(--font-mono);">\${m.progress}%</strong>
                      </div>
                      <div class="bar-track" style="height:8px;">
                        <div class="bar-fill" style="width:\${m.progress}%;background:\${meta.color};"></div>
                      </div>
                    </div>
                    <p style="margin:0;font-size:0.79rem;color:var(--text-muted);">\${esc(m.notes)}</p>
                    <ul class="subtask-list">
                      \${(m.subtasks || [])
                        .map(
                          (s) => \`
                            <li class="subtask-item" style="padding:5px 8px;font-size:0.75rem;">
                              <span class="subtask-check \${s.done ? "done" : "todo"}">\${s.done ? "✓" : "·"}</span>
                              <span style="\${s.done ? "" : "color:var(--text-muted);"}">\${esc(s.label)}</span>
                            </li>
                          \`
                        )
                        .join("")}
                    </ul>
                    <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;padding-top:6px;">
                      <span style="font-size:0.72rem;color:var(--text-dim);">\${(m.files || []).length} linked files</span>
                      <button class="btn" style="padding:5px 10px;font-size:0.73rem;" data-inspect-scroll="\${esc(m.id)}">Inspect on Map ↑</button>
                    </div>
                  </div>
                \`;
              })
              .join("")}
          </div>
        \`;
      }

      function renderArchitectureInventory() {
        const tabs = [
          { id: "api", label: \`API Routes (\${DATA.inventory.apiRoutes.length})\` },
          { id: "components", label: \`UI Components (\${DATA.inventory.components.length})\` },
          { id: "lib", label: \`Core Lib (\${DATA.inventory.libModules.length})\` },
          { id: "db", label: \`Supabase (\${DATA.inventory.supabase.tables.length} tables)\` },
          { id: "tests", label: \`Tests (\${DATA.tests.suiteCount} suites)\` },
        ];

        let itemsHtml = "";
        if (state.archTab === "api") {
          itemsHtml = DATA.inventory.apiRoutes
            .map(
              (r) => \`
                <a class="inv-item" href="\${esc(fileHref(r.file))}">
                  <strong>\${esc(r.route)}</strong>
                  <span>\${esc(r.methods.join(", "))} &middot; \${r.lines} lines</span>
                </a>
              \`
            )
            .join("");
        } else if (state.archTab === "components") {
          itemsHtml = DATA.inventory.components
            .map(
              (c) => \`
                <a class="inv-item" href="\${esc(fileHref(c.file))}">
                  <strong>\${esc(c.name)}.tsx</strong>
                  <span>\${c.lines} lines &middot; React Client UI</span>
                </a>
              \`
            )
            .join("");
        } else if (state.archTab === "lib") {
          itemsHtml = DATA.inventory.libModules
            .map(
              (l) => \`
                <a class="inv-item" href="\${esc(fileHref(l.file))}">
                  <strong>\${esc(l.group)}/\${esc(l.name)}.ts</strong>
                  <span>\${l.lines} lines</span>
                </a>
              \`
            )
            .join("");
        } else if (state.archTab === "db") {
          itemsHtml = DATA.inventory.supabase.tables
            .map(
              (t) => \`
                <a class="inv-item" href="\${esc(fileHref("supabase/migrations/0001_initial_schema.sql"))}">
                  <strong>public.\${esc(t)}</strong>
                  <span>Postgres table &middot; RLS protected</span>
                </a>
              \`
            )
            .join("");
        } else if (state.archTab === "tests") {
          itemsHtml = DATA.tests.suites
            .map(
              (t) => \`
                <a class="inv-item" href="\${esc(fileHref(t.file))}">
                  <strong>\${esc(t.name)}</strong>
                  <span>\${t.cases} test cases\${t.passed !== null ? " · " + t.passed + " passed" : ""}</span>
                </a>
              \`
            )
            .join("");
        }

        return \`
          <div class="card arch-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <strong style="font-size:0.98rem;">Live Codebase Architecture</strong>
                <div style="font-size:0.76rem;color:var(--text-muted);">Auto-scanned from the workspace on every map update</div>
              </div>
              <span class="badge badge-sky">\${DATA.inventory.supabase.rlsPolicies} RLS policies</span>
            </div>
            <div class="tabs">
              \${tabs
                .map(
                  (t) =>
                    \`<button class="btn \${state.archTab === t.id ? "btn-active" : ""}" style="padding:6px 11px;font-size:0.75rem;" data-arch-tab="\${t.id}">\${esc(t.label)}</button>\`
                )
                .join("")}
            </div>
            <div class="inv-list">\${itemsHtml}</div>
          </div>
        \`;
      }

      function renderGitPanel() {
        const dirty = DATA.git.dirtyFiles || [];
        return \`
          <div class="card git-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <strong style="font-size:0.98rem;">Recent Build Timeline</strong>
                <div style="font-size:0.76rem;color:var(--text-muted);">Branch <code>\${esc(DATA.git.branch)}</code> &middot; HEAD <code>\${esc(DATA.git.headShort)}</code></div>
              </div>
              <span class="badge \${dirty.length ? "badge-amber" : "badge-emerald"}">
                \${dirty.length ? dirty.length + " in-progress edits" : "Clean working tree"}
              </span>
            </div>

            \${
              dirty.length
                ? \`
                  <div class="dirty-banner">
                    <strong>Active Uncommitted Work (\${dirty.length} files):</strong>
                    <div style="margin-top:5px;display:flex;flex-wrap:wrap;gap:5px;">
                      \${dirty
                        .slice(0, 8)
                        .map((d) => \`<code>[\${esc(d.code)}] \${esc(d.file.split("/").slice(-1)[0])}</code>\`)
                        .join(" ")}
                      \${dirty.length > 8 ? \`<span>+\${dirty.length - 8} more</span>\` : ""}
                    </div>
                  </div>
                \`
                : ""
            }

            <div class="commit-list">
              \${(DATA.git.commits || [])
                .map(
                  (c) => \`
                    <div class="commit-row">
                      <span class="commit-hash">\${esc(c.hash)}</span>
                      <div>
                        <div>\${esc(c.subject)}</div>
                        <div class="commit-date">\${esc(c.date)}</div>
                      </div>
                    </div>
                  \`
                )
                .join("")}
            </div>
          </div>
        \`;
      }

      function render() {
        const overall = DATA.overallProgress;
        const R = 48;
        const C = 2 * Math.PI * R;
        const offset = C * (1 - overall / 100);

        const doneMilestones = DATA.milestones.filter((m) => m.status === "done").length;
        const activeMilestones = DATA.milestones.filter((m) => m.status === "in_progress").length;
        const plannedMilestones = DATA.milestones.filter((m) => m.status === "planned").length;
        const totalSubtasks = DATA.milestones.reduce((a, m) => a + m.totalSubtasks, 0);
        const doneSubtasks = DATA.milestones.reduce((a, m) => a + m.doneSubtasks, 0);

        const isDark = document.documentElement.getAttribute("data-theme") !== "light";

        document.getElementById("app").innerHTML = \`
          <header class="topbar">
            <div class="brand">
              <div class="brand-icon">K</div>
              <div>
                <h1>
                  \${esc(DATA.project.name)} Project Map
                  <span class="badge badge-emerald"><span class="pulse-dot"></span> Auto-Updated</span>
                  <span class="badge">PRD \${esc(DATA.project.prdVersion)}</span>
                </h1>
                <p>\${esc(DATA.project.subtitle)} &middot; Last generated <strong>\${esc(formatTimestamp(DATA.generatedAt))}</strong></p>
              </div>
            </div>
            <div class="topbar-actions">
              <a class="btn" href="\${esc(fileHref(DATA.project.prdFile))}">Read PRD</a>
              <button class="btn" id="toggle-theme">\${isDark ? "☀ Daylight Mode" : "☾ Observatory Mode"}</button>
              <button class="btn" id="reload-page">↻ Reload Snapshot</button>
            </div>
          </header>

          <!-- Hero Executive Progress -->
          <section class="hero-grid">
            <div class="card overall-card">
              <div class="ring-wrap">
                <svg viewBox="0 0 120 120" width="118" height="118">
                  <defs>
                    <linearGradient id="overallGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stop-color="#34d399" />
                      <stop offset="55%" stop-color="#38bdf8" />
                      <stop offset="100%" stop-color="#a78bfa" />
                    </linearGradient>
                  </defs>
                  <circle cx="60" cy="60" r="\${R}" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="10" />
                  <circle cx="60" cy="60" r="\${R}" fill="none" stroke="url(#overallGrad)" stroke-width="10"
                    stroke-dasharray="\${C.toFixed(1)}" stroke-dashoffset="\${offset.toFixed(1)}"
                    stroke-linecap="round" transform="rotate(-90 60 60)" />
                </svg>
                <div class="ring-center">
                  <span class="ring-pct">\${overall}%</span>
                  <span class="ring-sub">Complete</span>
                </div>
              </div>
              <div class="overall-meta">
                <h2>Overall Completion</h2>
                <p>\${doneSubtasks} of \${totalSubtasks} tracked deliverables shipped across \${DATA.milestones.length} milestones.</p>
                <div class="status-pills">
                  <span class="badge badge-emerald">\${doneMilestones} Done</span>
                  <span class="badge badge-sky">\${activeMilestones} Active</span>
                  <span class="badge badge-violet">\${plannedMilestones} Planned</span>
                </div>
              </div>
            </div>

            <div class="card phases-card">
              \${DATA.phases
                .map(
                  (p) => \`
                    <div class="phase-row">
                      <div>
                        <div class="phase-name">\${esc(p.name)}</div>
                        <div class="phase-sub">\${p.doneCount}/\${p.totalCount} done &middot; \${p.inProgressCount} in progress</div>
                      </div>
                      <div class="bar-track">
                        <div class="bar-fill" style="width:\${p.progress}%;background:\${p.color};"></div>
                      </div>
                      <div class="phase-pct" style="color:\${p.color};">\${p.progress}%</div>
                    </div>
                  \`
                )
                .join("")}
            </div>

            <div class="card spark-card">
              <div class="spark-header">
                <h3>Completion Trajectory</h3>
                <span class="badge badge-sky">\${DATA.metrics.generatorCount} generators</span>
              </div>
              \${renderSparkline()}
            </div>
          </section>

          <!-- Live Codebase Telemetry -->
          <section class="kpi-grid">
            <div class="kpi">
              <div class="kpi-label">KS3 Subjects</div>
              <div class="kpi-val">\${DATA.metrics.subjectCount}</div>
              <div class="kpi-sub">\${DATA.metrics.totalTopics} topics loaded</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">Live Verified Topics</div>
              <div class="kpi-val" style="color:var(--emerald);">\${DATA.metrics.liveTopics}/\${DATA.metrics.stemTopics}</div>
              <div class="kpi-sub">Maths 31/31 · Sci &amp; Comp live</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">TS Generators</div>
              <div class="kpi-val" style="color:var(--sky);">\${DATA.metrics.generatorCount}</div>
              <div class="kpi-sub">Tier 1–3 auto-verified</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">Unit &amp; API Tests</div>
              <div class="kpi-val" style="color:var(--emerald);">\${DATA.metrics.testCases}</div>
              <div class="kpi-sub">\${DATA.tests.suiteCount} Vitest suites</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">UI Components</div>
              <div class="kpi-val">\${DATA.inventory.components.length}</div>
              <div class="kpi-sub">Student &amp; Parent views</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">API Endpoints</div>
              <div class="kpi-val">\${DATA.inventory.apiRoutes.length}</div>
              <div class="kpi-sub">Grade, AI, Cron &amp; Sync</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">Postgres Schema</div>
              <div class="kpi-val">\${DATA.inventory.supabase.tables.length}</div>
              <div class="kpi-sub">\${DATA.inventory.supabase.rlsPolicies} RLS policies</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">Principles &amp; Refs</div>
              <div class="kpi-val">\${DATA.metrics.totalPrinciples}</div>
              <div class="kpi-sub">\${DATA.metrics.totalReferences} set texts / sources</div>
            </div>
          </section>

          <!-- Interactive Dependency Constellation -->
          <div class="section-head" id="map-section">
            <div>
              <h2>Interactive Project Constellation &amp; Dependency Map</h2>
              <p>Click any milestone node to inspect deliverables, PRD links, source files, and prerequisite / downstream dependencies.</p>
            </div>
            <div class="filter-bar">
              \${["all", "done", "in_progress", "planned"]
                .map((st) => {
                  const label = st === "all" ? "All Nodes" : STATUS_META[st].label;
                  return \`<button class="btn \${state.mapStatusFilter === st ? "btn-active" : ""}" data-map-filter="\${st}">\${label}</button>\`;
                })
                .join("")}
            </div>
          </div>

          <section class="map-layout">
            <div class="card map-stage">
              <div class="map-toolbar">
                <div class="legend">
                  <span class="legend-item"><span class="dot" style="background:#34d399;"></span>Done</span>
                  <span class="legend-item"><span class="dot" style="background:#38bdf8;"></span>In Progress</span>
                  <span class="legend-item"><span class="dot" style="background:#a78bfa;"></span>Planned</span>
                  <span class="legend-item"><span style="color:#38bdf8;font-weight:800;">──▶</span> Upstream Prerequisite</span>
                  <span class="legend-item"><span style="color:#a78bfa;font-weight:800;">──▶</span> Downstream Unlock</span>
                </div>
                <span class="badge">16 Milestones &middot; Live Linked</span>
              </div>
              <div class="svg-viewport">\${renderGraph()}</div>
            </div>
            \${renderInspector()}
          </section>

          <!-- 7-Subject KS3 Curriculum Coverage -->
          <div class="section-head">
            <div>
              <h2>7-Subject KS3 Curriculum Coverage</h2>
              <p>Auto-computed from <code>src/data/curriculum/*.json</code> and <code>TEMPLATE_REGISTRY</code>. Click any subject to inspect topics by Year 7–9.</p>
            </div>
          </div>
          <section>\${renderCurriculumSection()}</section>

          <!-- Filterable Milestone Roadmap -->
          <div class="section-head">
            <div>
              <h2>Milestone Roadmap &amp; Remaining Work</h2>
              <p>Every PRD workstream with live progress bars and concrete remaining deliverables.</p>
            </div>
            <div class="filter-bar">
              <input class="search-input" id="roadmap-search" type="search" placeholder="Filter milestones or deliverables..." value="\${esc(state.roadmapSearch)}" />
              \${["all", "pilot-v1", "phase-2", "launch-future"]
                .map((ph) => {
                  const found = DATA.phases.find((p) => p.id === ph);
                  const lbl = ph === "all" ? "All Phases" : found.shortName;
                  return \`<button class="btn \${state.roadmapPhaseFilter === ph ? "btn-active" : ""}" data-rm-phase="\${ph}">\${esc(lbl)}</button>\`;
                })
                .join("")}
              \${["all", "in_progress", "planned", "done"]
                .map((st) => {
                  const lbl = st === "all" ? "All Status" : STATUS_META[st].label;
                  return \`<button class="btn \${state.roadmapStatusFilter === st ? "btn-active" : ""}" data-rm-status="\${st}">\${esc(lbl)}</button>\`;
                })
                .join("")}
            </div>
          </div>
          <section>\${renderRoadmap()}</section>

          <!-- Architecture Inventory & Git Timeline -->
          <section class="bottom-grid">
            \${renderArchitectureInventory()}
            \${renderGitPanel()}
          </section>

          <footer class="footer">
            <div>
              Update anytime with <code>pnpm map:update</code> (or <code>node scripts/update-project-map.mjs --run-tests</code>).
              Manifest: <a href="\${esc(fileHref("docs/project-map.manifest.json"))}"><code>docs/project-map.manifest.json</code></a>
            </div>
            <div>Keystage KS3 Smart Revision PWA &middot; Generated \${esc(DATA.generatedAt)}</div>
          </footer>
        \`;

        bindEvents();
      }

      function bindEvents() {
        document.getElementById("toggle-theme")?.addEventListener("click", () => {
          const cur = document.documentElement.getAttribute("data-theme");
          const next = cur === "light" ? "dark" : "light";
          document.documentElement.setAttribute("data-theme", next);
          localStorage.setItem("keystage-project-map-theme", next);
          render();
        });

        document.getElementById("reload-page")?.addEventListener("click", () => {
          window.location.reload();
        });

        document.querySelectorAll("[data-node-id]").forEach((el) => {
          el.addEventListener("click", () => {
            state.selectedMilestoneId = el.getAttribute("data-node-id");
            state.hoveredMilestoneId = null;
            render();
          });
        });

        document.querySelectorAll("[data-jump-node]").forEach((el) => {
          el.addEventListener("click", () => {
            state.selectedMilestoneId = el.getAttribute("data-jump-node");
            render();
          });
        });

        document.querySelectorAll("[data-inspect-scroll]").forEach((el) => {
          el.addEventListener("click", () => {
            state.selectedMilestoneId = el.getAttribute("data-inspect-scroll");
            render();
            document.getElementById("map-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        });

        document.querySelectorAll("[data-map-filter]").forEach((el) => {
          el.addEventListener("click", () => {
            state.mapStatusFilter = el.getAttribute("data-map-filter");
            render();
          });
        });

        document.querySelectorAll("[data-subject-slug]").forEach((el) => {
          el.addEventListener("click", () => {
            state.selectedSubjectSlug = el.getAttribute("data-subject-slug");
            render();
          });
        });

        document.querySelectorAll("[data-rm-phase]").forEach((el) => {
          el.addEventListener("click", () => {
            state.roadmapPhaseFilter = el.getAttribute("data-rm-phase");
            render();
          });
        });

        document.querySelectorAll("[data-rm-status]").forEach((el) => {
          el.addEventListener("click", () => {
            state.roadmapStatusFilter = el.getAttribute("data-rm-status");
            render();
          });
        });

        document.querySelectorAll("[data-arch-tab]").forEach((el) => {
          el.addEventListener("click", () => {
            state.archTab = el.getAttribute("data-arch-tab");
            render();
          });
        });

        const searchEl = document.getElementById("roadmap-search");
        if (searchEl) {
          searchEl.addEventListener("input", (e) => {
            const pos = e.target.selectionStart;
            state.roadmapSearch = e.target.value;
            render();
            const again = document.getElementById("roadmap-search");
            if (again) {
              again.focus();
              if (typeof pos === "number") again.setSelectionRange(pos, pos);
            }
          });
        }
      }

      render();
    })();
  </script>
</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// Main Execution
// ---------------------------------------------------------------------------

function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    console.error(`Missing manifest at ${MANIFEST_PATH}`);
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const templates = scanTemplates();
  const templateSet = new Set(templates.ids);
  const subjects = scanCurriculum(templateSet);
  const subjectsBySlug = new Map(subjects.map((s) => [s.slug, s]));
  const apiRoutes = scanApiRoutes();
  const components = scanComponents();
  const libModules = scanLibModules();
  const supabase = scanSupabase();
  const tests = scanTests(templates.ids.length, subjects.length);
  const git = scanGit();

  const { milestones, phases, overallProgress } = computeMilestones(manifest, subjectsBySlug);

  const totalTopics = subjects.reduce((a, s) => a + s.totalTopics, 0);
  const liveTopics = subjects.reduce((a, s) => a + s.liveTopics, 0);
  const stemTopics = subjects
    .filter((s) => s.generatorApplicable)
    .reduce((a, s) => a + s.totalTopics, 0);
  const totalPrinciples = subjects.reduce((a, s) => a + s.principlesCount, 0);
  const totalSkills = subjects.reduce((a, s) => a + s.skillsCount, 0);
  const totalReferences = subjects.reduce((a, s) => a + s.referenceMaterialsCount, 0);

  const metrics = {
    subjectCount: subjects.length,
    totalTopics,
    liveTopics,
    stemTopics,
    totalPrinciples,
    totalSkills,
    totalReferences,
    generatorCount: templates.ids.length,
    testSuites: tests.suiteCount,
    testCases: tests.totalCases,
  };

  const history = updateHistory(overallProgress, phases, metrics, git);

  const snapshot = {
    generatedAt: new Date().toISOString(),
    project: {
      ...manifest.project,
      repoRoot: toPosix(ROOT),
    },
    overallProgress,
    phases,
    milestones,
    metrics,
    subjects,
    inventory: {
      apiRoutes,
      components,
      libModules,
      supabase,
      templates: templates.ids,
    },
    tests,
    git,
    history,
  };

  fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot, null, 2) + "\n", "utf8");
  fs.writeFileSync(HTML_OUT_PATH, buildHtml(snapshot), "utf8");

  console.log(
    `[project-map] Updated docs/project-map.html | Overall: ${overallProgress}% | ` +
      `Pilot v1: ${phases[0]?.progress ?? 0}% | Phase 2: ${phases[1]?.progress ?? 0}% | ` +
      `Launch & Future: ${phases[2]?.progress ?? 0}% | ` +
      `${liveTopics}/${stemTopics} STEM live topics | ${templates.ids.length} generators | ${tests.totalCases} tests`
  );
}

main();
