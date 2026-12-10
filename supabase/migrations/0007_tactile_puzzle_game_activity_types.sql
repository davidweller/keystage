-- ============================================================================
-- Migration 0007: Add 'expression_forge', 'match_up', 'grid_hunt', and
-- 'balance_scale' to public.attempts.activity_type
-- ============================================================================

alter table public.attempts
  drop constraint if exists attempts_activity_type_check;

alter table public.attempts
  add constraint attempts_activity_type_check
  check (activity_type in (
    'flashcard',
    'free_response',
    'mcq',
    'worked_example',
    'faded_example',
    'spot_the_mistake',
    'be_the_examiner',
    'method_triage',
    'step_scramble',
    'expression_forge',
    'match_up',
    'grid_hunt',
    'balance_scale',
    'jeopardy',
    'connections_wall',
    'fluency_sprint',
    'paper_self_check',
    'mini_quiz',
    'test_out'
  ));
