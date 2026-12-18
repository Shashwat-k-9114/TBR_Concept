-- Ops center: live links for every platform a post went out on, plus reach numbers typed in by the team.

alter table social_posts add column if not exists published_urls jsonb not null default '{}'::jsonb;
alter table social_posts add column if not exists metrics jsonb not null default '{}'::jsonb;
alter table social_posts add column if not exists metrics_at timestamptz;

-- Carry over the single link saved before this migration.
update social_posts set published_urls = jsonb_build_object(
    case
      when published_url ilike '%instagram.com%' then 'instagram'
      when published_url ilike '%youtu%' then 'youtube'
      when published_url ilike '%linkedin.com%' then 'linkedin'
      when published_url ilike '%x.com%' or published_url ilike '%twitter.com%' then 'x'
      when published_url ilike '%facebook.com%' then 'facebook'
      else 'other'
    end, published_url)
  where published_url is not null and published_urls = '{}'::jsonb;

create index if not exists social_posts_published on social_posts (published_at desc) where status = 'published';
