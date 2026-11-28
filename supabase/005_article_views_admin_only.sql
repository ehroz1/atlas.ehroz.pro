-- Atlas: article view counts are visible only in the admin panel.
-- Run once in Supabase → SQL Editor, after 004_article_views_by_lang.sql
-- (and 002, which defines is_admin()). Safe to re-run.
--
-- Visitors can still add a view (hit_article), but it no longer returns the
-- count, and nobody except an admin can read the table.

drop policy if exists "read article views" on public.article_views;
drop policy if exists "admins read article views" on public.article_views;
revoke select on public.article_views from anon;
create policy "admins read article views" on public.article_views
  for select to authenticated using (public.is_admin());
grant select on public.article_views to authenticated;

drop function if exists public.article_views_get(text[]);

drop function if exists public.hit_article(text, text);
create function public.hit_article(p_slug text, p_lang text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  r int := case when p_lang = 'ru' then 1 else 0 end;
  e int := case when p_lang = 'en' then 1 else 0 end;
begin
  if p_slug !~ '^[a-z0-9-]{1,100}$' then raise exception 'bad slug'; end if;
  insert into article_views (slug, views, views_ru, views_en) values (p_slug, 1, r, e)
  on conflict (slug) do update set
    views = article_views.views + 1,
    views_ru = article_views.views_ru + r,
    views_en = article_views.views_en + e,
    updated_at = now();
end $$;
grant execute on function public.hit_article(text, text) to anon, authenticated;
