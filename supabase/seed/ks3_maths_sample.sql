-- ============================================================================
-- Keystage — Sample KS3 Maths Seed (Years 7–9)
-- Replace :household_id with your created household UUID when running in Supabase SQL Editor.
-- ============================================================================

do $$
declare
  v_household_id uuid;
  v_maths_id uuid;
  v_t_y7_angles uuid;
  v_t_y7_fractions uuid;
  v_t_y8_parallel uuid;
  v_t_y8_linear uuid;
  v_t_y8_factorising uuid;
  v_t_y9_std_form uuid;
  v_p_alt_angles uuid;
  v_p_cointerior uuid;
  v_s_parallel uuid;
  v_s_linear uuid;
  v_s_factorise uuid;
  v_s_fractions uuid;
begin
  insert into public.households (name)
  values ('Demo Household')
  returning id into v_household_id;

  insert into public.subjects (household_id, slug, name, tree_layout_type)
  values (v_household_id, 'ks3-maths', 'Maths', 'prerequisite_tree')
  returning id into v_maths_id;

  -- Year 7 topics (default to unverified per student)
  insert into public.topics (subject_id, slug, title, year_group, school_term, order_index, recap_markdown)
  values (
    v_maths_id, 'y7-maths-angles-straight-line', 'Angles on a Straight Line & Around a Point', 7, 'Year 7 Spring 1', 1,
    'Angles on a straight line add to **180°**. Angles around a point add to **360°**. Vertically opposite angles are **equal**.'
  ) returning id into v_t_y7_angles;

  insert into public.topics (subject_id, slug, title, year_group, school_term, order_index, recap_markdown)
  values (
    v_maths_id, 'y7-maths-fractions-add-sub', 'Adding & Subtracting Fractions', 7, 'Year 7 Autumn 2', 2,
    'Always find a **common denominator** first. Never add the denominators directly, and simplify your final fraction.'
  ) returning id into v_t_y7_fractions;

  -- Year 8 topics
  insert into public.topics (subject_id, slug, title, year_group, school_term, order_index, recap_markdown)
  values (
    v_maths_id, 'y8-maths-angles-parallel-lines', 'Angles in Parallel Lines', 8, 'Year 8 Autumn 2', 3,
    '**Alternate (Z) angles** are equal. **Corresponding (F) angles** are equal. **Co-interior (C) angles** add up to **180°**.'
  ) returning id into v_t_y8_parallel;

  insert into public.topics (subject_id, slug, title, year_group, school_term, order_index, recap_markdown)
  values (
    v_maths_id, 'y8-maths-linear-equations', 'Solving Two-Step Linear Equations', 8, 'Year 8 Autumn 1', 4,
    'Use **inverse operations** on both sides in reverse BIDMAS order: undo addition/subtraction first, then multiplication/division.'
  ) returning id into v_t_y8_linear;

  insert into public.topics (subject_id, slug, title, year_group, school_term, order_index, recap_markdown)
  values (
    v_maths_id, 'y8-maths-factorising-single-bracket', 'Factorising Single Brackets', 8, 'Year 8 Spring 1', 5,
    'Find the **highest common factor (HCF)** of all terms, place it outside the bracket, and divide each term by the HCF.'
  ) returning id into v_t_y8_factorising;

  -- Year 9 topic (locked / fog of war by default)
  insert into public.topics (subject_id, slug, title, year_group, school_term, order_index, recap_markdown)
  values (
    v_maths_id, 'y9-maths-standard-form', 'Standard Form', 9, 'Year 9 Autumn 1', 6,
    'Standard form is written as $a \times 10^n$ where $1 \le a < 10$ and $n$ is an integer.'
  ) returning id into v_t_y9_std_form;

  -- Prerequisite & confusable links
  insert into public.topic_links (topic_id, related_topic_id, link_type) values
    (v_t_y8_parallel, v_t_y7_angles, 'prerequisite'),
    (v_t_y8_linear, v_t_y7_fractions, 'prerequisite'),
    (v_t_y8_factorising, v_t_y8_linear, 'confusable_with');

  -- Principles
  insert into public.principles (topic_id, slug, prompt, answer, worked_example)
  values (
    v_t_y8_parallel, 'alternate-angles-rule',
    'What is the relationship between alternate (Z) angles on parallel lines?',
    'Alternate angles are equal.',
    'If one interior angle is 65°, the alternate angle is also 65°.'
  ) returning id into v_p_alt_angles;

  insert into public.principles (topic_id, slug, prompt, answer, worked_example)
  values (
    v_t_y8_parallel, 'cointerior-angles-rule',
    'What is the relationship between co-interior (C) angles on parallel lines?',
    'Co-interior angles sum to 180°.',
    'If one co-interior angle is 110°, the other is 180° − 110° = 70°.'
  ) returning id into v_p_cointerior;

  -- Skills
  insert into public.skills (topic_id, slug, description, difficulty_band, misconception_tags_json)
  values (
    v_t_y8_parallel, 'find-missing-angle-parallel-lines',
    'Calculate a missing angle using alternate, corresponding, or co-interior rules.',
    'core',
    '["confused-alternate-cointerior", "assumed-angles-add-to-90", "stated-straight-line-total"]'::jsonb
  ) returning id into v_s_parallel;

  insert into public.skills (topic_id, slug, description, difficulty_band, misconception_tags_json)
  values (
    v_t_y8_linear, 'solve-two-step-linear-equation',
    'Solve linear equations of the form ax + b = c.',
    'core',
    '["added-instead-of-subtracted", "divided-before-undoing-constant", "sign-error"]'::jsonb
  ) returning id into v_s_linear;

  insert into public.skills (topic_id, slug, description, difficulty_band, misconception_tags_json)
  values (
    v_t_y8_factorising, 'factorise-single-bracket-linear',
    'Factorise linear expressions completely into a single bracket.',
    'core',
    '["did-not-extract-hcf", "expanded-instead-of-factorised"]'::jsonb
  ) returning id into v_s_factorise;

  insert into public.skills (topic_id, slug, description, difficulty_band, misconception_tags_json)
  values (
    v_t_y7_fractions, 'add-fractions-unlike-denominators',
    'Add two fractions with different denominators and give the answer in simplest form.',
    'core',
    '["added-denominators-directly", "unsimplified-fraction"]'::jsonb
  ) returning id into v_s_fractions;

  insert into public.skill_principles (skill_id, principle_id) values
    (v_s_parallel, v_p_alt_angles),
    (v_s_parallel, v_p_cointerior);
end $$;
