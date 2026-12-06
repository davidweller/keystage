-- ============================================================================
-- Keystage — Row-Level Security (RLS) & Vault Helpers (PRD v0.3)
-- Strict household_id isolation + Parent vs. Student role separation
-- ============================================================================

-- Helper functions executed as SECURITY DEFINER to read current user's household/role safely
create or replace function public.current_household_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select household_id from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_parent()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'parent'
  );
$$;

create or replace function public.student_in_my_household(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = target_student_id
      and p.household_id = public.current_household_id()
  );
$$;

create or replace function public.subject_in_my_household(target_subject_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.subjects s
    where s.id = target_subject_id
      and s.household_id = public.current_household_id()
  );
$$;

create or replace function public.topic_in_my_household(target_topic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.topics t
    join public.subjects s on s.id = t.subject_id
    where t.id = target_topic_id
      and s.household_id = public.current_household_id()
  );
$$;

-- Enable RLS on all tables
alter table public.households enable row level security;
alter table public.profiles enable row level security;
alter table public.student_settings enable row level security;
alter table public.subjects enable row level security;
alter table public.topics enable row level security;
alter table public.student_topic_state enable row level security;
alter table public.topic_links enable row level security;
alter table public.reference_materials enable row level security;
alter table public.principles enable row level security;
alter table public.skills enable row level security;
alter table public.skill_principles enable row level security;
alter table public.questions enable row level security;
alter table public.question_skills enable row level security;
alter table public.review_state enable row level security;
alter table public.sessions enable row level security;
alter table public.attempts enable row level security;
alter table public.flags enable row level security;
alter table public.question_reports enable row level security;
alter table public.rewards_unlocked enable row level security;
alter table public.ai_settings enable row level security;
alter table public.ai_usage_logs enable row level security;

-- ----------------------------------------------------------------------------
-- Households & Profiles
-- ----------------------------------------------------------------------------
create policy "households_select_own" on public.households
  for select using (id = public.current_household_id());

create policy "households_update_parent" on public.households
  for update using (id = public.current_household_id() and public.is_parent());

create policy "profiles_select_household" on public.profiles
  for select using (household_id = public.current_household_id());

create policy "profiles_update_self_or_parent" on public.profiles
  for update using (
    id = auth.uid() or (household_id = public.current_household_id() and public.is_parent())
  );

-- ----------------------------------------------------------------------------
-- Student Settings (Student owns their goals/theme; Parent can configure thresholds)
-- ----------------------------------------------------------------------------
create policy "student_settings_select" on public.student_settings
  for select using (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  );

create policy "student_settings_upsert" on public.student_settings
  for all using (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  )
  with check (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  );

-- ----------------------------------------------------------------------------
-- Curriculum Tables (Household reads; Parent writes)
-- ----------------------------------------------------------------------------
create policy "subjects_select_household" on public.subjects
  for select using (household_id = public.current_household_id());

create policy "subjects_write_parent" on public.subjects
  for all using (household_id = public.current_household_id() and public.is_parent())
  with check (household_id = public.current_household_id() and public.is_parent());

create policy "topics_select_household" on public.topics
  for select using (public.subject_in_my_household(subject_id));

create policy "topics_write_parent" on public.topics
  for all using (public.subject_in_my_household(subject_id) and public.is_parent())
  with check (public.subject_in_my_household(subject_id) and public.is_parent());

create policy "topic_links_select_household" on public.topic_links
  for select using (public.topic_in_my_household(topic_id));

create policy "topic_links_write_parent" on public.topic_links
  for all using (public.topic_in_my_household(topic_id) and public.is_parent())
  with check (
    public.topic_in_my_household(topic_id)
    and public.topic_in_my_household(related_topic_id)
    and public.is_parent()
  );

create policy "reference_materials_select_household" on public.reference_materials
  for select using (household_id = public.current_household_id());

create policy "reference_materials_write_parent" on public.reference_materials
  for all using (household_id = public.current_household_id() and public.is_parent())
  with check (household_id = public.current_household_id() and public.is_parent());

create policy "principles_select_household" on public.principles
  for select using (public.topic_in_my_household(topic_id));

create policy "principles_write_parent" on public.principles
  for all using (public.topic_in_my_household(topic_id) and public.is_parent())
  with check (public.topic_in_my_household(topic_id) and public.is_parent());

create policy "skills_select_household" on public.skills
  for select using (public.topic_in_my_household(topic_id));

create policy "skills_write_parent" on public.skills
  for all using (public.topic_in_my_household(topic_id) and public.is_parent())
  with check (public.topic_in_my_household(topic_id) and public.is_parent());

