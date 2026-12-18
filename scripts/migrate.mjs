// Applies db/migrations/*.sql in order and records them in schema_migrations. Each file runs in one transaction.
// Neon URLs go over Neon's HTTPS endpoint (works where port 5432 is blocked); any other Postgres uses node-postgres.
// Usage: DATABASE_URL=postgres://… npm run db:migrate
import { readFileSync, readdirSync } from "node:fs";

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
// --if-configured (used by the Vercel build) skips quietly when no database is connected yet.
if (!url) { if (process.argv.includes("--if-configured")) { console.log("db:migrate skipped (no DATABASE_URL)"); process.exit(0); } console.error("Set DATABASE_URL first."); process.exit(1); }

/** Splits SQL into statements, respecting quotes, comments and $tag$ dollar-quoting. */
export function splitSql(sql) {
  const out = []; let cur = ""; let i = 0;
  while (i < sql.length) {
    const c = sql[i], two = sql.slice(i, i + 2);
    if (two === "--") { const j = sql.indexOf("\n", i); const end = j < 0 ? sql.length : j; cur += sql.slice(i, end); i = end; continue; }
    if (c === "'") { let j = i + 1; while (j < sql.length && !(sql[j] === "'" && sql[j + 1] !== "'")) j += sql[j] === "'" ? 2 : 1; cur += sql.slice(i, j + 1); i = j + 1; continue; }
    if (c === "$") { const m = sql.slice(i).match(/^\$[A-Za-z_]*\$/); if (m) { const j = sql.indexOf(m[0], i + m[0].length); cur += sql.slice(i, j + m[0].length); i = j + m[0].length; continue; } }
    if (c === ";") { if (cur.trim()) out.push(cur.trim()); cur = ""; i++; continue; }
    cur += c; i++;
  }
  if (cur.replace(/--.*$/gm, "").trim()) out.push(cur.trim());
  return out.filter((s) => s.replace(/--.*$/gm, "").trim());
}

let run, runTx, close = async () => {};
if (/\.neon\.tech/.test(url)) {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(url);
  run = (text, params = []) => sql.query(text, params);
  runTx = (stmts) => sql.transaction(stmts.map(([t, p]) => sql.query(t, p ?? [])));
} else {
  const pg = (await import("pg")).default;
  const client = new pg.Client({ connectionString: url, ssl: /sslmode=require/.test(url) ? { rejectUnauthorized: false } : undefined });
  await client.connect();
  run = async (text, params = []) => (await client.query(text, params)).rows;
  runTx = async (stmts) => {
    await client.query("begin");
    try { for (const [t, p] of stmts) await client.query(t, p ?? []); await client.query("commit"); } catch (e) { await client.query("rollback"); throw e; }
  };
  close = () => client.end();
}

await run("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
const done = new Set((await run("select name from schema_migrations")).map((r) => r.name));
for (const f of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(f)) { console.log(`skip ${f}`); continue; }
  const stmts = splitSql(readFileSync(`db/migrations/${f}`, "utf8")).map((s) => [s]);
  try {
    // Preview and production builds can start together against one database. The advisory lock makes the second wait;
    // every migration is written to be re-runnable, so it then re-applies harmlessly and the record is kept once.
    await runTx([["select pg_advisory_xact_lock(7240011)"], ...stmts, ["insert into schema_migrations (name) values ($1) on conflict (name) do nothing", [f]]]);
    console.log(`applied ${f} (${stmts.length} statements)`);
  } catch (e) {
    console.error(`failed ${f}: ${e.message}`);
    process.exit(1);
  }
}
await close();
