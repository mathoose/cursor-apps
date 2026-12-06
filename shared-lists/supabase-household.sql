-- Joint list: one household both phones share.
-- The old project nhgvockbcuwacwwoqsiq.supabase.co was deleted.
-- Create a new Supabase project, paste this whole file into the SQL editor, and run it once.
-- Then put the project URL and the anon / publishable key in shared-lists/config.js.
-- The anon key is public. These functions are the only way in; the table itself is locked.

create table if not exists public.shared_list_household (
  id text primary key,
  data jsonb not null default '{"lists":[]}'::jsonb,
  revision bigint not null default 1
);

alter table public.shared_list_household enable row level security;
revoke all on table public.shared_list_household from public, anon, authenticated;

create or replace function public.open_household()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.shared_list_household%rowtype;
begin
  insert into public.shared_list_household (id, data, revision)
  values ('home', '{"lists":[]}'::jsonb, 1)
  on conflict (id) do nothing;
  select * into rec from public.shared_list_household where id = 'home';
  return jsonb_build_object('status', 'ok', 'revision', rec.revision, 'data', rec.data);
end;
$$;

create or replace function public.save_household(p_data jsonb, p_revision bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.shared_list_household%rowtype;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 400000 then
    return jsonb_build_object('status', 'bad_data');
  end if;
  insert into public.shared_list_household (id, data, revision)
  values ('home', '{"lists":[]}'::jsonb, 1)
  on conflict (id) do nothing;
  select * into rec from public.shared_list_household where id = 'home' for update;
  if rec.revision is distinct from p_revision then
    return jsonb_build_object('status', 'conflict', 'revision', rec.revision, 'data', rec.data);
  end if;
  update public.shared_list_household
    set data = p_data,
        revision = rec.revision + 1
    where id = 'home'
    returning revision into rec.revision;
  return jsonb_build_object('status', 'ok', 'revision', rec.revision);
end;
$$;

revoke all on function public.open_household() from public;
revoke all on function public.save_household(jsonb, bigint) from public;
grant execute on function public.open_household() to anon, authenticated;
grant execute on function public.save_household(jsonb, bigint) to anon, authenticated;
