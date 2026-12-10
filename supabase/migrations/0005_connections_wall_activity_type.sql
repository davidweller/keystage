-- ============================================================================
-- Migration 0005: Add 'connections_wall' to public.attempts.activity_type
-- Supports Only Connect / Connections Wall (4x4 Grid) recognition attempts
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
    'jeopardy',
    'connections_wall',
    'fluency_sprint',
    'paper_self_check',
    'mini_quiz',
    'test_out'
  ));
