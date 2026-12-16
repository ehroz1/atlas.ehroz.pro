-- Atlas: replies to "message the developer", shown on the site itself.
-- Run once in Supabase → SQL Editor, after 007_feedback.sql.
--
-- No account is needed. The browser makes a random secret (token) the first time
-- a visitor writes, keeps it in localStorage and sends it with every message.
-- The developer's replies are stored in feedback_replies; the visitor's browser
-- reads its own conversation through feedback_thread(token). Only someone who
-- holds the token can read that thread. Nobody but the admin can read the
-- tables directly.

alter table public.feedback add column if not exists token uuid;
create index if not exists feedback_token on public.feedback (token);

create table if not exists public.feedback_replies (
  id          uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedback on delete cascade,
  body        text not null check (char_length(body) between 1 and 4000),
  created_at  timestamptz not null default now()
);
create index if not exists feedback_replies_fb on public.feedback_replies (feedback_id, created_at);
alter table public.feedback_replies enable row level security;

drop policy if exists "admin reads replies" on public.feedback_replies;
create policy "admin reads replies" on public.feedback_replies
  for select to authenticated using (public.is_admin());
drop policy if exists "admin writes replies" on public.feedback_replies;
create policy "admin writes replies" on public.feedback_replies
  for insert to authenticated with check (public.is_admin());
drop policy if exists "admin deletes replies" on public.feedback_replies;
create policy "admin deletes replies" on public.feedback_replies
  for delete to authenticated using (public.is_admin());

-- the visitor's own conversation: their messages and the developer's replies, oldest first
create or replace function public.feedback_thread(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('who', x.who, 'text', x.text, 'at', x.at) order by x.at), '[]'::json)
  from (
    select 'me' as who, f.message as text, f.created_at as at
      from feedback f where p_token is not null and f.token = p_token
    union all
    select 'dev', r.body, r.created_at
      from feedback_replies r join feedback f on f.id = r.feedback_id
     where p_token is not null and f.token = p_token
    order by at desc limit 100
  ) x
$$;
revoke all on function public.feedback_thread(uuid) from public;
grant execute on function public.feedback_thread(uuid) to anon, authenticated;
