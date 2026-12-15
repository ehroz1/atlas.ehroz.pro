-- Atlas: site submissions only from signed-in accounts.
-- Run once in Supabase → SQL Editor, after 002_admin_comments_submissions.sql. Safe to re-run.

-- the row must belong to the person sending it; anonymous visitors can't insert
drop policy if exists "anyone submits" on public.submissions;
drop policy if exists "signed-in users submit" on public.submissions;
create policy "signed-in users submit" on public.submissions
  for insert to authenticated
  with check (auth.uid() is not null and user_id = auth.uid() and status = 'new' and admin_note is null);

-- photos: same rule
drop policy if exists "anyone uploads submission photos" on storage.objects;
drop policy if exists "signed-in users upload submission photos" on storage.objects;
create policy "signed-in users upload submission photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'submissions' and auth.uid() is not null);

-- the guard also stamps the user and refuses anonymous rows; 5 an hour per account or per IP
create or replace function public.submissions_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'sign in to submit' using errcode = '42501';
  end if;
  new.user_id := auth.uid();
  new.ip := public.client_ip();
  if (select count(*) from submissions
       where (user_id = new.user_id or ip = new.ip) and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'too many submissions' using errcode = 'P0001';
  end if;
  return new;
end $$;
