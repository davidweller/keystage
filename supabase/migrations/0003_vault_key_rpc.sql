-- ============================================================================
-- Keystage — Parent BYOK Anthropic Key Vault RPC (PRD v0.3 §8 & §12.1)
-- Encrypts API key inside Supabase Vault; never stores plaintext in public tables.
-- ============================================================================

create or replace function public.upsert_household_anthropic_key(
  p_api_key text,
  p_monthly_cap_gbp numeric default 10.00
)
returns jsonb
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  v_parent_id uuid := auth.uid();
  v_household_id uuid;
  v_role text;
  v_existing_secret_id uuid;
  v_secret_id uuid;
  v_last_four text;
begin
  select household_id, role into v_household_id, v_role
  from public.profiles
  where id = v_parent_id;

  if v_household_id is null or v_role <> 'parent' then
    raise exception 'Only authenticated parents can manage household AI settings';
  end if;

  if p_api_key is not null and length(trim(p_api_key)) > 0 then
    v_last_four := right(trim(p_api_key), 4);
    select vault_secret_id into v_existing_secret_id
    from public.ai_settings
    where household_id = v_household_id;

    if v_existing_secret_id is not null then
      perform vault.update_secret(
        v_existing_secret_id,
        trim(p_api_key),
        'keystage_anthropic_' || v_household_id::text,
        'Household BYOK Anthropic API key'
      );
      v_secret_id := v_existing_secret_id;
    else
      v_secret_id := vault.create_secret(
        trim(p_api_key),
        'keystage_anthropic_' || v_household_id::text,
        'Household BYOK Anthropic API key'
      );
    end if;

    insert into public.ai_settings (
      parent_id, household_id, vault_secret_id, key_last_four, key_validated_at, monthly_cap_gbp
    )
    values (
      v_parent_id, v_household_id, v_secret_id, v_last_four, now(), coalesce(p_monthly_cap_gbp, 10.00)
    )
    on conflict (household_id) do update set
      vault_secret_id = excluded.vault_secret_id,
      key_last_four = excluded.key_last_four,
      key_validated_at = now(),
      monthly_cap_gbp = excluded.monthly_cap_gbp;
  else
    insert into public.ai_settings (parent_id, household_id, monthly_cap_gbp)
    values (v_parent_id, v_household_id, coalesce(p_monthly_cap_gbp, 10.00))
    on conflict (household_id) do update set
      monthly_cap_gbp = excluded.monthly_cap_gbp;
  end if;

  return jsonb_build_object(
    'ok', true,
    'key_last_four', v_last_four,
    'monthly_cap_gbp', coalesce(p_monthly_cap_gbp, 10.00)
  );
end;
$$;
