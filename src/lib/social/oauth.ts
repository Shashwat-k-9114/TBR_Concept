import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { PROVIDERS, type Platform } from "./connections";

export const STATE_COOKIE = "tbr_oauth";
export const isPlatform = (p: string): p is Platform => p === "instagram" || p === "youtube" || p === "linkedin";
export const redirectUri = (origin: string, p: Platform) => `${origin}/api/social/callback/${p}`;

/** The authorise URL plus a random state that must come back unchanged (stops forged callbacks). */
export function authorizeUrl(p: Platform, origin: string) {
  const state = randomBytes(18).toString("base64url");
  const cfg = PROVIDERS[p];
  const u = new URL(cfg.authorize);
  const id = process.env[cfg.env[0]]!;
  const params: Record<string, string> = p === "instagram"
    ? { client_id: id, redirect_uri: redirectUri(origin, p), response_type: "code", scope: cfg.scopes.join(","), state }
    : p === "youtube"
      ? { client_id: id, redirect_uri: redirectUri(origin, p), response_type: "code", scope: cfg.scopes.join(" "), access_type: "offline", prompt: "consent", include_granted_scopes: "true", state }
      : { client_id: id, redirect_uri: redirectUri(origin, p), response_type: "code", scope: cfg.scopes.join(" "), state };
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return { url: u.toString(), state: `${p}.${state}` };
}

export function stateOk(cookie: string | undefined, p: Platform, got: string | null) {
  if (!cookie || !got) return false;
  const want = Buffer.from(cookie), have = Buffer.from(`${p}.${got}`);
  return want.length === have.length && timingSafeEqual(want, have);
}
