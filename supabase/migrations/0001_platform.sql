-- The Believing Room platform: CRM, events, portal, CMS and email log.
-- Run once in the Supabase SQL editor (or `supabase db push`). Safe to re-run: every object uses IF NOT EXISTS / OR REPLACE.

create extension if not exists pgcrypto;
create extension if not exists citext;

-- ---------------------------------------------------------------- people and roles
do $$ begin
  create type app_role as enum ('founder', 'team', 'editor', 'candidate', 'college', 'company', 'sponsor', 'delegate', 'member');
exception when duplicate_object then null; end $$;

-- Who may enter the team console. Add a row before that person signs in for the first time.
create table if not exists team_allowlist (
  email citext primary key,
  role app_role not null default 'team' check (role in ('founder', 'team', 'editor')),
  full_name text,
  added_at timestamptz not null default now()
);

create table if not exists profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email citext not null,
  full_name text,
  role app_role not null default 'member',
  org_id uuid,
  created_at timestamptz not null default now()
);

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r app_role; n text;
begin
  select role, full_name into r, n from team_allowlist where email = new.email::citext;
  insert into profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(n, new.raw_user_meta_data ->> 'full_name'), coalesce(r, 'member'))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Allowlist changes take effect on next sign-in too.
create or replace function sync_team_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update profiles set role = new.role, full_name = coalesce(profiles.full_name, new.full_name) where email = new.email::citext;
  return new;
end $$;
drop trigger if exists on_allowlist_change on team_allowlist;
create trigger on_allowlist_change after insert or update on team_allowlist for each row execute function sync_team_role();

create or replace function is_team() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('founder', 'team'));
$$;

create or replace function is_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('founder', 'team', 'editor'));
$$;

create or replace function my_email() returns citext
language sql stable as $$ select (auth.jwt() ->> 'email')::citext $$;

-- ---------------------------------------------------------------- CRM
do $$ begin create type org_kind as enum ('college', 'company', 'sponsor', 'media', 'government', 'association', 'expert', 'other');
exception when duplicate_object then null; end $$;
do $$ begin create type lead_stage as enum ('new', 'contacted', 'conversation', 'proposal', 'verbal', 'signed', 'cleared', 'won', 'lost', 'nurture');
exception when duplicate_object then null; end $$;
do $$ begin create type lead_kind as enum ('candidate', 'audience', 'company', 'college', 'sponsor', 'contact', 'waitlist', 'partner', 'delegate', 'media', 'expert');
exception when duplicate_object then null; end $$;

create table if not exists organisations (
  id uuid primary key default gen_random_uuid(),
  kind org_kind not null default 'other',
  name text not null,
  website text,
  city text,
  segment text,
  priority text,
  notes text,
  owner_id uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists organisations_name_kind on organisations (lower(name), kind);

create table if not exists contacts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references organisations (id) on delete set null,
  full_name text not null,
  designation text,
  email citext,
  phone text,
  linkedin text,
  source_url text,
  verified_on date,
  consent_contact boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists contacts_email on contacts (email);

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  ref text unique,
  kind lead_kind not null,
  stage lead_stage not null default 'new',
  title text not null,
  name text,
  email citext,
  phone text,
  org_id uuid references organisations (id) on delete set null,
  contact_id uuid references contacts (id) on delete set null,
  product text,
  value_inr numeric(12, 2) not null default 0,
  source text not null default 'manual',
  payload jsonb not null default '{}'::jsonb,
  owner_id uuid references profiles (id) on delete set null,
  next_action text,
  next_action_on date,
  lost_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists leads_stage on leads (stage);
create index if not exists leads_kind on leads (kind);
create index if not exists leads_email on leads (email);
create index if not exists leads_next on leads (next_action_on);

create table if not exists activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references leads (id) on delete cascade,
  kind text not null check (kind in ('note', 'email', 'call', 'meeting', 'stage', 'task', 'system')),
  body text not null,
  due_on date,
  done boolean not null default false,
  actor_id uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists activities_lead on activities (lead_id, created_at desc);

-- ---------------------------------------------------------------- events
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  kind text not null default 'show' check (kind in ('show', 'summit', 'roundtable', 'workshop', 'webinar')),
  status text not null default 'draft' check (status in ('draft', 'open', 'closed', 'live', 'done')),
  starts_at timestamptz,
  ends_at timestamptz,
  venue text,
  city text,
  capacity int,
  summary text,
  description_md text,
  requires_approval boolean not null default true,
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id) on delete cascade,
  ref text unique not null,
  kind text not null default 'delegate' check (kind in ('delegate', 'audience', 'candidate', 'speaker', 'media', 'sponsor_guest', 'vip', 'crew')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'waitlist', 'declined', 'checked_in', 'cancelled')),
  full_name text not null,
  email citext not null,
  phone text,
  org_name text,
  designation text,
  dietary text,
  accessibility text,
  interests text[] not null default '{}',
  consents jsonb not null default '{}'::jsonb,
  ticket_code text unique not null default encode(gen_random_bytes(12), 'hex'),
  checked_in_at timestamptz,
  reminded_at timestamptz,
  lead_id uuid references leads (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists registrations_event on registrations (event_id, status);
create index if not exists registrations_email on registrations (email);

create table if not exists agenda_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz,
  title text not null,
  room text,
  speakers text,
  kind text not null default 'session',
  sort int not null default 0
);

