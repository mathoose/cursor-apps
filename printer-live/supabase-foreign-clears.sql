-- Foreign-object auto-continue clears for the Printer Live Settings tally.
-- Run once in the Supabase SQL editor (project ezdurvqypjrnwvnrcjor). Safe to re-run.
-- Anonymous clients can call the function. They cannot read print_queue or
-- print_queue_events directly. The function returns only clear rows:
-- a message that is an auto-continue of a dirty-bed / foreign-object pause,
-- or a message that names foreign_object_clear.

create or replace function public.foreign_object_clears()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'at', s.at,
          'printer', s.printer,
          'message', s.message
        )
        order by s.at desc
      )
      from (
        select e.id,
               e.at,
               coalesce(q.printer, '') as printer,
               left(e.message, 240) as message
        from public.print_queue_events e
        left join public.print_queue q on q.id = e.job_id
        where e.message is not null
          and (
            e.message ilike '%foreign_object_clear%'
            or (
              e.message ilike '%auto-continue%'
              and (
                e.message ilike '%foreign%'
                or e.message ilike '%dirty-bed%'
                or e.message ilike '%dirty bed%'
              )
            )
          )
        order by e.at desc
        limit 200
      ) s
    ),
    '[]'::jsonb
  );
$$;

revoke all on function public.foreign_object_clears() from public;
grant execute on function public.foreign_object_clears() to anon, authenticated;
