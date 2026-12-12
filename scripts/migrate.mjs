// Applies db/migrations/*.sql in order to DATABASE_URL and records them in schema_migrations.
// Usage: DATABASE_URL=postgres://… node scripts/migrate.mjs
import pg from "pg";
import { readFileSync, readdirSync } from "node:fs";
const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
if (!url) { console.error("Set DATABASE_URL first."); process.exit(1); }
const client = new pg.Client({ connectionString: url, ssl: /sslmode=require|neon\.tech/.test(url) ? { rejectUnauthorized: false } : undefined });
await client.connect();
await client.query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
const done = new Set((await client.query("select name from schema_migrations")).rows.map((r) => r.name));
for (const f of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(f)) { console.log(`skip ${f}`); continue; }
  await client.query("begin");
  try {
    await client.query(readFileSync(`db/migrations/${f}`, "utf8"));
    await client.query("insert into schema_migrations (name) values ($1)", [f]);
    await client.query("commit");
    console.log(`applied ${f}`);
  } catch (e) {
    await client.query("rollback");
    console.error(`failed ${f}: ${e.message}`);
    process.exit(1);
  }
}
await client.end();