create table if not exists meetings (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id) on delete cascade,
  requester_id uuid not null references registrations (id) on delete cascade,
  with_name text not null,
  with_org text,
  slot_at timestamptz,
  status text not null default 'requested' check (status in ('requested', 'confirmed', 'declined', 'done')),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists ledger_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id) on delete cascade,
  code text not null,
  problem text not null,
  raised_by text,
  owner_org text,
  owner_name text,
  next_step text,
  due_on date,
  status text not null default 'open' check (status in ('open', 'owned', 'in_progress', 'done', 'dropped')),
  table_no int,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, code)
);

create table if not exists sponsor_tiers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references events (id) on delete cascade,
  name text not null,
  price_inr numeric(12, 2) not null,
  units int not null default 1,
  summit_share numeric(4, 3) not null default 1,
  benefits text,
  sort int not null default 0
);

create table if not exists sponsorships (
  id uuid primary key default gen_random_uuid(),
  tier_id uuid not null references sponsor_tiers (id) on delete restrict,
  org_id uuid references organisations (id) on delete set null,
  lead_id uuid references leads (id) on delete set null,
  status text not null default 'proposed' check (status in ('proposed', 'verbal', 'signed', 'advance_cleared', 'paid', 'cancelled')),
  amount_inr numeric(12, 2) not null,
  cleared_inr numeric(12, 2) not null default 0,
  signed_on date,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  number text unique not null,
  org_id uuid references organisations (id) on delete set null,
  lead_id uuid references leads (id) on delete set null,
  description text not null,
  amount_inr numeric(12, 2) not null,
  gst_rate numeric(4, 3) not null default 0.18,
  status text not null default 'draft' check (status in ('draft', 'sent', 'part_paid', 'paid', 'void')),
  issued_on date,
  due_on date,
  paid_inr numeric(12, 2) not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- candidates (show applications)
create table if not exists applications (
  id uuid primary key default gen_random_uuid(),
  ref text unique not null,
  season text not null default 'S02',
  status text not null default 'received' check (status in ('received', 'screening', 'shortlisted', 'selected', 'not_selected', 'withdrawn')),
  full_name text not null,
  email citext not null,
  phone text,
  college text,
  course text,
  grad_year int,
  industry text,
  skills text,
  links jsonb not null default '{}'::jsonb,
  pitch_summary text,
  experience text,
  consents jsonb not null default '{}'::jsonb,
  score int check (score between 0 and 100),
  panel_notes text,
  lead_id uuid references leads (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists applications_status on applications (status);
create index if not exists applications_email on applications (email);

-- ---------------------------------------------------------------- email
create table if not exists email_log (
  id uuid primary key default gen_random_uuid(),
  to_email citext not null,
  template text not null,
  subject text not null,
  resend_id text,
  status text not null default 'queued',
  lead_id uuid references leads (id) on delete set null,
  error text,
  sent_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists email_log_resend on email_log (resend_id);

create table if not exists unsubscribes (
  email citext primary key,
  reason text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- CMS
create table if not exists media (
  id uuid primary key default gen_random_uuid(),
  path text not null,            -- base path inside the "media" bucket, without size suffix
  alt text not null default '',
  width int not null,
  height int not null,
  variants jsonb not null,       -- [{w, avif, webp}] public URLs
  placeholder text,              -- tiny base64 blur
  bytes_original int,
  bytes_stored int,
  credit text,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists gallery_items (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references media (id) on delete cascade,
  caption text,
  album text not null default 'Season 01',
  event_id uuid references events (id) on delete set null,
  consent_ok boolean not null default false,
  published boolean not null default false,
  featured boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  excerpt text,
  body_md text not null default '',
  cover_id uuid references media (id) on delete set null,
  tags text[] not null default '{}',
  author text not null default 'The Believing Room Team',
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  seo_title text,
  seo_description text,
  faq jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists social_items (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('instagram', 'youtube', 'linkedin', 'x', 'other')),
  format text not null default 'post' check (format in ('post', 'reel', 'short', 'video', 'carousel')),
  url text not null,
  title text,
  thumb_id uuid references media (id) on delete set null,
  posted_on date,
  published boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'recruiter' check (kind in ('recruiter', 'sponsor', 'college', 'media', 'community')),
  url text,
  logo_id uuid references media (id) on delete set null,
  season text,
  published boolean not null default true,
  sort int not null default 0
);

create table if not exists faqs (
  id uuid primary key default gen_random_uuid(),
  topic text not null default 'general',
  question text not null,
  answer text not null,
  published boolean not null default true,
  sort int not null default 0
);

create table if not exists site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into site_settings (key, value) values
  ('season01', '{"date":"2026-11-01","venue":"BIT Noida auditorium","pitched":20,"selected":10,"recruiters":16,"disciplines":4,"cost_to_students":0}'),
  ('announcement', '{"text":"Season 02 is being cast.","href":"/register/candidate","active":true}')
on conflict (key) do nothing;

-- ---------------------------------------------------------------- updated_at
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['organisations', 'leads', 'ledger_items', 'applications', 'email_log', 'posts'] loop
    execute format('drop trigger if exists touch on %I; create trigger touch before update on %I for each row execute function touch_updated_at();', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------- row-level security
do $$ declare t text; begin
  foreach t in array array['team_allowlist', 'profiles', 'organisations', 'contacts', 'leads', 'activities', 'events', 'registrations', 'agenda_items',
    'meetings', 'ledger_items', 'sponsor_tiers', 'sponsorships', 'invoices', 'applications', 'email_log', 'unsubscribes', 'media',
    'gallery_items', 'posts', 'social_items', 'partners', 'faqs', 'site_settings'] loop
    execute format('alter table %I enable row level security;', t);
    execute format('drop policy if exists team_all on %I;', t);
    execute format('create policy team_all on %I for all to authenticated using (is_team()) with check (is_team());', t);
  end loop;
end $$;

-- Editors (social-media interns) manage content only.
do $$ declare t text; begin
  foreach t in array array['media', 'gallery_items', 'posts', 'social_items', 'partners', 'faqs', 'site_settings'] loop
    execute format('drop policy if exists editor_all on %I;', t);
    execute format('create policy editor_all on %I for all to authenticated using (is_editor()) with check (is_editor());', t);
  end loop;
end $$;

-- Public reads (anon and signed-in).
drop policy if exists public_read on media;          create policy public_read on media for select using (true);
drop policy if exists public_read on gallery_items;  create policy public_read on gallery_items for select using (published and consent_ok);
drop policy if exists public_read on posts;          create policy public_read on posts for select using (status = 'published' and published_at <= now());
drop policy if exists public_read on social_items;   create policy public_read on social_items for select using (published);
drop policy if exists public_read on partners;       create policy public_read on partners for select using (published);
drop policy if exists public_read on faqs;           create policy public_read on faqs for select using (published);
drop policy if exists public_read on site_settings;  create policy public_read on site_settings for select using (true);
drop policy if exists public_read on events;         create policy public_read on events for select using (is_public);
drop policy if exists public_read on agenda_items;   create policy public_read on agenda_items for select using (exists (select 1 from events e where e.id = event_id and e.is_public));
drop policy if exists public_read on ledger_items;   create policy public_read on ledger_items for select using (is_public);
drop policy if exists public_read on sponsor_tiers;  create policy public_read on sponsor_tiers for select using (true);

-- Portal: people see their own records, matched on their verified sign-in email.
drop policy if exists own_profile on profiles;       create policy own_profile on profiles for select to authenticated using (id = auth.uid());
drop policy if exists own_regs on registrations;     create policy own_regs on registrations for select to authenticated using (email = my_email());
drop policy if exists own_apps on applications;      create policy own_apps on applications for select to authenticated using (email = my_email());
drop policy if exists own_meetings on meetings;      create policy own_meetings on meetings for select to authenticated
  using (exists (select 1 from registrations r where r.id = requester_id and r.email = my_email()));

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;
drop policy if exists media_public_read on storage.objects;
create policy media_public_read on storage.objects for select using (bucket_id = 'media');
drop policy if exists media_editor_write on storage.objects;
create policy media_editor_write on storage.objects for all to authenticated using (bucket_id = 'media' and is_editor()) with check (bucket_id = 'media' and is_editor());

-- ---------------------------------------------------------------- seed: the events and the sponsorship rate card
insert into events (slug, title, kind, status, starts_at, ends_at, venue, city, capacity, summary, is_public, requires_approval) values
  ('season-01', 'The Believing Room — Season 01', 'show', 'done', '2026-11-01 04:30:00+00', '2026-11-01 11:30:00+00', 'BIT Noida auditorium', 'Greater Noida', null,
   'The first filming of The Believing Room. 20 candidates pitched live to a panel of 16 recruiters across four disciplines, and 10 were selected. Free for candidates and the audience.', true, false),
  ('alignment-room-2027', 'The Alignment Room 2027', 'summit', 'draft', '2027-03-04 03:30:00+00', '2027-03-04 12:00:00+00', 'To be confirmed', 'New Delhi', 350,
   'An invitation-only summit for Delhi-NCR’s university leaders and corporate hiring leaders. Two ecosystems. One room. On the record.', false, true)
on conflict (slug) do nothing;

insert into sponsor_tiers (event_id, name, price_inr, units, summit_share, benefits, sort)
select e.id, t.name, t.price, t.units, t.share, t.benefits, t.sort
from events e, (values
  ('Presenting Partner', 700000, 1, 1.0, 'Name above the title; opening remarks; category exclusivity; 12 passes', 1),
  ('Principal Partner', 350000, 2, 1.0, 'Co-hosts one session; stage wall and badge; 8 passes', 2),
  ('Knowledge & Research Partner', 250000, 1, 1.0, 'Underwrites State of Alignment 2027; method credit; no editorial control', 3),
  ('Recruitment Zone Partner', 150000, 1, 1.0, 'Interview pods and consultation lounge', 4),
  ('Gold Partner', 150000, 4, 1.0, 'Stage wall, programme, microsite; 4 passes', 5),
  ('Programme Partner', 125000, 2, 1.0, 'Co-designed breakout with editorial firewall', 6),
  ('Category Partner', 100000, 4, 1.0, 'Skilling / HR-tech / EdTech / BFSI exclusivity', 7),
  ('Delegate Experience Partner', 75000, 1, 1.0, 'Kits, badges, lanyards', 8),
  ('Exhibition booth', 40000, 12, 1.0, 'Furnished booth; 2 passes', 9),
  ('Institution Showcase Table', 25000, 16, 1.0, 'Equal terms for every institution', 10),
  ('Founding Ecosystem Partner', 800000, 1, 0.4, 'Summit + four shows + research; 40% counts to the summit', 11)
) as t(name, price, units, share, benefits, sort)
where e.slug = 'alignment-room-2027'
  and not exists (select 1 from sponsor_tiers s where s.event_id = e.id);
