-- Atlas: a private shelf of sites ("Личное" on the home switch).
-- Run once in Supabase → SQL Editor, after 002_admin_comments_submissions.sql
-- (it uses is_admin()). Safe to re-run.
--
-- Nothing about these sites is in the repository or the static build: the
-- rows and screenshots live only here, behind row level security.
--   admins (profiles.is_admin = true)  see and edit everything
--   emails in private_access            see the sites, can't change them
--   everyone else                       sees nothing; the tab never appears

-- ------------------------------------------------------------ who may see
create table if not exists public.private_access (
  email      text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+$'),
  note       text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);
alter table public.private_access enable row level security;

drop policy if exists "admin manages private access" on public.private_access;
create policy "admin manages private access" on public.private_access
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- true for an admin or for a signed-in account whose email was given access
create or replace function public.can_see_private()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.is_admin()
    or exists (select 1 from private_access where email = lower(coalesce(auth.jwt()->>'email', '')))
  );
$$;
grant execute on function public.can_see_private() to anon, authenticated;

-- ------------------------------------------------------------ the sites
create table if not exists public.private_sites (
  id         uuid primary key default gen_random_uuid(),
  url        text not null check (char_length(url) between 8 and 500 and url ~* '^https?://'),
  name       text not null check (char_length(name) between 1 and 120),
  summary    text check (summary is null or char_length(summary) <= 200),
  note       text check (note is null or char_length(note) <= 500),
  category   text,
  pricing    text check (pricing is null or pricing in ('free', 'freemium', 'paid')),
  tags       text[] not null default '{}',
  shot       text,               -- path in the private-shots bucket
  pinned     boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists private_sites_order on public.private_sites (pinned desc, created_at desc);
alter table public.private_sites enable row level security;

drop policy if exists "allowed read private sites" on public.private_sites;
create policy "allowed read private sites" on public.private_sites
  for select to authenticated using (public.can_see_private());
drop policy if exists "admin writes private sites" on public.private_sites;
create policy "admin writes private sites" on public.private_sites
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.private_sites_touch()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists private_sites_touch on public.private_sites;
create trigger private_sites_touch before update on public.private_sites
  for each row execute function public.private_sites_touch();

-- ------------------------------------------------------- screenshots
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('private-shots', 'private-shots', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "allowed read private shots" on storage.objects;
create policy "allowed read private shots" on storage.objects
  for select to authenticated using (bucket_id = 'private-shots' and public.can_see_private());
drop policy if exists "admin uploads private shots" on storage.objects;
create policy "admin uploads private shots" on storage.objects
  for insert to authenticated with check (bucket_id = 'private-shots' and public.is_admin());
drop policy if exists "admin updates private shots" on storage.objects;
create policy "admin updates private shots" on storage.objects
  for update to authenticated using (bucket_id = 'private-shots' and public.is_admin());
drop policy if exists "admin deletes private shots" on storage.objects;
create policy "admin deletes private shots" on storage.objects
  for delete to authenticated using (bucket_id = 'private-shots' and public.is_admin());
