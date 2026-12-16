-- Online shared print queue for Printer Live + grokbot.
-- Run ONCE (re-run after updates that add RPCs, e.g. queue_reorder): Supabase dashboard -> SQL Editor -> paste this whole file -> Run.
-- Same project as shared-lists / print_catalog. Safe to re-run.
-- Until this runs, the app says "NOT online" and queues only on the phone;
-- grokbot cannot see a phone-only queue.
--
-- Safety model: table is locked (RLS on, no direct grants). Only the RPCs
-- below are callable with the public anon key, same as the rest of the app.
-- Anyone holding the anon key could queue/claim, so don't post it elsewhere.

create extension if not exists pgcrypto;

create table if not exists public.print_queue (
  id uuid primary key default gen_random_uuid(),
  seq bigserial not null,
  job_key text not null,               -- 'plate:<id>' or 'catalog:<id>'
  plate_id bigint,
  catalog_id bigint,
  project text not null default '',
  title text not null default '',
  file_name text not null default '',
  target_printer text not null default 'any' check (target_printer in ('p1p','u1','any')),
  status text not null default 'queued' check (status in ('queued','printing','printed','failed','cancelled')),
  claimed_by text check (claimed_by in ('p1p','u1')),
  queued_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

-- One ACTIVE job per part: both printers can never queue/claim the same plate.
create unique index if not exists print_queue_one_active_per_part
  on public.print_queue (job_key) where status in ('queued','printing');
create index if not exists print_queue_order on public.print_queue (status, seq);

alter table public.print_queue enable row level security;
revoke all on table public.print_queue from public, anon, authenticated;

create or replace function public.queue_list()
returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(q) order by q.seq), '[]'::jsonb)
  from public.print_queue q where q.status in ('queued','printing');
$$;

