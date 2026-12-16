-- Atlas: replies to "message the developer", shown on the site without an account.
-- Run once in Supabase → SQL Editor, after 007_feedback.sql. Safe to re-run.
--
-- How it works: the id of a message is a random UUID made in the visitor's
-- browser and kept in its localStorage. Only that browser knows it, so the id
-- is the key to read the thread back: feedback_thread(ids) returns the message
-- and the admin's reply for those ids only. Nothing else is readable by anyone
-- but the admin. The admin writes the reply on /admin/#feedback.

alter table public.feedback add column if not exists reply text
  check (reply is null or char_length(reply) between 1 and 4000);
alter table public.feedback add column if not exists replied_at timestamptz;

-- a visitor may send a plain message only: no contact, no reply
drop policy if exists "anyone sends feedback" on public.feedback;
create policy "anyone sends feedback" on public.feedback
  for insert to anon, authenticated
  with check (status = 'new' and contact is null and reply is null and replied_at is null);

-- the visitor's own thread, looked up by the ids their browser remembers
create or replace function public.feedback_thread(p_ids uuid[])
returns table (id uuid, message text, reply text, created_at timestamptz, replied_at timestamptz)
language sql stable security definer set search_path = public as $$
  select f.id, f.message, f.reply, f.created_at, f.replied_at
    from feedback f
   where f.id = any (p_ids[1:30])
   order by f.created_at;
$$;
revoke all on function public.feedback_thread(uuid[]) from public;
grant execute on function public.feedback_thread(uuid[]) to anon, authenticated;
