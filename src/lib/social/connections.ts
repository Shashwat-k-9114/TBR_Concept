import "server-only";
import { one, q } from "@/lib/db/sql";
import { seal, unseal } from "@/lib/crypto";

export type Platform = "instagram" | "youtube" | "linkedin";
export const CONNECTABLE: Platform[] = ["instagram", "youtube", "linkedin"];

/** What each platform needs, in plain words, for the connect screen. */
export const PROVIDERS: Record<Platform, { label: string; env: [string, string]; needs: string; scopes: string[]; authorize: string }> = {
  instagram: {
    label: "Instagram", env: ["INSTAGRAM_APP_ID", "INSTAGRAM_APP_SECRET"],
    needs: "An Instagram professional (Business or Creator) account and a Meta app with Instagram login.",
    scopes: ["instagram_business_basic", "instagram_business_content_publish", "instagram_business_manage_insights"],
    authorize: "https://www.instagram.com/oauth/authorize",
  },
  youtube: {
    label: "YouTube", env: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    needs: "A Google Cloud project with the YouTube Data API and YouTube Analytics API switched on.",
    scopes: ["https://www.googleapis.com/auth/youtube.readonly", "https://www.googleapis.com/auth/yt-analytics.readonly", "https://www.googleapis.com/auth/youtube.upload"],
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
  },
  linkedin: {
    label: "LinkedIn", env: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
    needs: "A LinkedIn app approved for the Community Management API, and admin rights on the company page.",
    scopes: ["r_organization_social", "w_organization_social", "rw_organization_admin", "r_organization_followers"],
    authorize: "https://www.linkedin.com/oauth/v2/authorization",
  },
};
export const providerReady = (p: Platform) => PROVIDERS[p].env.every((k) => Boolean(process.env[k]));

export type Connection = {
  id: string; platform: Platform; account_id: string; account_name: string | null; account_handle: string | null; avatar_url: string | null;
  token: string; refresh: string | null; token_expires_at: string | null; meta: Record<string, unknown>; status: string; error: string | null; last_sync_at: string | null;
};
type Row = Omit<Connection, "token" | "refresh"> & { access_token_enc: string; refresh_token_enc: string | null };
const open = (r: Row): Connection => ({ ...r, token: unseal(r.access_token_enc), refresh: r.refresh_token_enc ? unseal(r.refresh_token_enc) : null });

export async function connections(): Promise<Connection[]> {
  const rows = await q<Row>("select * from social_connections where status <> 'disconnected' order by platform");
  return rows.flatMap((r) => { try { return [open(r)]; } catch { return []; } });
}

/** Public view for pages: never includes tokens. */
export async function connectionSummary() {
  return q<{ id: string; platform: Platform; account_name: string | null; account_handle: string | null; avatar_url: string | null; status: string; error: string | null; last_sync_at: string | null; token_expires_at: string | null }>(
    "select id, platform, account_name, account_handle, avatar_url, status, error, last_sync_at, token_expires_at from social_connections where status <> 'disconnected' order by platform");
}

export async function saveConnection(c: { platform: Platform; account_id: string; account_name?: string | null; account_handle?: string | null; avatar_url?: string | null;
  token: string; refresh?: string | null; expires_in?: number | null; scopes?: string[]; meta?: Record<string, unknown>; by: string | null }) {
  const expires = c.expires_in ? new Date(Date.now() + c.expires_in * 1000).toISOString() : null;
  await q(
    `insert into social_connections (platform, account_id, account_name, account_handle, avatar_url, access_token_enc, refresh_token_enc, token_expires_at, scopes, meta, status, error, connected_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, 'active', null, $11)
     on conflict (platform, account_id) do update set account_name = excluded.account_name, account_handle = excluded.account_handle, avatar_url = excluded.avatar_url,
       access_token_enc = excluded.access_token_enc, refresh_token_enc = coalesce(excluded.refresh_token_enc, social_connections.refresh_token_enc),
       token_expires_at = excluded.token_expires_at, scopes = excluded.scopes, meta = excluded.meta, status = 'active', error = null, connected_by = excluded.connected_by`,
    [c.platform, c.account_id, c.account_name ?? null, c.account_handle ?? null, c.avatar_url ?? null, seal(c.token), c.refresh ? seal(c.refresh) : null, expires, c.scopes ?? [], JSON.stringify(c.meta ?? {}), c.by]);
  // Only one active account per platform: older ones step aside.
  await q("update social_connections set status = 'disconnected' where platform = $1 and account_id <> $2 and status <> 'disconnected'", [c.platform, c.account_id]);
}

export async function updateToken(id: string, token: string, expiresIn: number | null, refresh?: string | null) {
  await q("update social_connections set access_token_enc = $1, token_expires_at = $2, refresh_token_enc = coalesce($3, refresh_token_enc), status = 'active', error = null where id = $4",
    [seal(token), expiresIn ? new Date(Date.now() + expiresIn * 1000).toISOString() : null, refresh ? seal(refresh) : null, id]);
}

export async function markError(id: string, error: string, expired = false) {
  await q("update social_connections set status = $1, error = $2 where id = $3", [expired ? "expired" : "error", error.slice(0, 500), id]);
}

export async function activeConnection(platform: Platform) {
  return (await connections()).find((c) => c.platform === platform && c.status !== "disconnected") ?? null;
}

export async function disconnect(id: string) {
  await one("update social_connections set status = 'disconnected', access_token_enc = 'revoked', refresh_token_enc = null where id = $1 returning 1", [id]);
}

/** Small JSON fetch with a readable error. */
export async function api<T>(url: string, init: RequestInit & { label: string }): Promise<T> {
  const r = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(25000) });
  const text = await r.text();
  let j: unknown = null;
  try { j = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!r.ok) {
    const e = j as { error?: { message?: string; error_user_msg?: string } | string; message?: string; error_description?: string } | null;
    const msg = typeof e?.error === "string" ? (e.error_description ?? e.error) : e?.error?.error_user_msg ?? e?.error?.message ?? e?.message ?? text.slice(0, 200);
    const err = new Error(`${init.label}: ${msg || r.status}`) as Error & { status?: number };
    err.status = r.status;
    throw err;
  }
  return j as T;
}
