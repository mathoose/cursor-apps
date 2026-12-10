-- Joint list secret link: run once in Supabase SQL editor.
-- After this, open/save only work with the secret from your secret link.
-- The first secret link opened claims the household; later links must match.
create extension if not exists pgcrypto;
alter table public.shared_list_household add column if not exists secret_hash text;

create or replace function public.household_secret_ok(p_secret text)
returns boolean language plpgsql security definer set search_path = public as $$
declare rec public.shared_list_household%rowtype;
begin
  if p_secret is null or length(p_secret) < 24 then return false; end if;
  insert into public.shared_list_household (id, data, revision)
  values ('home', '{"lists":[]}'::jsonb, 1) on conflict (id) do nothing;
  select * into rec from public.shared_list_household where id = 'home' for update;
  if rec.secret_hash is null then
    update public.shared_list_household
      set secret_hash = encode(digest(p_secret, 'sha256'), 'hex') where id = 'home';
    return true;
  end if;
  return rec.secret_hash = encode(digest(p_secret, 'sha256'), 'hex');
end; $$;

create or replace function public.open_household(p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rec public.shared_list_household%rowtype;
begin
  if not public.household_secret_ok(p_secret) then
    return jsonb_build_object('status', 'bad_secret');
  end if;
  select * into rec from public.shared_list_household where id = 'home';
  return jsonb_build_object('status', 'ok', 'revision', rec.revision, 'data', rec.data);
end; $$;

create or replace function public.save_household(p_data jsonb, p_revision bigint, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rec public.shared_list_household%rowtype;
begin
  if not public.household_secret_ok(p_secret) then
    return jsonb_build_object('status', 'bad_secret');
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 400000 then
    return jsonb_build_object('status', 'bad_data');
  end if;
  select * into rec from public.shared_list_household where id = 'home' for update;
  if rec.revision is distinct from p_revision then
    return jsonb_build_object('status', 'conflict', 'revision', rec.revision, 'data', rec.data);
  end if;
  update public.shared_list_household set data = p_data, revision = rec.revision + 1
    where id = 'home' returning revision into rec.revision;
  return jsonb_build_object('status', 'ok', 'revision', rec.revision);
end; $$;

-- Remove the old no-secret entry points.
drop function if exists public.open_household();
drop function if exists public.save_household(jsonb, bigint);
revoke all on function public.household_secret_ok(text) from public, anon, authenticated;
grant execute on function public.open_household(text) to anon, authenticated;
grant execute on function public.save_household(jsonb, bigint, text) to anon, authenticated;