-- Add a set of jobs (whole plate set or one part). Already-active parts are
-- skipped, not duplicated. Returns {added:[...], skipped:n}.
create or replace function public.queue_add(p_jobs jsonb, p_target text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare j jsonb; added jsonb := '[]'::jsonb; skipped int := 0; rec public.print_queue%rowtype;
begin
  if p_target not in ('p1p','u1','any') or jsonb_typeof(p_jobs) <> 'array' then
    return jsonb_build_object('status','bad_request');
  end if;
  for j in select * from jsonb_array_elements(p_jobs) loop
    insert into public.print_queue (job_key, plate_id, catalog_id, project, title, file_name, target_printer)
    values (j->>'job_key', nullif(j->>'plate_id','')::bigint, nullif(j->>'catalog_id','')::bigint,
            coalesce(j->>'project',''), coalesce(j->>'title',''), coalesce(j->>'file_name',''), p_target)
    on conflict (job_key) where status in ('queued','printing') do nothing
    returning * into rec;
    if found then added := added || to_jsonb(rec); else skipped := skipped + 1; end if;
  end loop;
  return jsonb_build_object('status','ok','added',added,'skipped',skipped);
end; $$;

-- ATOMIC CLAIM: one UPDATE that only fires while still queued for this
-- printer (or 'any'). Two printers racing: exactly one gets 'claimed',
-- the other gets 'conflict' with who claimed it. Never start on conflict.
create or replace function public.queue_claim(p_id uuid, p_printer text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rec public.print_queue%rowtype;
begin
  if p_printer not in ('p1p','u1') then return jsonb_build_object('status','bad_printer'); end if;
  update public.print_queue
     set status='printing', claimed_by=p_printer, started_at=now()
   where id=p_id and status='queued' and target_printer in (p_printer,'any')
   returning * into rec;
  if found then return jsonb_build_object('status','claimed','job',to_jsonb(rec)); end if;
  select * into rec from public.print_queue where id=p_id;
  if not found then return jsonb_build_object('status','not_found'); end if;
  return jsonb_build_object('status','conflict','job',to_jsonb(rec));
end; $$;

-- Claim the oldest queued job for this printer (skip-locked, race-safe).
create or replace function public.queue_claim_next(p_printer text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rec public.print_queue%rowtype;
begin
  if p_printer not in ('p1p','u1') then return jsonb_build_object('status','bad_printer'); end if;
  update public.print_queue q
     set status='printing', claimed_by=p_printer, started_at=now()
   where q.id = (select id from public.print_queue
                  where status='queued' and target_printer in (p_printer,'any')
                  order by seq for update skip locked limit 1)
   returning * into rec;
  if found then return jsonb_build_object('status','claimed','job',to_jsonb(rec)); end if;
  return jsonb_build_object('status','empty');
end; $$;

-- Printed/failed releases the part (terminal status; can be queued again).
-- Only the printer that claimed it can finish it.
create or replace function public.queue_finish(p_id uuid, p_printer text, p_result text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rec public.print_queue%rowtype;
begin
  if p_result not in ('printed','failed') then return jsonb_build_object('status','bad_result'); end if;
  update public.print_queue set status=p_result, finished_at=now()
   where id=p_id and status='printing' and claimed_by=p_printer
   returning * into rec;
  if found then
    if p_result='printed' and rec.plate_id is not null then
      update public.project_plates set status='printed', printed_at=now() where id=rec.plate_id;
    end if;
    return jsonb_build_object('status','ok','job',to_jsonb(rec));
  end if;
  select * into rec from public.print_queue where id=p_id;
  if not found then return jsonb_build_object('status','not_found'); end if;
  return jsonb_build_object('status','conflict','job',to_jsonb(rec));
end; $$;

create or replace function public.queue_cancel(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rec public.print_queue%rowtype;
begin
  update public.print_queue set status='cancelled', finished_at=now()
   where id=p_id and status='queued' returning * into rec;
  if found then return jsonb_build_object('status','ok','job',to_jsonb(rec)); end if;
  return jsonb_build_object('status','conflict');
end; $$;

-- Swap order with the neighbouring queued job for the same target.
create or replace function public.queue_move(p_id uuid, p_dir int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.print_queue%rowtype; b public.print_queue%rowtype; tmp bigint;
begin
  select * into a from public.print_queue where id=p_id and status='queued' for update;
  if not found then return jsonb_build_object('status','conflict'); end if;
  if p_dir < 0 then
    select * into b from public.print_queue where status='queued' and target_printer=a.target_printer and seq<a.seq order by seq desc limit 1 for update;
  else
    select * into b from public.print_queue where status='queued' and target_printer=a.target_printer and seq>a.seq order by seq limit 1 for update;
  end if;
  if not found then return jsonb_build_object('status','ok'); end if;
  tmp := a.seq;
  update public.print_queue set seq=b.seq where id=a.id;
  update public.print_queue set seq=tmp where id=b.id;
  return jsonb_build_object('status','ok');
end; $$;

-- Reorder the queued jobs for one target to the exact id order given.
-- Permutes the existing seq values (claim_next order follows seq), so other
-- targets' interleaving is untouched. Printing jobs are locked: the id list
-- must be exactly the queued set for the target or nothing changes.
create or replace function public.queue_reorder(p_target text, p_ids uuid[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare seqs bigint[]; n int;
begin
  if p_target not in ('p1p','u1','any') or p_ids is null then
    return jsonb_build_object('status','bad_request');
  end if;
  perform 1 from public.print_queue
   where status='queued' and target_printer=p_target for update;
  select count(*) into n from public.print_queue
   where status='queued' and target_printer=p_target;
  if n <> coalesce(array_length(p_ids,1),0) then
    return jsonb_build_object('status','conflict');
  end if;
  if exists (select 1 from unnest(p_ids) as u(id)
             where not exists (select 1 from public.print_queue q
                                where q.id=u.id and q.status='queued'
                                  and q.target_printer=p_target)) then
    return jsonb_build_object('status','conflict');
  end if;
  select array_agg(seq order by seq) into seqs from public.print_queue
   where status='queued' and target_printer=p_target;
  update public.print_queue q set seq = seqs[u.ord]
    from unnest(p_ids) with ordinality as u(id, ord)
   where q.id = u.id;
  return jsonb_build_object('status','ok');
end; $$;

revoke all on function public.queue_list() from public;
revoke all on function public.queue_add(jsonb,text) from public;
revoke all on function public.queue_claim(uuid,text) from public;
revoke all on function public.queue_claim_next(text) from public;
revoke all on function public.queue_finish(uuid,text,text) from public;
revoke all on function public.queue_cancel(uuid) from public;
revoke all on function public.queue_move(uuid,int) from public;
revoke all on function public.queue_reorder(text,uuid[]) from public;
grant execute on function public.queue_list() to anon, authenticated;
grant execute on function public.queue_add(jsonb,text) to anon, authenticated;
grant execute on function public.queue_claim(uuid,text) to anon, authenticated;
grant execute on function public.queue_claim_next(text) to anon, authenticated;
grant execute on function public.queue_finish(uuid,text,text) to anon, authenticated;
grant execute on function public.queue_cancel(uuid) to anon, authenticated;
grant execute on function public.queue_move(uuid,int) to anon, authenticated;
grant execute on function public.queue_reorder(text,uuid[]) to anon, authenticated;
