# KS3 Revision App — Product Requirements Document (Draft v0.3)

## 1. Overview
A progressive web app (PWA) for a Year 8 grammar school student to revise the full KS3 curriculum (Years 7–9) published by her school. It combines FSRS spaced repetition, a visual multi-year skill tree, and varied low-friction practice modes, with a parent dashboard for oversight. AI generates questions from the syllabus, runs them through automated verification, and stores them in a reusable question bank.

* **Problem:** Plain flashcard tools such as Anki work, but she finds them dull. Existing tools like Dr Frost cover maths only and do not follow the school's own syllabus across all subjects.
* **Goal:** Make revision something she chooses to do, while ensuring nothing she has learned fades unnoticed.
* **Scope:** **Pilot v1** covers **Maths** first because it has the clearest prerequisite tree, while the underlying data model supports loading the full **Years 7–9** syllabus upfront across **Maths, Science (Biology, Chemistry, Physics), English, History, and Geography** in **Phase 2**. PSHE, RE, French, and Spanish are out of scope for now, as languages may require a different approach later.

---

## 2. Users
* **Student (primary):** Year 8, KS3. Uses a laptop, iPad, and phone, and is comfortable with apps that track progress.
* **Parent/teacher (secondary):** Checks high-level progress, steps in when the app flags a genuine conceptual gap, manages AI access, and imports or curates syllabus content.

---

## 3. Core Principles
* **Evidence-based:** Modality-weighted FSRS spaced repetition, retrieval practice, blocked-to-interleaved progression, error analysis, and worked-to-faded examples underpin everything.
* **Choice first & psychological safety:** She decides what and how to study. Forced Rescue Missions are capped at one per session, and day-to-day practice/scratchpads are treated as a safe place to make mistakes—not surveillance. Parents see aggregate progress, calibration trends, and unresolved flags rather than micromanaging every individual slip.
* **Every activity counts (weighted honestly):** Flashcards, Spot the Mistake, Jeopardy, worked problems, and fluency sprints all feed the same learning record, weighted by retrieval strength so scaffolded or recognition tasks never create illusory mastery.
* **Humans for real gaps (without lock-outs):** The app offers progressive hints and self-recap first, escalates genuine misconceptions to a parent or teacher with clear evidence, and still lets her re-attempt via a worked example if she clears it up at school before a parent clicks Resolve.

---

## 4. Content Model
* **Multi-year syllabus map (Years 7–9):** Organised by `subject` → `unit` → `topic`, tagged with `year_group` (`7`, `8`, or `9`), `school_term`, and `slug` identifiers so spiral-curriculum topics (e.g., *Forces* in Year 7 and Year 8) remain distinct and can link across years.
* **Two knowledge types per topic:**
  * *Principles (declarative):* Facts, definitions, formulas, dates, and concepts (e.g., "State the sine rule").
  * *Practice (procedural):* Applied questions (e.g., "Find the missing side of this triangle"), with per-skill difficulty tiers (`1`–`3`) and known KS3 misconception tags.
* **Links:**
  * `skill_principles`: Practice skills link to the principles they depend on.
  * `topic_links`: Topics link to `prerequisite` topics (within and across year groups) and `confusable_with` topics (for discriminative interleaving, e.g., *Area vs. Perimeter*, *Alternate vs. Co-interior Angles*).
* **Multi-skill / synoptic support:** Questions have a primary skill plus optional secondary skills via `question_skills`, enabling realistic exam-style synthesis questions (e.g., *Angles in Parallel Lines* + *Linear Equations*).
* **Reference materials (Phase 2):** Generalised support for English set texts, Geography case studies, and History source packs attached directly to topics.
* **Scheduling:** Principles are scheduled as individual recall items; practice is scheduled at the skill level, drawing a fresh variant matched to her current difficulty tier.
* **Question bank & auto-approval policy:** Stores static AI-generated questions, optional references to **version-controlled TypeScript generator templates** (`template_id` + safe JSON params—never executable JS stored in the database), diagram specs, distractors mapped to misconception tags, worked steps, `calculator_allowed` flags, UK command words / mark values, and quality status.
  * Maths/Science items that pass the automated Compute Engine + schema verification gate are auto-published (`verified_auto`) so the parent is never a content-approval bottleneck; humanities rubric items and student-reported questions require parent review.

---

## 5. Features (Pilot v1 vs. Phase 2)

### 5.1 Student Experience — Pilot v1 (Maths MVP)
* **5-minute first-run onboarding:** Pick an avatar and theme, choose her own daily time goal (e.g., 10 / 15 / 20 mins), and try one quick **Test Out** on a familiar topic for an immediate win.
* **Visual skill tree / map per subject:** Displays the full KS3 journey with per-student topic states:
  * **Unverified / Assumed** (muted silver): Past-year (Year 7) topics kept out of the daily review queue by default unless she verifies them, an advanced successor credits them, or escalation pulls them in.
  * **Locked / Fog of War** (dimmed): Future topics (later Year 8 terms or Year 9) visible for motivation, with optional unscored **Preview** or **"We did this in class"** unlock.
  * **New, Learning, Strong, Fading, and Rescue:** Active states reflecting live FSRS stability and recall.
