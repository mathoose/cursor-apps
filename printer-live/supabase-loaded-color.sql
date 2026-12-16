-- P1P loaded filament color for the Printer Live Queue tab.
-- Run once in the Supabase SQL editor (project ezdurvqypjrnwvnrcjor). Safe to re-run.
-- Anonymous clients can call the two functions. They cannot read or write the table directly.
-- U1 colors are not stored here: the Mac hub already reports them on printer_latest
-- (tool names such as T0white in the file name or status message, or a loaded_colors array).

create table if not exists public.printer_loaded_color (
  printer text primary key check (printer in ('p1p', 'u1')),
  colors jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.printer_loaded_color enable row level security;
revoke all on table public.printer_loaded_color from public, anon, authenticated;

create or replace function public.loaded_colors_list()
returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'printer', printer, 'colors', colors, 'updated_at', updated_at
  )), '[]'::jsonb)
  from public.printer_loaded_color;
$$;

create or replace function public.loaded_color_set(p_printer text, p_colors jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_printer <> 'p1p' then
    return jsonb_build_object('status', 'p1p only; U1 colors come from the printer report');
  end if;
  if jsonb_typeof(p_colors) <> 'array' or jsonb_array_length(p_colors) > 4 then
    return jsonb_build_object('status', 'bad_request');
  end if;
  insert into public.printer_loaded_color (printer, colors, updated_at)
  values ('p1p', p_colors, now())
  on conflict (printer) do update set colors = excluded.colors, updated_at = now();
  return jsonb_build_object('status', 'ok', 'printer', 'p1p', 'colors', p_colors);
end; $$;

grant execute on function public.loaded_colors_list() to anon, authenticated;
grant execute on function public.loaded_color_set(text, jsonb) to anon, authenticated;
