-- Talent platform: divisions (college, show), portals for companies and colleges, and TBR-brokered introductions.

-- Portal users belong to an organisation: a company sees the talent pool, a college sees its own students.
alter table users add column if not exists org_id uuid references organisations (id) on delete set null;
create index if not exists users_org_idx on users (org_id);

-- Normalised name so "BIT Mesra Noida" typed five ways still lands on one college.
alter table organisations add column if not exists name_key text;
update organisations set name_key = lower(regexp_replace(name, '[^a-zA-Z0-9]+', '', 'g')) where name_key is null;
create index if not exists organisations_name_key_idx on organisations (kind, name_key);

-- Candidates: which college, which show, did they turn up, and what the talent pool shows.
alter table applications add column if not exists org_id uuid references organisations (id) on delete set null;
alter table applications add column if not exists event_id uuid references events (id) on delete set null;
alter table applications add column if not exists attendance text check (attendance in ('attended', 'walk_in', 'no_show'));
alter table applications add column if not exists pitch_video_url text;
alter table applications add column if not exists headline text;
-- Feedback written for the candidate. Shown to the candidate, and to recruiters in the talent pool.
alter table applications add column if not exists feedback text;
-- Candidates can hide themselves from the talent pool at any time from their portal.
alter table applications add column if not exists pool_visible boolean not null default true;
create index if not exists applications_org_idx on applications (org_id);
create index if not exists applications_event_idx on applications (event_id);

-- Audience and other registrations can be tied to a college too.
alter table registrations add column if not exists org_id uuid references organisations (id) on delete set null;

-- Which organisations took part in which show, and how.
create table if not exists event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id) on delete cascade,
  org_id uuid not null references organisations (id) on delete cascade,
  contact_id uuid references contacts (id) on delete set null,
  role text not null check (role in ('recruiter', 'panelist', 'sponsor', 'host', 'partner')),
  notes text,
  created_at timestamptz not null default now(),
  unique (event_id, org_id, role)
);

-- A company asks TBR to introduce them to a candidate. Contact details are never shown; the team brokers every step.
create table if not exists talent_requests (
  id uuid primary key default gen_random_uuid(),
  ref text unique not null,
  application_id uuid not null references applications (id) on delete cascade,
  org_id uuid references organisations (id) on delete set null,
  requested_by uuid references users (id) on delete set null,
  kind text not null check (kind in ('intro', 'interview', 'offer', 'more_info')),
  role_title text,
  message text,
  status text not null default 'new' check (status in ('new', 'asked_candidate', 'candidate_yes', 'candidate_no', 'connected', 'closed')),
  team_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists talent_requests_app_idx on talent_requests (application_id);
create index if not exists talent_requests_org_idx on talent_requests (org_id);

-- A recruiter's private shortlist.
create table if not exists talent_shortlist (
  user_id uuid not null references users (id) on delete cascade,
  application_id uuid not null references applications (id) on delete cascade,
  note text,
  created_at timestamptz not null default now(),
  primary key (user_id, application_id)
);

-- Requests from colleges to TBR (host a show, readiness workshop, report).
create table if not exists college_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations (id) on delete cascade,
  requested_by uuid references users (id) on delete set null,
  kind text not null,
  message text,
  status text not null default 'new' check (status in ('new', 'in_progress', 'done', 'declined')),
  created_at timestamptz not null default now()
);