* **"Test Out" / Diagnostic:** On any unlocked or unverified topic, she can take a free-response diagnostic sampling each core skill in the topic (medium-to-hard). Passing moves the node to **Strong** with a **moderate initial FSRS stability (10–14 days)** so FSRS verifies retention once rather than risking false-positive mastery.
* **Quick Recap Card ("Cheat Sheet"):** An unscored 30-second summary per topic (key principles, formulas, and one annotated worked example) she can glance at before practising.
* **Free choice, game switching & lightweight Mini-Quiz:** She chooses topic and activity type at the start of a session and can switch modes mid-session without losing or repeating due items. Includes a lightweight **"Practice for a Test" Mini-Quiz** (pick 2–4 topics for a mixed 10-question quiz without disrupting the daily FSRS queue).
* **Rescue missions (capped):** Critically overdue topics appear as urgent quests, capped at **one forced mission per session** (or she chooses which overdue mission to tackle first).
* **Pilot v1 activity types:**
  * **Flashcards** with confidence ratings (primarily for `principles`).
  * **Free-response & Multiple Choice** practice with **Calculator / Non-Calculator** badges and an optional on-screen scientific calculator.
  * **"Spot the Mistake":** Shows a 3–4 step worked solution containing a classic KS3 misconception; she taps the flawed step and selects/fixes why (zero LaTeX-typing friction, high learning impact).
  * **Jeopardy board:** 5 topics × 5 difficulties for mixed review.
  * **Lesson Mode (worked → faded → full):** Alternates worked/faded problems with short practice rounds, plus a **Paper-Working / Self-Check Mode** (work in a real notebook, then reveal the step-by-step mark scheme to self-check).
  * **Fluency Sprint (timed):** Restricted strictly to declarative `principles` and already-`Strong` skills so speed pressure builds automaticity without causing maths anxiety on learning skills.
* **Progressive 2-step Hint Ladder:** Before failing or escalating, she can request **Hint 1** (nudge to the linked principle) or **Hint 2** (reveal Step 1 of the worked solution). Using hints caps the FSRS rating so help never inflates mastery.
* **Touch-friendly input:** Curated, minimal per-question-type **MathLive** keypad for fractions, powers, roots, and algebra (tested early on iPad/iPhone Safari PWA), plus a local HTML5 `<canvas>` scratchpad (zero-AI rough paper by default in Pilot v1).
* **Student Mastery Profile & transparency:** Personal dashboard showing skills rescued, mastery growth, time invested, and playful calibration insights (*"Great instincts!"* / *"Watch out for sneaky traps"*). Supportive error feedback (*"Quick slip"* vs. *"Tricky concept—let's flag for a 5-minute chat"*), a manual **"Flag for Parent"** button, an **"I think I get it now"** button on paused flags (re-enters via a worked example), and a separate **"Report a Question Issue"** button for typos/bad answers.
* **Customisation & rewards:** Themes, avatars, and visual skins unlocked through effort and mastery milestones (e.g., first 5-minute session, rescuing a fading topic, calibrated confidence, spotting mistakes) rather than high-pressure streaks.

### 5.2 Learning Engine
* **Modality-weighted FSRS scheduling** for every principle item and practice skill:
  * Worked/faded examples move a skill from `new` → `learning` without granting long review intervals.
  * Recognition (MCQ) and hint-assisted answers cap FSRS stability gain; full interval growth requires unassisted free-response retrieval.
* **Per-skill difficulty tiering (`1`–`3`):** Tracks procedural difficulty separately from FSRS scheduling so the question selector sustains ~80–85% practice accuracy (desirable difficulty) while FSRS manages *when* to review.
* **Decoupled confidence & fluency signals:** FSRS ratings are driven by correctness, hint usage, and response latency (`time_taken_ms`), not penalised by low self-rated confidence. Confidence ratings power calibration tracking and **hypercorrection feedback** (immediate, prominent explanation when a high-confidence answer is wrong).
* **Implicit prerequisite credit:** Passing an advanced dependent skill unassisted grants fractional stability credit to its prerequisite nodes and silently verifies `unverified` Year 7 prerequisites, preventing redundant reviews.
* **Full attempt logging:** Records an immutable snapshot of the rendered question/parameters/expected answer, her response, working steps, hints used, time taken, confidence rating, activity type, misconception tag, and error label.
* **Escalation ladder (closed loop):**
  1. Repeated practice failures trigger 3–5 fresh variants (bank first, then auto-verified AI).
  2. Continued failure tests linked principles directly—and checks linked `unverified` Year 7 prerequisite nodes.
  3. Failing a principle or persistent practice failure raises a flag for human help with full evidence attached and auto-pauses the skill from the regular due queue.
  * **Resolution:** Parent clicks **Resolve**—or student chooses *"I think I get it now"*—which re-introduces the skill via a **worked/faded example** rather than a timed game.
