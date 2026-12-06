-- ============================================================================
-- Keystage (KS3 Revision App) — Initial Schema Migration (PRD v0.3)
-- Target: Supabase Postgres (UK/EU region recommended)
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger function for updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. Households, Profiles & Student Settings
-- ============================================================================

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'My Household',
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  role text not null check (role in ('parent', 'student')),
  display_name text not null,
  linked_parent_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_household on public.profiles(household_id);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create table if not exists public.student_settings (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  daily_time_budget_mins integer not null default 15 check (daily_time_budget_mins between 5 and 90),
  target_retention numeric(4,3) not null default 0.880 check (target_retention between 0.700 and 0.970),
  rescue_recall_threshold numeric(4,3) not null default 0.700 check (rescue_recall_threshold between 0.500 and 0.850),
  holiday_mode_start date,
  holiday_mode_end date,
  escalation_config_json jsonb not null default '{
    "stage1_fail_count": 3,
    "stage1_rolling_window": 5,
    "stage1_variant_count": 4,
    "stage2_pass_threshold": 0.50
  }'::jsonb,
  active_theme text not null default 'aurora',
  avatar_id text not null default 'owl',
  onboarding_completed boolean not null default false,
  updated_at timestamptz not null default now()
);

create trigger trg_student_settings_updated_at
  before update on public.student_settings
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 2. Multi-Year Curriculum (Subjects, Topics, Links, Reference Materials)
-- ============================================================================

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  slug text not null,
  name text not null,
  tree_layout_type text not null default 'prerequisite_tree'
    check (tree_layout_type in ('prerequisite_tree', 'parallel_science', 'thematic_clusters', 'timeline_spine')),
  settings_json jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, slug)
);

create index if not exists idx_subjects_household on public.subjects(household_id);

create trigger trg_subjects_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  parent_topic_id uuid references public.topics(id) on delete set null,
  slug text not null,
  title text not null,
  year_group smallint not null check (year_group in (7, 8, 9)),
  school_term text not null,
  order_index integer not null default 0,
  recap_markdown text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subject_id, slug)
);

create index if not exists idx_topics_subject_year on public.topics(subject_id, year_group, order_index);

create trigger trg_topics_updated_at
  before update on public.topics
  for each row execute function public.set_updated_at();

