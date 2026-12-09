# Keystage — Production Deployment & Pilot Launch Runbook

This guide walks through provisioning Keystage on **Supabase (UK/EU `eu-west-2`)** + **Vercel** + optional **Anthropic Claude (BYOK)** & **Resend Weekly Digest**, plus the real-device **iPad/iPhone Safari PWA QA** and **2–3 week Pilot tuning** checklist.

---

## 1. Provision UK/EU Supabase Project (~5 mins)

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and click **New project**.
2. Choose **Region: Europe (London — `eu-west-2`)** (keeps family/student learning data in the UK/EU).
3. Wait ~2 minutes for Postgres to provision, then open **SQL Editor** and run these 5 files **in exact order**:
   1. `supabase/migrations/0001_initial_schema.sql` — 21 tables (full FSRS `review_state`, multi-year topics, flags, AI usage logs)
   2. `supabase/migrations/0002_rls_and_vault.sql` — 37 household-scoped Row-Level Security policies
   3. `supabase/migrations/0003_vault_key_rpc.sql` — `upsert_household_anthropic_key` Vault RPC
   4. `supabase/migrations/0004_data_api_grants.sql` — explicit `authenticated` + `service_role` Data API grants & RPC hardening
   5. `supabase/seed/tggs_ks3_syllabus.sql` — idempotent TGGS KS3 syllabus seed (7 subjects, 119 topics, 148 principles, 127 skills, 269 links)
4. Open **Project Settings → API** and note:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **anon / public key** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - **service_role secret key** (`SUPABASE_SERVICE_ROLE_KEY` — server-only, never expose client-side!)
5. Open **Authentication → Providers → Email**:
   - Keep **Email** enabled.
   - Because this is a private household workspace, you can disable **Confirm email** (or leave it on — our bootstrap script auto-confirms both Parent and Student accounts).

---

## 2. Bootstrap Your Household, Parent & Student Accounts (~2 mins)

1. Copy `.env.example` to `.env.local` (gitignored!) and paste your 3 Supabase keys:
   ```bash
   cp .env.example .env.local
   ```
2. Run the interactive bootstrap script:
   ```bash
   pnpm bootstrap:household
   ```
   This reuses the seeded household, creates your **Parent** account (email + password) and **Student** account (`username` + 4–6 digit quick PIN), links them in `public.profiles`, and initialises `public.student_settings`.
3. Verify locally before deploying:
   ```bash
   pnpm dev
   ```
   - Open `http://localhost:3000/api/health` → confirm `"mode": "supabase"`, `"reachable": true`, `"seeded": true`, `"subjects_count": 7`, `"topics_count": 119`.
   - Open `http://localhost:3000/login` → test signing in as both **Student (Username + PIN)** and **Parent (Email)**.

---

## 3. Deploy to Vercel (~5 mins)

Generate a strong random `CRON_SECRET` first (PowerShell or OpenSSL):

```powershell
# PowerShell:
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

### Option A — Deploy via Vercel CLI (already installed!)
```bash
vercel login
vercel link
```
Add your Production environment variables (via `vercel env add` or the Vercel Dashboard → **Project Settings → Environment Variables**):

| Variable | Required? | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | From Supabase Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes** | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Server-only (used by `/api/health`, `/api/cron/weekly-digest`) |
| `CRON_SECRET` | **Yes** | Random 32-byte secret protecting Sunday digest cron |
| `ANTHROPIC_API_KEY` | Optional | Or store encrypted per-household in Supabase Vault via **Parent Dashboard → AI & Digest** |
| `RESEND_API_KEY` | Optional | Free tier covers Sunday parent weekly digest emails |
| `EMAIL_FROM` | Optional | Verified sender, e.g. `Keystage <digest@yourdomain.com>` |
| `DIGEST_TO_EMAIL` | Optional | Parent email address receiving the Sunday 18:00 UTC digest |

Then ship to production:
```bash
vercel --prod
```

### Option B — Connect GitHub Auto-Deploy
1. Go to [vercel.com/new](https://vercel.com/new) and import `davidweller/keystage`.
2. Add the environment variables from the table above.
3. Click **Deploy** — `vercel.json` automatically registers the Sunday `18:00 UTC` cron job for `/api/cron/weekly-digest`.

### Post-Deploy Verification
1. Visit `https://<your-app>.vercel.app/api/health`:
   - Confirm `"ok": true`, `"mode": "supabase"`, `"database.reachable": true`, `"database.seeded": true`.
2. Visit `https://<your-app>.vercel.app/login`:
   - Sign in as Parent → open **Parent Dashboard** → optionally paste your BYOK Anthropic key into **AI Settings** (encrypted via Supabase Vault RPC) and set your monthly GBP cap (default £10).
   - Sign in as Student → complete the 5-minute onboarding modal and answer 1 question → refresh the page to verify Supabase persistence!

---

## 4. Real iPad & iPhone Safari PWA QA Checklist

Open your live HTTPS Vercel URL in **Safari on iPad / iPhone** (must be Safari — Chrome on iOS cannot install standalone PWAs):

1. **Install to Home Screen:**
   - Tap **Share → Add to Home Screen** → confirm the indigo-to-sky **Keystage "K"** icon (`apple-touch-icon.png`) renders crisply (not a blurred screenshot).
   - Launch from the Home Screen → confirm standalone full-screen mode (no Safari address bar).
2. **Touch & MathLive Ergonomics:**
   - Open a Maths topic (`Fractions` or `Quadratics`) in **Free Response** mode.
   - Tap inside the **MathLive `<math-field>`** → confirm our curated per-mode `MathKeypad` works cleanly WITHOUT triggering unwanted iOS keyboard zoom/jump.
   - Test tapping `a/b`, `x²`, `× 10ⁿ`, and the optional **Touch Palette** button.
   - Test a Science topic → confirm SI unit chips (`m/s`, `N`, `J`) and `mhchem` keys (`ce{}`, `→`, `H₂O`) insert cleanly.
   - Open **Scratchpad** → test Apple Pencil / finger drawing without scrolling the page (`touch-none`).
3. **Offline Sync Resilience (iOS Safari):**
   - Switch on Airplane Mode → answer 2 practice questions → confirm they queue cleanly.
   - Disable Airplane Mode & return to the app → confirm `visibilitychange` / `online` flushes queued attempts to `/api/state` cleanly.

---

## 5. Pilot v1 Tuning (First 2–3 Weeks)

After 2–3 weeks of real household use (15–20 mins/day):

- **Check daily session length & fatigue:** Adjust `daily_time_budget_mins` (default 15 mins) in Student Settings if sessions feel rushed or too long.
- **Check FSRS target retention:** Default is `0.88` (88%). If reviews pile up too fast, nudge to `0.85`; if recall feels shaky before class tests, raise to `0.90`.
- **Check Rescue Mission cadence:** Verify at most 1 Rescue Mission appears per session and doesn't feel demoralising.
- **Audit Question Quality Queue vs Learning Flag Queue:** Any ambiguous prompt reported by the student stays quarantined in Question Quality; genuine concept blockers appear in Learning Flags for a calm parent chat.
- **Student Preference Check-in:** Ask which modes feel most helpful (Free Response vs Spot the Mistake vs Faded Examples vs Mini-Quiz / Jeopardy / Fluency Sprint) and tune the default mix accordingly.