* **Error classification (deterministic first):** Checks whether a wrong answer matches a known distractor's structured `misconception_tag` at zero AI cost; calls Claude only for novel wrong answers to label **likely slip** vs. **likely misconception** with a one-line explanation.

### 5.3 Parent Dashboard
* **Respectful oversight:** Aggregate activity summary (time spent, sessions, accuracy, game engagement/drop-off stats, topics mastered), subject/topic confidence heatmap mapped against the school term plan, and **recurring misconception patterns**—without surfacing every unflagged scratchpad slip.
* **Learning Flag Queue:** Escalated topics (and student-submitted flags) with the exact rendered question snapshots, her answers, principle results, unverified Year 7 prerequisite alerts, and a **Resolve** action.
* **Question Quality Queue (separate):** Auto-quarantined questions reported by the student (or flagged for abnormally high error rates) so broken questions can be edited or retired without polluting learning analytics.
* **Weekly email summary** delivered on a schedule.
* **Curriculum & content tools:** Two-pass syllabus importer (with diff/merge preview), cross-year prerequisite/confusable linker, question bank browser (filter by `verified_auto`, `draft`, `approved`, `quarantined`), and **one-click JSON backup/export** of the syllabus and question bank.
* **AI access settings:** Encrypted BYOK Anthropic API key management (validated on save), model-routing defaults, immutable usage ledger, and a monthly spend cap with automatic graceful fallback.

### 5.4 Accounts
* Separate parent and student accounts; a parent can link to one or more students.
* Supports frictionless student login across laptop, iPad, and phone (e.g., parent-provisioned username + PIN or QR-code session link, backed by Supabase Auth) so a Year 8 student does not need to juggle email magic links.

### 5.5 Phase 2 Expansion (Post-Pilot Multi-Subject & Vision)
* Load Years 7–9 **Science (Biology, Chemistry, Physics), English, History, and Geography** using the existing multi-subject schema.
* **Interactive SVG Pin & Label:** Single reusable component supporting parent-uploaded static SVGs/images with clickable coordinate pins (Biology, Physics, Geography).
* **Humanities & Science question types:** Cloze deletion (English quotations), timeline ordering (History), `mhchem` chemistry input, and `reference_materials` management (set texts, case studies, historical sources).
* **Rubric-based AI marking:** Uses UK KS3/GCSE **command words** (*State, Describe, Explain, Evaluate, Compare*) and **mark values** (1–6 marks) stored in `answer_spec`, mapping partial marks to FSRS outcomes.
* **On-demand Vision working check:** Optional *"Check my working"* button on the `<canvas>` scratchpad (or phone photo of paper working) that crops/downscales the image, sends it to Claude Vision, and **shows the transcription back to the student for confirmation** before logging a misconception.
* **Additional mini games:** Built only after Pilot v1 analytics and student feedback confirm which styles she genuinely returns to.

---

