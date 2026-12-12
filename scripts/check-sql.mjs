// Validates supabase/migrations/*.sql against PGlite with minimal Supabase stubs (auth, storage, roles). Runs twice to prove it is re-runnable.
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync, readdirSync } from "node:fs";
const db = new PGlite({ extensions: { citext, pgcrypto } });
await db.exec(`
  create role anon; create role authenticated;
  create schema auth; create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
  create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$;
  create schema storage; create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;`);
const files = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort();
for (let pass = 1; pass <= 2; pass++) for (const f of files) { await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8")); console.log(`pass ${pass}: ${f} ok`); }
await db.exec(`insert into team_allowlist (email, role) values ('a@b.com','founder');
  insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000001','A@b.com');`);
console.log((await db.query("select email, role from profiles")).rows);
console.log((await db.query("select count(*) from sponsor_tiers")).rows, (await db.query("select slug from events")).rows);
