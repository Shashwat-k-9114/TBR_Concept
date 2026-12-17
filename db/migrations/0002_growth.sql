-- Growth modules: finance, tasks, activity log, email/WhatsApp campaigns, social media calendar.
-- Everything links back to the CRM (leads, organisations, events, users). Safe to re-run.

-- ---------------------------------------------------------------- activity log
create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references users (id) on delete set null,
  action text not null,                 -- e.g. lead.stage, invoice.paid, post.published
  entity text not null,                 -- lead, invoice, campaign, post, event, …
  entity_id uuid,
  summary text not null,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created on audit_log (created_at desc);
create index if not exists audit_log_entity on audit_log (entity, entity_id);

-- ---------------------------------------------------------------- tasks
create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  notes text,
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  due_on date,
  assignee_id uuid references users (id) on delete set null,
  created_by uuid references users (id) on delete set null,
  lead_id uuid references leads (id) on delete cascade,
  org_id uuid references organisations (id) on delete set null,
  event_id uuid references events (id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tasks_open on tasks (assignee_id, status, due_on);

-- ---------------------------------------------------------------- finance
create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('income', 'expense', 'capital', 'drawing')),
  occurred_on date not null default current_date,
  category text not null,
  description text not null,
  amount_inr numeric(12, 2) not null check (amount_inr >= 0),   -- excluding GST
  gst_inr numeric(12, 2) not null default 0,
  method text not null default 'bank' check (method in ('bank', 'upi', 'cash', 'card', 'cheque', 'other')),
  reference text,
  counterparty text,
  org_id uuid references organisations (id) on delete set null,
  lead_id uuid references leads (id) on delete set null,
  event_id uuid references events (id) on delete set null,
  invoice_id uuid references invoices (id) on delete set null,
  partner text,                          -- for capital / drawings: which founder
  receipt_url text,
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists transactions_date on transactions (occurred_on desc);
create index if not exists transactions_event on transactions (event_id);

alter table invoices add column if not exists items jsonb not null default '[]'::jsonb;
alter table invoices add column if not exists bill_to jsonb not null default '{}'::jsonb;
alter table invoices add column if not exists tax_mode text not null default 'none' check (tax_mode in ('none', 'cgst_sgst', 'igst'));
alter table invoices add column if not exists notes text;
alter table invoices add column if not exists event_id uuid references events (id) on delete set null;
alter table invoices add column if not exists public_token text unique default encode(gen_random_bytes(16), 'hex');
alter table invoices add column if not exists created_by uuid references users (id) on delete set null;

create table if not exists budgets (
  id uuid primary key default gen_random_uuid(),
  month date not null,                   -- first day of the month
  category text not null,
  amount_inr numeric(12, 2) not null,
  event_id uuid references events (id) on delete cascade,
  unique (month, category, event_id)
);

insert into site_settings (key, value) values
  ('finance', '{"legal_name":"The Believing Room LLP","address":"New Delhi, India","gstin":"","pan":"","state":"Delhi","bank":"","upi":"","invoice_prefix":"TBR","fy_start_month":4}')
on conflict (key) do nothing;

-- ---------------------------------------------------------------- campaigns (email and WhatsApp)
alter table leads add column if not exists whatsapp_optin boolean not null default false;
alter table leads add column if not exists whatsapp_optin_at timestamptz;

create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  channel text not null check (channel in ('email', 'whatsapp')),
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'sending', 'sent', 'failed')),
  segment jsonb not null default '{}'::jsonb,
  subject text,
  title text,
  body text,
  cta_label text,
  cta_href text,
  wa_template text,
  wa_lang text default 'en',
  wa_params jsonb not null default '[]'::jsonb,   -- body variables: "first_name" | "org" | literal text
  scheduled_at timestamptz,
  sent_at timestamptz,
  stats jsonb not null default '{}'::jsonb,
  error text,
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table email_log add column if not exists campaign_id uuid references campaigns (id) on delete set null;
create index if not exists email_log_campaign on email_log (campaign_id);

create table if not exists wa_messages (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('out', 'in')),
  phone text not null,                   -- E.164 digits, e.g. 919812345678
  lead_id uuid references leads (id) on delete set null,
  campaign_id uuid references campaigns (id) on delete set null,
  template text,
  body text,
  wa_id text unique,
  status text not null default 'queued',
  error text,
  sent_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wa_messages_phone on wa_messages (phone, created_at desc);

-- ---------------------------------------------------------------- social media calendar
alter table media add column if not exists jpeg_url text;      -- Instagram only accepts JPEG
alter table media add column if not exists kind text not null default 'image' check (kind in ('image', 'video'));

create table if not exists social_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  platforms text[] not null default '{instagram}',
  format text not null default 'post' check (format in ('post', 'reel', 'carousel', 'story', 'short', 'video', 'article')),
  status text not null default 'idea' check (status in ('idea', 'draft', 'review', 'approved', 'scheduled', 'published', 'failed')),
  scheduled_at timestamptz,
  caption text not null default '',
  hashtags text,
  media_ids uuid[] not null default '{}',
  video_url text,
  assignee_id uuid references users (id) on delete set null,
  approved_by uuid references users (id) on delete set null,
  event_id uuid references events (id) on delete set null,
  campaign_tag text,
  auto_publish boolean not null default false,
  published_at timestamptz,
  published_url text,
  external_ids jsonb not null default '{}'::jsonb,
  error text,
  notes text,
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists social_posts_when on social_posts (scheduled_at);

-- ---------------------------------------------------------------- updated_at
do $$ declare t text; begin
  foreach t in array array['tasks', 'campaigns', 'wa_messages', 'social_posts'] loop
    execute format('drop trigger if exists touch on %I; create trigger touch before update on %I for each row execute function touch_updated_at();', t, t);
  end loop;
end $$;