create policy "skill_principles_select_household" on public.skill_principles
  for select using (
    exists (
      select 1 from public.skills sk
      where sk.id = skill_id and public.topic_in_my_household(sk.topic_id)
    )
  );

create policy "skill_principles_write_parent" on public.skill_principles
  for all using (
    public.is_parent() and exists (
      select 1 from public.skills sk
      where sk.id = skill_id and public.topic_in_my_household(sk.topic_id)
    )
  );

create policy "questions_select_household" on public.questions
  for select using (
    (primary_skill_id is not null and exists (
      select 1 from public.skills sk where sk.id = primary_skill_id and public.topic_in_my_household(sk.topic_id)
    ))
    or
    (principle_id is not null and exists (
      select 1 from public.principles pr where pr.id = principle_id and public.topic_in_my_household(pr.topic_id)
    ))
  );

create policy "questions_write_parent" on public.questions
  for all using (
    public.is_parent() and (
      (primary_skill_id is not null and exists (
        select 1 from public.skills sk where sk.id = primary_skill_id and public.topic_in_my_household(sk.topic_id)
      ))
      or
      (principle_id is not null and exists (
        select 1 from public.principles pr where pr.id = principle_id and public.topic_in_my_household(pr.topic_id)
      ))
    )
  );

create policy "question_skills_select_household" on public.question_skills
  for select using (
    exists (select 1 from public.skills sk where sk.id = skill_id and public.topic_in_my_household(sk.topic_id))
  );

create policy "question_skills_write_parent" on public.question_skills
  for all using (
    public.is_parent() and exists (
      select 1 from public.skills sk where sk.id = skill_id and public.topic_in_my_household(sk.topic_id)
    )
  );

-- ----------------------------------------------------------------------------
-- Student Learning State, Sessions, Attempts, Flags & Rewards
-- ----------------------------------------------------------------------------
create policy "student_topic_state_access" on public.student_topic_state
  for all using (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  )
  with check (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  );

create policy "review_state_access" on public.review_state
  for all using (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  )
  with check (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  );

create policy "sessions_access" on public.sessions
  for all using (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  )
  with check (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  );

create policy "attempts_select" on public.attempts
  for select using (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  );

create policy "attempts_insert_student" on public.attempts
  for insert with check (student_id = auth.uid());

create policy "flags_access" on public.flags
  for all using (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  )
  with check (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  );

create policy "question_reports_select_household" on public.question_reports
  for select using (household_id = public.current_household_id());

create policy "question_reports_insert_household" on public.question_reports
  for insert with check (
    household_id = public.current_household_id() and reported_by = auth.uid()
  );

create policy "question_reports_update_parent" on public.question_reports
  for update using (household_id = public.current_household_id() and public.is_parent());

create policy "rewards_unlocked_select" on public.rewards_unlocked
  for select using (
    student_id = auth.uid() or (public.is_parent() and public.student_in_my_household(student_id))
  );

create policy "rewards_unlocked_insert_student" on public.rewards_unlocked
  for insert with check (student_id = auth.uid());

-- ----------------------------------------------------------------------------
-- AI Settings & Usage Ledger (Parent-only!)
-- ----------------------------------------------------------------------------
create policy "ai_settings_parent_only" on public.ai_settings
  for all using (
    household_id = public.current_household_id() and public.is_parent()
  )
  with check (
    household_id = public.current_household_id() and public.is_parent()
  );

create policy "ai_usage_logs_select_parent" on public.ai_usage_logs
  for select using (
    household_id = public.current_household_id() and public.is_parent()
  );

-- Note: ai_usage_logs inserts happen server-side via service_role in the Claude wrapper.

-- ============================================================================
-- Helper RPC: Current Month AI Spend (atomic ledger aggregation)
-- ============================================================================
create or replace function public.get_household_monthly_ai_spend(target_household_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(cost_gbp), 0)
  from public.ai_usage_logs
  where household_id = target_household_id
    and created_at >= date_trunc('month', now());
$$;

-- ============================================================================
-- Helper RPC: Quarantine reported question automatically (trigger)
-- ============================================================================
create or replace function public.quarantine_reported_question()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.questions
    set status = 'quarantined'
    where id = new.question_id and status <> 'retired';

  if new.attempt_id is not null then
    update public.attempts
      set excluded_from_escalation = true
      where id = new.attempt_id;
  end if;

  return new;
end;
$$;

create trigger trg_question_reports_quarantine
  after insert on public.question_reports
  for each row execute function public.quarantine_reported_question();
