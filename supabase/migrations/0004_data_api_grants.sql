-- ============================================================================
-- Keystage — Explicit Data API Grants & RPC Hardening
-- Newer Supabase projects do not auto-grant privileges on SQL-created tables.
-- All public tables remain strictly protected by Row-Level Security (0002).
-- ============================================================================

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete
  on all tables in schema public
  to authenticated, service_role;

grant usage, select
  on all sequences in schema public
  to authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;

alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;

-- Harden SECURITY DEFINER RPCs so anonymous callers cannot invoke them
revoke all on function public.upsert_household_anthropic_key(text, numeric) from public, anon;
grant execute on function public.upsert_household_anthropic_key(text, numeric) to authenticated, service_role;

revoke all on function public.get_household_monthly_ai_spend(uuid) from public, anon;
grant execute on function public.get_household_monthly_ai_spend(uuid) to authenticated, service_role;
