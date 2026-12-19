-- Analytics: connected social accounts, their daily numbers and per-post metrics, and privacy-first website analytics.

create table if not exists social_connections (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('instagram', 'youtube', 'linkedin')),
  account_id text not null,
  account_name text,
  account_handle text,
  avatar_url text,
  access_token_enc text not null,
  refresh_token_enc text,
  token_expires_at timestamptz,
  scopes text[] not null default '{}',
  meta jsonb not null default '{}'::jsonb,
  status text not null default 'active' check (status in ('active', 'error', 'expired', 'disconnected')),
  error text,
  connected_by uuid references users(id) on delete set null,
  last_sync_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (platform, account_id)
);

-- One row per account per day: followers and the day's reach/views as the platform reports them.
create table if not exists social_account_daily (
  platform text not null,
  account_id text not null,
  day date not null,
  followers integer,
  following integer,
  media_count integer,
  views bigint,
  reach bigint,
  profile_views integer,
  website_clicks integer,
  engagements integer,
  followers_gained integer,
  followers_lost integer,
  watch_minutes bigint,
  raw jsonb not null default '{}'::jsonb,
  primary key (platform, account_id, day)
);

-- Every piece of content on a connected account, linked to the calendar post when we can match it.
create table if not exists social_media (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  account_id text not null,
  external_id text not null,
  permalink text,
  caption text,
  media_type text,
  thumbnail_url text,
  posted_at timestamptz,
  post_id uuid references social_posts(id) on delete set null,
  metrics jsonb not null default '{}'::jsonb,
  metrics_at timestamptz,
  unique (platform, external_id)
);
create index if not exists social_media_posted on social_media (posted_at desc);
create index if not exists social_media_post on social_media (post_id);

create table if not exists social_media_daily (
  media_id uuid not null references social_media(id) on delete cascade,
  day date not null,
  metrics jsonb not null default '{}'::jsonb,
  primary key (media_id, day)
);

-- Website analytics. No cookies and no IP addresses are stored: a visitor is a hash of
-- (secret daily salt, IP, browser) that cannot be reversed, and the salt is deleted after the day ends.
create table if not exists web_salts (
  day date primary key,
  salt text not null
);

create table if not exists web_events (
  id bigserial primary key,
  ts timestamptz not null default now(),
  visitor text not null,
  kind text not null check (kind in ('pageview', 'event', 'engage')),
  name text,
  path text not null,
  title text,
  referrer text,
  source text,
  medium text,
  campaign text,
  content text,
  country text,
  region text,
  city text,
  device text,
  browser text,
  os text,
  lang text,
  is_entry boolean not null default false,
  engaged_ms integer,
  props jsonb not null default '{}'::jsonb
);
create index if not exists web_events_ts on web_events (ts desc);
create index if not exists web_events_visitor on web_events (visitor, ts desc);
create index if not exists web_events_kind_ts on web_events (kind, ts desc);

-- Short links for bios, posters and campaigns: /go/<slug> counts the click and forwards with UTM tags.
create table if not exists tracked_links (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  destination text not null,
  title text not null,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  clicks integer not null default 0,
  last_click_at timestamptz,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'social_connections_touch') then
    create trigger social_connections_touch before update on social_connections for each row execute function touch_updated_at();
  end if;
end $$;