create table if not exists public.student_topic_state (
  student_id uuid not null references public.profiles(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  unlock_state text not null default 'locked'
    check (unlock_state in ('locked', 'unverified', 'unlocked')),
  unlocked_via text
    check (unlocked_via in ('term_date', 'in_class', 'test_out', 'prerequisite_credit', 'parent_override')),
  updated_at timestamptz not null default now(),
  primary key (student_id, topic_id)
);

create trigger trg_student_topic_state_updated_at
  before update on public.student_topic_state
  for each row execute function public.set_updated_at();

create table if not exists public.topic_links (
  topic_id uuid not null references public.topics(id) on delete cascade,
  related_topic_id uuid not null references public.topics(id) on delete cascade,
  link_type text not null check (link_type in ('prerequisite', 'confusable_with')),
  created_at timestamptz not null default now(),
  primary key (topic_id, related_topic_id, link_type),
  check (topic_id <> related_topic_id)
);

create index if not exists idx_topic_links_related on public.topic_links(related_topic_id, link_type);

create table if not exists public.reference_materials (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  material_type text not null check (material_type in ('set_text', 'case_study', 'historical_source')),
  title text not null,
  author_or_source text,
  pasted_extracts text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_reference_materials_updated_at
  before update on public.reference_materials
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 3. Principles, Skills & Reusable Question Bank
-- ============================================================================

create table if not exists public.principles (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  slug text not null,
  prompt text not null,
  answer text not null,
  worked_example text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (topic_id, slug)
);

create trigger trg_principles_updated_at
  before update on public.principles
  for each row execute function public.set_updated_at();

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  slug text not null,
  description text not null,
  difficulty_band text not null default 'core' check (difficulty_band in ('foundation', 'core', 'extension')),
  misconception_tags_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (topic_id, slug)
);

create trigger trg_skills_updated_at
  before update on public.skills
  for each row execute function public.set_updated_at();

create table if not exists public.skill_principles (
  skill_id uuid not null references public.skills(id) on delete cascade,
  principle_id uuid not null references public.principles(id) on delete cascade,
  primary key (skill_id, principle_id)
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  primary_skill_id uuid references public.skills(id) on delete cascade,
  principle_id uuid references public.principles(id) on delete cascade,
  reference_material_id uuid references public.reference_materials(id) on delete set null,
  question_type text not null check (question_type in (
    'flashcard',
    'free_response',
    'mcq',
    'worked_problem',
    'spot_the_mistake',
    'pin_and_label',
    'cloze',
    'timeline',
    'short_written'
  )),
  prompt_markdown text not null,
  diagram_spec jsonb,
  answer_spec jsonb not null,
  worked_solution_steps jsonb not null default '[]'::jsonb,
  faded_step_indices integer[] not null default '{}',
  distractors_json jsonb not null default '[]'::jsonb,
  -- Safe version-controlled TypeScript generator reference (never eval'd JS!)
  template_id text,
  template_params_json jsonb,
  difficulty smallint not null default 2 check (difficulty between 1 and 3),
  calculator_allowed boolean not null default false,
  command_word text,
  mark_value smallint not null default 1 check (mark_value between 1 and 12),
  source text not null default 'ai' check (source in ('ai', 'template', 'parent', 'seed')),
  status text not null default 'draft'
    check (status in ('draft', 'verified_auto', 'approved', 'quarantined', 'retired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (primary_skill_id is not null or principle_id is not null)
);

create index if not exists idx_questions_skill_status on public.questions(primary_skill_id, status, difficulty);
create index if not exists idx_questions_principle_status on public.questions(principle_id, status);

create trigger trg_questions_updated_at
  before update on public.questions
  for each row execute function public.set_updated_at();

create table if not exists public.question_skills (
  question_id uuid not null references public.questions(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  is_primary boolean not null default false,
  primary key (question_id, skill_id)
);

-- ============================================================================
-- 4. Learning Engine: FSRS Review State, Sessions, Attempts, Flags & Reports
-- ============================================================================

create table if not exists public.review_state (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  principle_id uuid references public.principles(id) on delete cascade,
  skill_id uuid references public.skills(id) on delete cascade,
  status text not null default 'active'
    check (status in ('unverified', 'active', 'paused_flagged')),
  difficulty_tier smallint not null default 1 check (difficulty_tier between 1 and 3),
  -- Full ts-fsrs Card fields
  fsrs_state smallint not null default 0 check (fsrs_state between 0 and 3), -- 0=New,1=Learning,2=Review,3=Relearning
  stability double precision not null default 0,
  difficulty double precision not null default 0,
  reps integer not null default 0,
  lapses integer not null default 0,
  elapsed_days integer not null default 0,
  scheduled_days integer not null default 0,
  learning_steps integer not null default 0,
  due_date timestamptz not null default now(),
  last_review timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Enforce non-polymorphic XOR foreign key
  constraint chk_review_state_item_xor check (
    (principle_id is not null and skill_id is null) or
    (principle_id is null and skill_id is not null)
  )
);

create unique index if not exists uq_review_state_student_principle
  on public.review_state(student_id, principle_id)
  where principle_id is not null;

create unique index if not exists uq_review_state_student_skill
  on public.review_state(student_id, skill_id)
  where skill_id is not null;

create index if not exists idx_review_state_due
  on public.review_state(student_id, status, due_date);

create trigger trg_review_state_updated_at
  before update on public.review_state
  for each row execute function public.set_updated_at();

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null default 'daily'
    check (mode in ('daily', 'mini_quiz', 'test_out', 'recap')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_ms integer not null default 0,
  activities_used_json jsonb not null default '[]'::jsonb,
  rescue_mission_completed boolean not null default false
);

create index if not exists idx_sessions_student_started on public.sessions(student_id, started_at desc);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.sessions(id) on delete set null,
  student_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid references public.questions(id) on delete set null,
  skill_id uuid references public.skills(id) on delete set null,
  principle_id uuid references public.principles(id) on delete set null,
  -- Immutable snapshot of the exact rendered prompt, params & expected answer
  rendered_instance_json jsonb not null,
  activity_type text not null check (activity_type in (
    'flashcard',
    'free_response',
    'mcq',
    'worked_example',
    'faded_example',
    'spot_the_mistake',
    'jeopardy',
    'fluency_sprint',
    'paper_self_check',
    'mini_quiz',
    'test_out'
  )),
  answer_given text,
  steps_json jsonb,
  hints_used smallint not null default 0 check (hints_used between 0 and 5),
  correct boolean not null,
  confidence text check (confidence in ('low', 'medium', 'high')),
  time_taken_ms integer not null default 0,
  misconception_tag text,
  error_label text check (error_label in ('likely_slip', 'likely_misconception')),
  error_explanation text,
  excluded_from_escalation boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_attempts_student_skill_created
  on public.attempts(student_id, skill_id, created_at desc);
create index if not exists idx_attempts_session
  on public.attempts(session_id);

create table if not exists public.flags (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  stage smallint not null default 3 check (stage between 1 and 3),
  raised_by text not null check (raised_by in ('system', 'student')),
  student_note text,
  evidence_json jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolution_type text check (resolution_type in ('parent', 'student_self_retry')),
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_flags_student_status on public.flags(student_id, status);

create table if not exists public.question_reports (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  attempt_id uuid references public.attempts(id) on delete set null,
  reported_by uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('wrong_answer', 'typo', 'unclear_diagram', 'wrong_topic', 'other')),
  notes text,
  status text not null default 'quarantined' check (status in ('quarantined', 'fixed', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_question_reports_updated_at
  before update on public.question_reports
  for each row execute function public.set_updated_at();

create table if not exists public.rewards_unlocked (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  milestone_slug text not null,
  reward_type text not null check (reward_type in ('theme', 'avatar', 'badge', 'skin')),
  reward_id text not null,
  unlocked_at timestamptz not null default now(),
  unique (student_id, milestone_slug)
);

-- ============================================================================
-- 5. AI Settings (BYOK via Vault) & Immutable Usage Ledger
-- ============================================================================

create table if not exists public.ai_settings (
  parent_id uuid primary key references public.profiles(id) on delete cascade,
  household_id uuid not null unique references public.households(id) on delete cascade,
  -- Points to vault.secrets.id (never store plaintext API key here)
  vault_secret_id uuid,
  key_last_four text,
  key_validated_at timestamptz,
  monthly_cap_gbp numeric(8,2) not null default 10.00 check (monthly_cap_gbp >= 0),
  model_routing_json jsonb not null default '{
    "lightweight": "claude-haiku-4-5",
    "generation": "claude-sonnet-4-5",
    "rubric": "claude-sonnet-4-5",
    "vision": "claude-sonnet-4-5"
  }'::jsonb,
  updated_at timestamptz not null default now()
);

create trigger trg_ai_settings_updated_at
  before update on public.ai_settings
  for each row execute function public.set_updated_at();

create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid references public.profiles(id) on delete set null,
  purpose text not null check (purpose in (
    'syllabus_import',
    'cross_year_linking',
    'question_generation',
    'error_classification',
    'rubric_marking',
    'vision_working_check'
  )),
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cached_tokens integer not null default 0,
  cost_gbp numeric(10,6) not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_usage_household_month
  on public.ai_usage_logs(household_id, created_at desc);
