-- Atlas: article views split by language (ru / en).
-- Run once in Supabase → SQL Editor, after 003_article_views.sql. Safe to re-run.
--
-- `views` stays the total. views_ru / views_en count from the moment this
-- runs; views made before it have no language, so ru + en can be below total.
-- Until this runs, pages fall back to hit_article(slug) and the admin shows
-- totals only.

alter table public.article_views add column if not exists views_ru bigint not null default 0;
alter table public.article_views add column if not exists views_en bigint not null default 0;

drop function if exists public.hit_article(text);
create or replace function public.hit_article(p_slug text, p_lang text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare n bigint;
  r int := case when p_lang = 'ru' then 1 else 0 end;
  e int := case when p_lang = 'en' then 1 else 0 end;
begin
  if p_slug !~ '^[a-z0-9-]{1,100}$' then raise exception 'bad slug'; end if;
  insert into article_views (slug, views, views_ru, views_en) values (p_slug, 1, r, e)
  on conflict (slug) do update set
    views = article_views.views + 1,
    views_ru = article_views.views_ru + r,
    views_en = article_views.views_en + e,
    updated_at = now()
  returning views into n;
  return n;
end $$;
grant execute on function public.hit_article(text, text) to anon, authenticated;
