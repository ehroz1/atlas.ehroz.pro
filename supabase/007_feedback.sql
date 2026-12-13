-- Atlas: "message to the developer" (the round logo button, bottom right on every page).
-- Run once in Supabase → SQL Editor, after 002_admin_comments_submissions.sql.
--
-- Flow: a visitor writes a message → it is inserted with an id the browser
-- made up (crypto.randomUUID). Then they may leave an email or a phone; that
-- goes through feedback_add_contact(id, contact), which only fills an empty
-- contact on a message less than an hour old. Nobody but the admin can read
-- messages back.

create table if not exists public.feedback (
  id         uuid primary key default gen_random_uuid(),
  message    text not null check (char_length(message) between 1 and 4000),
  contact    text check (contact is null or char_length(contact) <= 200),
  page       text check (page is null or char_length(page) <= 500),
  lang       text check (lang is null or char_length(lang) <= 8),
  user_id    uuid references auth.users on delete set null default auth.uid(),
  ip         text default public.client_ip(),
  status     text not null default 'new' check (status in ('new', 'done')),
  created_at timestamptz not null default now()
);
create index if not exists feedback_status on public.feedback (status, created_at desc);
alter table public.feedback enable row level security;

drop policy if exists "anyone sends feedback" on public.feedback;
create policy "anyone sends feedback" on public.feedback
  for insert to anon, authenticated with check (status = 'new' and contact is null);
drop policy if exists "admin reads feedback" on public.feedback;
create policy "admin reads feedback" on public.feedback
  for select to authenticated using (public.is_admin());
drop policy if exists "admin updates feedback" on public.feedback;
create policy "admin updates feedback" on public.feedback
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin deletes feedback" on public.feedback;
create policy "admin deletes feedback" on public.feedback
  for delete to authenticated using (public.is_admin());

-- 10 messages an hour from one address
create or replace function public.feedback_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.ip := public.client_ip();
  new.user_id := auth.uid();
  new.created_at := now();
  if (select count(*) from feedback where ip = new.ip and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'too many messages' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists feedback_guard on public.feedback;
create trigger feedback_guard before insert on public.feedback
  for each row execute function public.feedback_guard();

-- the optional "how to reach you" step after sending
create or replace function public.feedback_add_contact(p_id uuid, p_contact text)
returns void language plpgsql security definer set search_path = public as $$
declare c text := left(btrim(coalesce(p_contact, '')), 200);
begin
  if c = '' then return; end if;
  update feedback set contact = c
   where id = p_id and contact is null and created_at > now() - interval '1 hour';
end $$;
revoke all on function public.feedback_add_contact(uuid, text) from public;
grant execute on function public.feedback_add_contact(uuid, text) to anon, authenticated;

-- admin_stats from 002, plus the count of new messages
create or replace function public.admin_stats()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return json_build_object(
    'members',      (select count(*) from profiles),
    'members_7d',   (select count(*) from profiles where created_at > now() - interval '7 days'),
    'newsletter',   (select count(*) from profiles where newsletter),
    'pro',          (select count(*) from profiles where plan = 'pro' and (plan_until is null or plan_until > now())),
    'collections',  (select count(*) from collections),
    'submissions_new', (select count(*) from submissions where status = 'new'),
    'comments_pending', (select count(*) from comments where status = 'pending'),
    'comments_approved', (select count(*) from comments where status = 'approved'),
    'feedback_new', (select count(*) from feedback where status = 'new')
  );
end $$;
grant execute on function public.admin_stats() to authenticated;