## 6. Future Features (Post-Phase 2)
* **Full Test Mode (deadline compression):** Enter an upcoming exam date to compress FSRS review intervals so predicted recall peaks on test day, then compare against actual test results. *(A lightweight Mini-Quiz is included in Pilot v1.)*
* Reusable game-template system and additional mini games.
* Teacher accounts and shared question banks *(requires formal UK Children's Code / parental consent and data deletion/export compliance if expanded beyond the household)*.
* Offline practice with sync on reconnect *(noting iOS Safari does not support the Background Sync API, so queued attempts sync on app foreground/online events)*.
* Uploading homework sheets or class notes to generate targeted questions.

---

## 7. Technical Approach
* **Front end:** Next.js (App Router, TypeScript) built as an installable PWA for desktop, iPad, and phone. Designed explicitly around iOS Safari PWA constraints (curated minimal virtual keypads, viewport/focus handling, Home Screen installation for persistent storage).
* **Back end:** Supabase (Postgres, Auth, Row-Level Security scoped by `household_id` / `owner_parent_id`, Supabase Vault for API key encryption).
* **Spaced repetition:** `ts-fsrs` with full `Card` state persisted in Postgres.
* **Maths & STEM input:** **MathLive** (`<math-field>`) with tightly curated per-question-type touch keypads (e.g., arithmetic/fractions vs. algebra vs. `mhchem`); local HTML5 `<canvas>` scratchpad (`perfect-freehand` or lightweight canvas) in Pilot v1, with on-demand cropped/downscaled Vision upload in Phase 2.
* **Deterministic verification:** **`@cortex-js/compute-engine`** running server-side (or shared module) wrapped in `ce.withTimeLimit(200, ...)`, extended with explicit KS3 grading handlers:
  * Structural/AST checks for **factorised**, **expanded**, **simplified fraction**, and **standard form** (`a × 10^n`)—never relying solely on `isIdenticallyEqual`.
  * Normalisers for **mixed numbers** (so `1\frac{1}{2}` parses as `1.5`, not `1 * 1/2`), coordinates, ratios, inequalities, multiple roots, currency, and rounding to decimal places vs. significant figures.
  * Dedicated **SI unit normalisation** layer (`1500 g` = `1.5 kg`, prompting when a required unit is missing).
* **Safe parameterized templates:** Version-controlled, unit-tested TypeScript generator modules in the codebase referenced by `template_id` + validated JSON parameters (never raw JS stored/eval'd from Postgres).
* **Diagrams & visuals:** Established math/chart libraries (e.g., Mafs / JSXGraph for coordinate grids and graphs, Recharts for charts) paired with a small set of strict, Zod-validated React SVG geometry primitives; uploadable static SVGs/images with coordinate pins for Phase 2 Pin & Label.
* **AI:** Server-side Claude wrapper with:
  * **Model routing:** Haiku for lightweight tasks (slip vs. misconception labelling, Pass 2 linking); Sonnet for question generation, rubric marking, and Phase 2 Vision.
  * **Structured Outputs** (Zod schemas) + **Anthropic Prompt Caching** (for syllabus/reference context).
  * **Automated Verification Gate** on generation (Compute Engine self-check, distractor non-equivalence check, and diagram schema validation before saving).
* **Scheduled emails:** Cron trigger (Vercel Cron or Supabase `pg_cron` + Edge Function) + transactional email provider (Resend or Postmark).
* **Games:** React components and HTML canvas reporting through a shared attempt API.

---

## 8. AI Access and Cost
* **Primary route — Bring Your Own API Key (BYOK):** The parent pastes an Anthropic API key into settings; stored encrypted via Supabase Vault (or `AES-256-GCM` envelope encryption), validated on save, and never exposed to the client. *(Anthropic does not currently support third-party OAuth billing against consumer Claude Pro subscriptions; revisit only if introduced.)*
* **Cost controls:**
  * Run deterministic Compute Engine verification and structured distractor-misconception matching first; call Claude only on novel wrong answers, question generation, Phase 2 rubric marking, or on-demand Vision checks.
  * Reuse banked questions and TypeScript generator templates before generating new items.
  * Route lightweight tasks to Haiku, use prompt caching for syllabus/reference context, and record every call in an immutable `ai_usage_logs` ledger enforcing the monthly cap.
* **Graceful degradation:** If the monthly spend cap is hit or the Anthropic API is unavailable, banked/template practice, flashcards, Compute Engine checking, Spot the Mistake, Jeopardy, and FSRS scheduling continue working seamlessly; only AI generation, novel slip labelling, and rubric/Vision calls pause with a calm notice (and a parent alert).

---

## 9. Privacy and Safeguarding
* The student is a minor: minimise data collection, host Supabase in the UK/EU region, and keep all data private by default.
* Strict Row-Level Security (`household_id` isolation) ensures only linked parents can view her data; no social or public features in Pilot v1 or Phase 2.
* Transparent parent-visibility boundary so the student knows practice/scratchpads are safe for making mistakes.
* Filter and constrain AI prompts for age-appropriate KS3 content.
* If ever expanded beyond the family (Post-Phase 2), implement formal UK Children's Code (Age Appropriate Design Code) and UK GDPR parental consent/export/deletion flows.

---

## 10. Success Measures
* Uses the app at least 4 days a week unprompted after the first month.
* At least 85% recall on scheduled unassisted reviews.
* Fewer topics reaching critically overdue status over time.
* Escalation flags resolved (by parent or self-retry) within a week.
* Near-zero false-negative grading complaints on Maths answers.
* Measurable improvement in school test results on topics practised in the app.

---

## 11. Decisions & Remaining Open Questions
* **Decided:** Split scope cleanly into **Pilot v1 (Maths MVP)** and **Phase 2 (Multi-subject + Vision)** while building the multi-subject schema from day one.
* **Decided:** Auto-publish Maths/Science questions that pass the automated Compute Engine + schema verification gate; reserve manual review for humanities rubrics and student-reported issues.
* **Decided:** Use version-controlled TypeScript template generators (`template_id` + params) instead of executable JS stored in the database.
* **Decided:** Weight FSRS scheduling by activity modality, track procedural difficulty tiers separately, decouple self-rated confidence from FSRS penalties, and restrict timed sprints to `principles` and `Strong` skills.
* **Decided:** Keep the `<canvas>` scratchpad local/free in Pilot v1, support Paper-Working Self-Check Mode, and add on-demand Vision checking (with transcription confirmation) in Phase 2.
* **Decided:** Use BYOK Anthropic API key (Vault-encrypted) with model routing and graceful deterministic fallback on cap/outage.
* **Decided:** Tie rewards/unlockables to effort and mastery milestones rather than rigid streaks.
* **Open:** Confirm with her which activity/mini-game styles she enjoys most, whether she prefers paper notebook + self-check or iPad scratchpad, and what parent visibility feels comfortable to her.

---

## 12. Technical Design

### 12.1 Data Model (Main Tables)
| Table | Purpose | Key Fields |
| :--- | :--- | :--- |
| `profiles` | Parent and student accounts | `id`, `household_id`, `role`, `display_name`, `linked_parent_id` |
| `student_settings` | Personal goals, Holiday Mode, thresholds, cosmetics | `student_id`, `daily_time_budget_mins`, `target_retention`, `holiday_mode_start`, `holiday_mode_end`, `escalation_config_json`, `active_theme`, `avatar_id` |
| `subjects` | Subjects & per-subject config | `id`, `household_id`, `slug`, `name`, `tree_layout_type`, `settings_json`, `active` |
| `topics` | Multi-year syllabus nodes | `id`, `subject_id`, `parent_topic_id`, `slug`, `title`, `year_group` (7/8/9), `school_term`, `order_index` |
| `student_topic_state` | Per-student unlock & verification state | `student_id`, `topic_id`, `unlock_state` (`locked`, `unverified`, `unlocked`), `unlocked_via` (`term_date`, `in_class`, `test_out`, `prerequisite_credit`), `updated_at` |
| `topic_links` | Prerequisite & confusable-topic links | `topic_id`, `related_topic_id`, `link_type` (`prerequisite`, `confusable_with`) |
| `reference_materials` | Set texts, case studies, historical sources | `id`, `household_id`, `topic_id`, `material_type` (`set_text`, `case_study`, `historical_source`), `title`, `author_or_source`, `pasted_extracts` |
| `principles` | Declarative recall items | `id`, `topic_id`, `slug`, `prompt`, `answer`, `worked_example` |
| `skills` | Procedural practice skills | `id`, `topic_id`, `slug`, `description`, `difficulty_band`, `misconception_tags_json` |
| `skill_principles` | Links skills to prerequisite principles | `skill_id`, `principle_id` |
| `questions` | Reusable question bank | `id`, `primary_skill_id`, `principle_id`, `reference_material_id`, `question_type`, `prompt_markdown`, `diagram_spec`, `answer_spec`, `worked_solution_steps`, `faded_step_indices`, `distractors_json`, `template_id`, `template_params_json`, `difficulty` (1–3), `calculator_allowed`, `command_word`, `mark_value`, `source`, `status` (`draft`, `verified_auto`, `approved`, `quarantined`, `retired`) |
| `question_skills` | Multi-skill / synoptic mapping | `question_id`, `skill_id`, `is_primary` |
| `review_state` | Full `ts-fsrs` memory state + difficulty tier | `student_id`, `principle_id` (nullable FK), `skill_id` (nullable FK, `CHECK` XOR), `status` (`unverified`, `active`, `paused_flagged`), `difficulty_tier` (1–3), `fsrs_state` (`New`/`Learning`/`Review`/`Relearning`), `stability`, `difficulty`, `reps`, `lapses`, `elapsed_days`, `scheduled_days`, `learning_steps`, `due_date`, `last_review` |
| `sessions` | Session budget, mode, & drop-off tracking | `id`, `student_id`, `mode` (`daily`, `mini_quiz`, `test_out`, `recap`), `started_at`, `ended_at`, `duration_ms`, `activities_used_json`, `rescue_mission_completed` |
| `attempts` | Immutable attempt & rendered-instance log | `id`, `session_id`, `student_id`, `question_id`, `rendered_instance_json`, `activity_type`, `answer_given`, `steps_json`, `hints_used`, `correct`, `confidence`, `time_taken_ms`, `misconception_tag`, `error_label` |
| `flags` | Learning escalations & student help flags | `id`, `student_id`, `skill_id`, `stage`, `raised_by` (`system`, `student`), `evidence_json`, `status`, `resolution_type` (`parent`, `student_self_retry`), `resolved_by`, `resolved_at` |
| `question_reports` | Student-reported broken/ambiguous questions | `id`, `question_id`, `reported_by`, `reason`, `notes`, `status` (`quarantined`, `fixed`, `dismissed`), `created_at` |
| `rewards_unlocked` | Effort & mastery milestone unlocks | `student_id`, `milestone_slug`, `reward_type`, `reward_id`, `unlocked_at` |
| `ai_settings` | Parent AI access & spend cap | `parent_id`, `vault_secret_id`, `monthly_cap_gbp`, `model_routing_json` |
| `ai_usage_logs` | Immutable token & cost ledger | `id`, `parent_id`, `student_id`, `purpose`, `model`, `input_tokens`, `output_tokens`, `cached_tokens`, `cost_gbp`, `created_at` |

### 12.2 Subject-Specific Adaptations
| Subject | Tree Shape | Input & Question Types | Checking & Marking |
| :--- | :--- | :--- | :--- |
| **Maths** *(Pilot v1)* | Strict prerequisite tree + confusable links | Curated MathLive keypad, local `<canvas>` scratchpad / Paper Mode, Spot the Mistake, Mafs/JSXGraph/SVG diagrams, TS generator templates | Compute Engine + AST structural checks (**Numeric**, **Algebraic**, **Factorised/Simplified/Standard Form**, **Mixed Numbers/Inequalities/Coordinates/Rounding**) |
| **Science** *(Phase 2)* | 3 parallel trees (Bio, Chem, Phys) + *Working Scientifically* | Uploadable SVG Pin & Label, equation balancing, MathLive `mhchem`, command-word short answers | Compute Engine + dedicated SI unit normalisation (`1500 g` = `1.5 kg`; prompt if unit missing) + rubric AI for *Explain/Evaluate* |
| **English** *(Phase 2)* | Thematic clusters | Cloze deletion (quotations), short written analysis (PEE/PEEL) | Rubric-based AI marking with command words & mark values stored in `answer_spec`, mapping partial marks to FSRS ratings |
| **History** *(Phase 2)* | Chronological timeline spine + recurring skills | Timeline ordering, primary/secondary source analysis | Deterministic checking for dates/chronology; rubric-based AI marking for causation/inference |
| **Geography** *(Phase 2)* | Topic clusters (Physical, Human, Skills) | Uploadable SVG Pin & Label (maps, landforms), graph/data reading, case-study questions | Code-checked for map/data questions; rubric-based AI marking with command words/marks for explanations |

### 12.3 Scheduling Logic
* Each principle and skill maintains its own full `ts-fsrs` `Card` state (`review_state`); procedural skills also maintain a `difficulty_tier` (`1`–`3`) that steps up after consistent unassisted success and softens after misses.
* **Modality-weighted FSRS grading:**
  * Unassisted free-response / Spot the Mistake: full FSRS rating (`Easy`/`Good` based on correctness + fluent response time; `Hard` if slow or minor recovery; `Again` if incorrect).
  * Worked/faded examples: advance `new` → `learning` without jumping to multi-day review intervals.
  * Multiple choice or hint-assisted correct answers: capped at `Hard` (or dampened stability gain) so recognition/scaffolding never creates illusory mastery.
  * Self-rated confidence does **not** penalise FSRS intervals; high-confidence errors trigger prominent hypercorrection feedback and are logged for calibration insights.
* **Implicit prerequisite credit:** Passing an advanced dependent skill unassisted gives fractional stability credit to its `prerequisite` nodes and silently marks `unverified` Year 7 prerequisites as verified.
* **Critically overdue:** Predicted recall drops below threshold (default 70%) → becomes a Rescue Mission (capped at 1 forced mission per session).
* **Past-year handling:** Year 7 topics default to `unverified` in `student_topic_state` so they do not flood her daily queue on day one.

### 12.4 Escalation Logic
* **Pre-escalation support:** 2-step Hint Ladder + unscored Topic Recap Card.
* **Stage 1:** 3 failed unassisted attempts on a skill in a rolling window → serve 3–5 fresh practice variants at an appropriate difficulty tier (bank/template first, then auto-verified AI).
* **Stage 2:** Still under 50% → test linked principles directly and check any linked `unverified` Year 7 prerequisite nodes.
* **Stage 3:** Principle fails, or practice still fails after principles pass → raise a `flags` record with full rendered-instance evidence and auto-pause the skill from the due queue.
* **Resolution:** Parent reviews and clicks **Resolve**—or student taps *"I think I get it now"*—re-entering the skill via a **worked/faded example**. All thresholds are configurable in `student_settings`.
* **Question issues (separate):** Reporting a bad/ambiguous question creates a `question_reports` entry, immediately sets `questions.status = 'quarantined'`, and excludes that attempt from escalation counts.

### 12.5 AI Pipeline, Verification Gate & Structured JSON Schemas
* **Two-pass syllabus import (diff-safe):**
  * *Pass 1 (Per Subject, Per Year):* Parent pastes one year of one subject. The prompt includes **existing topics and slugs for that subject** so Claude matches existing IDs rather than inventing conflicting slugs. Output goes to a diff/merge review screen before saving so FSRS history is never orphaned.
  * *Pass 2 (Cross-Year & Confusable Linking):* Lightweight Haiku call reviews saved topic titles/slugs across Years 7–9 and proposes `prerequisite` and `confusable_with` links for visual approval.
* **Automated Verification Gate (Maths/Science generation):**
  1. Validate Claude Structured Output against strict Zod schemas (including implemented `diagram_spec` types and parameter bounds).
  2. Run `answer_spec` and final `worked_solution_steps` expression through Compute Engine to confirm internal consistency.
  3. Verify no distractor in `distractors_json` is mathematically equivalent (`isEqual`) to `expected_latex`.
  4. If all checks pass, save as `status: "verified_auto"` (immediately usable); otherwise reject/retry or route to `draft`.
* **Syllabus Import JSON Schema (excerpt):**
```json
{
  "subject": { "slug": "ks3-maths", "name": "Maths" },
  "topics": [
    {
      "slug": "y8-maths-angles-parallel-lines",
      "parent_slug": "y8-maths-geometry",
      "year_group": 8,
      "title": "Angles in Parallel Lines",
      "school_term": "Year 8 Autumn 2",
      "order_index": 3,
      "prerequisite_slugs": ["y7-maths-angles-straight-line"],
      "confusable_with_slugs": ["y8-maths-interior-exterior-polygons"],
      "principles": [
        {
          "slug": "alternate-angles-rule",
          "prompt": "What is the relationship between alternate (Z) angles on parallel lines?",
          "answer": "Alternate angles are equal.",
          "worked_example": "If one interior angle is 65°, the alternate angle is also 65°."
        }
      ],
      "skills": [
        {
          "slug": "find-missing-angle-parallel-lines",
          "description": "Calculate a missing angle using alternate, corresponding, or co-interior rules.",
          "difficulty_band": "core",
          "depends_on_principle_slugs": ["alternate-angles-rule"],
          "misconception_tags": [
            "confused-alternate-cointerior",
            "assumed-angles-add-to-90"
          ]
        }
      ]
    }
  ]
}
```
* **Question Bank JSON Schema (excerpt):**
```json
{
  "primary_skill_slug": "find-missing-angle-parallel-lines",
  "secondary_skill_slugs": [],
  "question_type": "worked_problem",
  "difficulty": 2,
  "calculator_allowed": false,
  "command_word": "Calculate",
  "mark_value": 2,
  "template_id": null,
  "template_params_json": null,
  "prompt_markdown": "Lines $AB$ and $CD$ are parallel. Calculate the value of $x$.",
  "diagram_spec": {
    "type": "parallel_lines_transversal",
    "params": { "top_angle": 65, "unknown_label": "x", "relationship": "alternate" }
  },
  "answer_spec": {
    "check_mode": "numeric",
    "expected_latex": "65",
    "unit": "°",
    "tolerance": 0
  },
  "worked_solution_steps": [
    { "step_number": 1, "explanation": "Angle $x$ and $65°$ are alternate angles.", "expected_expression": null },
    { "step_number": 2, "explanation": "Alternate angles are equal, so $x = 65°$.", "expected_expression": "65" }
  ],
  "faded_step_indices": [2],
  "distractors_json": [
    { "latex": "115", "misconception_tag": "confused-alternate-cointerior" },
    { "latex": "25", "misconception_tag": "assumed-angles-add-to-90" },
    { "latex": "180", "misconception_tag": "stated-straight-line-total" }
  ],
  "source": "ai",
  "status": "verified_auto"
}
```
* **Server-side wrapper:** All Claude calls run server-side through one wrapper that handles model routing, prompt caching, `ai_usage_logs` recording, and monthly spend cap enforcement.

### 12.6 Games & Lesson Mode
* **Pilot v1 modes:** Flashcards (with confidence rating), Free-response / MCQ practice, **Spot the Mistake**, Jeopardy board (5 topics × 5 difficulties), lightweight Mini-Quiz, and a timed Fluency Sprint (**Principles & Strong skills only**). Mode picks, switches, duration, and recall accuracy are logged in `sessions` and `attempts` to inform future games.
* **Lesson mode (worked problems):** Alternates 1–2 worked/faded problems with short practice items. Supports MathLive step inputs, local `<canvas>` rough paper, and **Paper-Working Self-Check Mode** (reveal mark scheme and self-grade). In Phase 2, adds on-demand Vision step checking with student transcription confirmation.

### 12.7 Parent Syllabus, Reference Materials & Backup
Parents can add, rename, reorder, or move topics between terms at any point in the year without deleting review history, and export their curated syllabus and question bank as JSON at any time. In Phase 2, attaching a `reference_material` (English set text, Geography case study, History source) directs AI to generate text-specific questions and flags older generic questions for review.

---

## 13. Learning Science Requirements
1. **Blocked-to-interleaved progression with discriminative contrast:** Keep brand-new skills blocked during initial worked/faded learning, then mix in review items—prioritising `confusable_with` skills—so she practises choosing the right method.
2. **Aligned with class teaching:** Unlock Year 8/9 topics by term date or via **"We did this in class"**; keep Year 7 topics `unverified` until tested, credited by an advanced successor, or needed by escalation; offer unscored previews and Quick Recap Cards.
3. **Worked → faded → full progression + error analysis:** New or newly resolved topics start with worked examples, then faded steps (`faded_step_indices`), then full independent problems, complemented by **Spot the Mistake** critique tasks.
4. **Desirable difficulty (80–85% practice accuracy):** Track per-skill `difficulty_tier` (`1`–`3`) separately from FSRS timing so question difficulty adapts smoothly.
5. **Modality-weighted retrieval & implicit prerequisite credit:** Prevent scaffolded or recognition tasks from inflating FSRS intervals; grant fractional stability credit to prerequisites when advanced skills are passed unassisted.
6. **Review load control:** Cap daily load by **time budget** (15–20 minutes default on school days, customisable by the student), not item count; prioritise overdue items, cap daily new items, split time fairly across active subjects, and include Holiday Mode with gradual catch-up. Target retention: 85–90%.
7. **Decoupled confidence calibration & hypercorrection:** Surface overconfident blind spots to student and parent and give immediate corrective reinforcement on high-confidence misses, without punishing low-confidence honesty in FSRS intervals.
8. **Question accuracy & trust:** Deterministically verify all Maths/Science answers and distractors before publishing; separate student-reported question issues (`question_reports`) from learning flags (`flags`) and auto-quarantine reported items.
9. **Motivation & autonomy:** Emphasise mastery milestones, skill tree growth, choice, and a non-surveillance practice space over high-pressure streaks. Restrict timed sprints to declarative facts and Strong fluency skills.
10. **Data-driven expandability:** Adding subjects, terms, command words, or reference materials requires no code changes; skill trees, rewards, and daily time budgets scale automatically.

---

## 14. Build Plan

### Pilot v1 — Lean Maths MVP (Target: into her hands quickly to validate engagement)
1. **Foundations:** Set up Next.js PWA (testing iOS Safari/iPad viewport & keyboard early), Supabase project (UK/EU region), `household_id` RLS, Supabase Vault, and parent/student auth (with frictionless student login).
2. **Schema, Importer & Backup:** Deploy full multi-subject schema (`review_state` with full `ts-fsrs` fields, `student_topic_state`, `sessions`, `attempts` snapshots, `question_reports`, `ai_usage_logs`), build diff-safe two-pass syllabus importer + JSON export, load Years 7–9 Maths, and approve `prerequisite` / `confusable_with` links.
3. **Verification & Engine:** Build the server-side Compute Engine grading module (including AST form checks, mixed numbers, inequalities, rounding, and SI units), first batch of unit-tested TypeScript Maths generator templates, modality-weighted `ts-fsrs` scheduler, difficulty tiering, implicit prerequisite credit, and curated MathLive keypads.
4. **Core Student Loop:** Build 5-minute onboarding, multi-year skill tree (with Test Out diagnostics and Quick Recap Cards), Flashcards, Free-response/MCQ (with 2-step Hints & Calculator badge), **Spot the Mistake**, Lesson Mode (with local `<canvas>` scratchpad & Paper-Working Self-Check), lightweight **Mini-Quiz**, and Jeopardy board.
5. **AI Wrapper & Auto-Verified Bank:** Add server-side Claude wrapper (BYOK Vault key, Haiku/Sonnet routing, Structured Outputs, prompt caching, `ai_usage_logs`, graceful cap fallback), automated verification gate (`verified_auto`), structured distractor misconception matching, and bank browser/quarantine UI.
6. **Escalation & Parent Dashboard:** Build the 3-stage escalation ladder (with Year 7 checks, student *"I get it now"* retry, and worked-example re-entry), respectful Parent Dashboard (mastery heatmap, recurring misconceptions, Learning Flag Queue, separate Question Quality Queue), Student Mastery Profile, and scheduled weekly email (cron + Resend/Postmark).
7. **Fluency Sprint & Pilot:** Add timed Fluency Sprint (Principles & Strong skills only), run 2–3 weeks of real Maths use, and tune FSRS thresholds, difficulty tiers, rescue caps, and activity mix from real session logs.

### Phase 2 — Multi-Subject Expansion & On-Demand Vision
8. **Multi-Subject Tooling:** Add uploadable SVG Pin & Label, Cloze deletion, Timeline ordering, `reference_materials`, UK command-word/mark-value rubric AI marking, and on-demand Vision working checks (cropped PNG + student transcription confirmation).
9. **Load Remaining Subjects:** Import Years 7–9 Science (Biology, Chemistry, Physics), English, History, and Geography, plus any new mini games informed by Pilot v1 engagement data.

---

## 15. Before the Next Session
* [ ] Copy the Years 7–9 Maths syllabus from the school website (including terms and textbooks).
* [ ] Copy the government KS3 Maths programme of study.
* [ ] Chat with her about: (a) which activity/game styles appeal most, (b) whether she prefers working in a real notebook vs. iPad scratchpad, and (c) what parent dashboard visibility feels helpful rather than intrusive.
