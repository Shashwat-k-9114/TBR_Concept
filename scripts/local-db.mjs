// Local Postgres for development and tests, no install needed: PGlite (Postgres compiled to WASM) behind the Postgres wire protocol.
// Usage: npm run db:local, then DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres npm run db:migrate && npm run dev
// Data lives in memory and is gone when this stops.
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
const db = await PGlite.create({ extensions: { citext, pgcrypto } });
const server = new PGLiteSocketServer({ db, port: 5433, host: "127.0.0.1", maxConnections: 20 });
await server.start();
console.log("pglite listening 5433");
