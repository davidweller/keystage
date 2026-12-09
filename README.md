# Keystage — KS3 Smart Revision PWA

Evidence-based KS3 revision PWA (Years 7–9) combining **modality-weighted FSRS spaced repetition** (`ts-fsrs`), an interactive **Starlight Constellation multi-year skill tree**, deterministic **Maths, Science & Computing grading** (`@cortex-js/compute-engine` + SI unit normalisation), **55 auto-verified TypeScript question generators**, **Phase 2 multi-subject interactive labs**, and **respectful parent oversight**.

See [Keystage PRD.md](./Keystage%20PRD.md) (Draft v0.3) for full product and learning-science specifications.

## Key Features

* **Interactive Multi-Subject Skill Tree (7 KS3 Subjects, 119 Topics):**
  * Starlight Constellation SVG view (with 3 sky themes, responsive horizontal/vertical layout, strand filters, and prerequisite/dependent/confusable beam highlighting) plus a List/Audit view.
  * Year 7 *Unverified* nodes (auto-verified via implicit prerequisite credit), Year 8 active nodes, Year 9 *Fog of War* with *"We did this in class"* unlock, **Guided Smart FSRS Daily Queue**, and **Holiday Mode**.
* **77/77 (100%) Live Verified STEM Topics (31/31 KS3 Maths + 31/31 KS3 Science + 15/15 KS3 Computing):**
  * 55 seeded, unit-tested TypeScript question generators across difficulty tiers 1–3, all verified via the Automated Verification Gate (Zod + Compute Engine self-check + non-equivalent misconception distractors).
  * Practice Arena with **Free Response** (visual **MathLive `<math-field>`** with offline bundled KaTeX fonts, `mhchem` chemical notation, curated per-mode touch keypad, and optional iPad Touch Palette), **Multiple Choice**, **Spot the Mistake**, **Faded Examples**, **Paper Mode Self-Check** (with photo/camera upload & Vision transcription check), 2-step progressive hints, DEG-mode **Scientific Calculator**, and private local `<canvas>` scratchpad.
* **Games, Diagnostics & Multi-Subject Labs:**
  * Unassisted **Test Out** diagnostic (3 medium-to-hard questions → 12-day FSRS verification window).
  * **Mini-Quiz ("Practice for a Test")**, **5×5 Jeopardy Board**, and **Exam Countdown** (with post-test score vs FSRS forecast calibration) for Maths, Science, and Computing.
  * **60-Second Fluency Sprint** restricted strictly to declarative Principles and already-Strong skills.
  * **Interactive Lab** across all 7 subjects: Principle Flashcards, Cloze Deletion active recall, built-in & parent-uploaded SVG/image **Pin & Label** diagrams, topic-specific **History Chronological Timelines**, **Reference Materials & Extracts**, and **UK Command-Word Rubric Marking** (*State / Describe / Explain / Compare / Evaluate*).
* **Respectful Parent Dashboard & AI Pipeline:**
  * 7-subject term-plan mastery heatmap, recurring misconception patterns, Learning Flag Queue, separate Question Quality Queue, Diff-Safe Syllabus Importer, Pass-2 Cross-Year Linker, Auto-Verified Template Bank Inspector, **Pin & Label Studio**, **Reference Materials Manager**, JSON backup export, Vault BYOK key RPC, and scheduled Weekly Email Digest (`/api/cron/weekly-digest`).
  * Server-side Claude wrapper (BYOK key, Haiku/Sonnet routing, prompt caching, GBP cost tracking, monthly spend cap, and graceful deterministic fallback).
  * iOS Safari–safe offline sync queue flushing on foreground & online reconnect events.

## Quick Start (Local Demo Mode)

No Supabase or Anthropic credentials are required to run the full app locally (progress persists in `localStorage`):

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

## Running Tests & Typecheck

```bash
pnpm test
npx tsc --noEmit
pnpm build
```

## Connecting Supabase, Vercel & Optional AI / Email

See [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) for the complete step-by-step production runbook (including Vercel CLI deployment, `/api/health` verification, and real iPad/iPhone Safari PWA QA).

Quick summary:
1. Create a Supabase project in a UK/EU region (`eu-west-2` London recommended).
2. In the **Supabase SQL Editor**, run in order:
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_rls_and_vault.sql`
   3. `supabase/migrations/0003_vault_key_rpc.sql`
   4. `supabase/migrations/0004_data_api_grants.sql`
   5. `supabase/seed/tggs_ks3_syllabus.sql`
3. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
4. Run `pnpm bootstrap:household` to create your Parent (email/password) and Student (username + PIN) accounts linked to the seeded household.
5. Verify at `http://localhost:3000/api/health`, then deploy with `vercel --prod`.
