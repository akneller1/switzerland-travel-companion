create table if not exists public.shared_trip (
  id text primary key,
  data jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.shared_trip enable row level security;

drop policy if exists "public can read shared trip" on public.shared_trip;
create policy "public can read shared trip"
on public.shared_trip for select
to anon
using (true);

drop policy if exists "public can insert shared trip" on public.shared_trip;
create policy "public can insert shared trip"
on public.shared_trip for insert
to anon
with check (true);

drop policy if exists "public can update shared trip" on public.shared_trip;
create policy "public can update shared trip"
on public.shared_trip for update
to anon
using (true)
with check (true);

grant select, insert, update on public.shared_trip to anon;
