// Validates db/migrations/*.sql against PGlite (embedded Postgres). Runs twice to prove it is re-runnable.
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync, readdirSync } from "node:fs";
const db = new PGlite({ extensions: { citext, pgcrypto } });
const files = readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort();
for (let pass = 1; pass <= 2; pass++) for (const f of files) { await db.exec(readFileSync(`db/migrations/${f}`, "utf8")); console.log(`pass ${pass}: ${f} ok`); }
console.log((await db.query("select count(*)::int n from sponsor_tiers")).rows, (await db.query("select slug, is_public from events")).rows);
