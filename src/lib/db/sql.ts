import "server-only";
import { neon, types as neonTypes } from "@neondatabase/serverless";
import pg from "pg";

/**
 * One tiny query layer for the whole app.
 * - Neon (production): the HTTP driver, one round trip per query, ideal for serverless functions.
 * - Any other Postgres URL (local development, tests): node-postgres with a small pool.
 * Timestamps come back as ISO strings and DATE columns as "YYYY-MM-DD", so pages never juggle Date objects.
 */
export type Row = Record<string, unknown>;

const URL_ = process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? "";
export const dbConfigured = () => Boolean(URL_);

const DATE = 1082;
type Runner = (text: string, params: unknown[]) => Promise<Row[]>;
let runner: Runner | null = null;

const normalise = (rows: Row[]) => {
  for (const r of rows) for (const k in r) if (r[k] instanceof Date) r[k] = (r[k] as Date).toISOString();
  return rows;
};

function getRunner(): Runner {
  if (runner) return runner;
  if (!URL_) throw new Error("DATABASE_URL is not set.");
  if (/\.neon\.tech|neon\.build/.test(URL_)) {
    const fn = neon(URL_, {
      types: { getTypeParser: ((oid: number, format?: "text" | "binary") => (oid === DATE ? (v: string) => v : neonTypes.getTypeParser(oid, format as "text"))) as typeof neonTypes.getTypeParser },
    });
    runner = async (text, params) => normalise((await fn.query(text, params)) as Row[]);
  } else {
    pg.types.setTypeParser(DATE, (v) => v);
    const pool = new pg.Pool({ connectionString: URL_, max: Number(process.env.PG_POOL_MAX ?? 5), ssl: /sslmode=require/.test(URL_) ? { rejectUnauthorized: false } : undefined });
    runner = async (text, params) => normalise((await pool.query(text, params)).rows);
  }
  return runner;
}

/** Parameterised query. Never interpolate user input into `text`; pass it in `params`. */
export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await getRunner()(text, params)) as T[];
}
export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(text, params))[0] ?? null;
}
/** Tagged template: sql`select * from leads where id = ${id}` becomes a parameterised query. */
export function sql<T = Row>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]> {
  const text = strings.reduce((a, s, i) => a + s + (i < values.length ? `$${i + 1}` : ""), "");
  return q<T>(text, values);
}

/** Builds "insert into t (a,b) values ($1,$2) returning …" from an object, skipping undefined keys. */
export async function insert<T = Row>(table: string, data: Record<string, unknown>, returning = "*"): Promise<T> {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  const text = `insert into ${ident(table)} (${keys.map(ident).join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")}) returning ${returning}`;
  return (await q<T>(text, keys.map((k) => json(data[k]))))[0];
}
/** Multi-row insert. */
export async function insertMany(table: string, rows: Record<string, unknown>[]): Promise<number> {
  if (!rows.length) return 0;
  const keys = Object.keys(rows[0]);
  const params: unknown[] = [];
  const tuples = rows.map((r) => `(${keys.map((k) => { params.push(json(r[k])); return `$${params.length}`; }).join(", ")})`);
  const res = await q(`insert into ${ident(table)} (${keys.map(ident).join(", ")}) values ${tuples.join(", ")} returning 1`, params);
  return res.length;
}
/** "update t set a=$1, b=$2 where id=$3". Undefined keys are left alone. */
export async function update(table: string, id: string, data: Record<string, unknown>, key = "id"): Promise<number> {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined);
  if (!keys.length) return 0;
  const text = `update ${ident(table)} set ${keys.map((k, i) => `${ident(k)} = $${i + 1}`).join(", ")} where ${ident(key)} = $${keys.length + 1} returning 1`;
  return (await q(text, [...keys.map((k) => json(data[k])), id])).length;
}

const ident = (s: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`Bad identifier: ${s}`);
  return s;
};
/** Plain objects go to jsonb as JSON; arrays stay arrays (text[] columns) unless marked with jsonb(). */
const JSONB = Symbol("jsonb");
export const jsonb = (v: unknown) => ({ [JSONB]: true, v });
const json = (v: unknown) => {
  if (v && typeof v === "object" && JSONB in (v as object)) return JSON.stringify((v as { v: unknown }).v);
  if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)) return JSON.stringify(v);
  return v;
};

/** Escapes LIKE wildcards in user search text. */
export const like = (s: string) => `%${s.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
