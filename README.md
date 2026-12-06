# Keystage — KS3 Smart Revision App

Evidence-based KS3 revision PWA combining modality-weighted FSRS spaced repetition (`ts-fsrs`), a visual multi-year skill tree, deterministic KS3 Maths & Science verification (`@cortex-js/compute-engine`), safe version-controlled question templates, and respectful parent oversight.

See [Keystage PRD.md](./Keystage%20PRD.md) (Draft v0.3) for full product and technical specifications.

## Quick Start (Local Demo Mode)

No Supabase credentials are required to test the skill tree, template generators, Compute Engine grader, FSRS engine, and parent dashboard locally:

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000` in your browser.

## Running Unit Tests

```bash
pnpm test
```

## Connecting Supabase (UK/EU Region Recommended)

1. Create a new Supabase project in a UK/EU region (`eu-west-2` London recommended).
2. In the **Supabase SQL Editor**, run the migrations in order:
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_rls_and_vault.sql`
   3. *(Optional sample data)* `supabase/seed/ks3_maths_sample.sql`
3. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Restart `pnpm dev`.
