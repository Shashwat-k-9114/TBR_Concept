-- Per-event WhatsApp message wording for each group (candidates, audience, recruiters and guests).
alter table events add column if not exists wa_texts jsonb not null default '{}'::jsonb;
-- Which registration a WhatsApp message was about, so each event shows who has had their details.
alter table wa_messages add column if not exists registration_id uuid references registrations (id) on delete set null;
create index if not exists wa_messages_registration on wa_messages (registration_id) where registration_id is not null;
