-- Approximate visit location for the analytics globe: Vercel's city-level coordinates rounded to 0.1° (about 10 km). No IP is stored.
alter table web_events add column if not exists lat numeric(4, 1);
alter table web_events add column if not exists lng numeric(4, 1);

-- Editable public-site copy. One row per page or block; `value` holds only the fields that differ from the code defaults.
create table if not exists site_content (
  key text primary key check (key ~ '^[a-z0-9][a-z0-9_.-]{1,60}$'),
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references users (id) on delete set null,
  updated_at timestamptz not null default now()
);
