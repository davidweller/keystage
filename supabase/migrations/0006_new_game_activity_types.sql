-- ============================================================================
-- Migration 0006: Add 'be_the_examiner', 'method_triage', and 'step_scramble'
-- to public.attempts.activity_type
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
    'jeopardy',
    'connections_wall',
    'fluency_sprint',
    'paper_self_check',
    'mini_quiz',
    'test_out'
  ));
