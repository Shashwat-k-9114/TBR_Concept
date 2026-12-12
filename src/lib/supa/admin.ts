import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

let cached: SupabaseClient | null = null;

/** Service-role client for trusted server code only (form intake, webhooks, cron). Bypasses row-level security. */
export function adminClient(): SupabaseClient {
  if (!cached) {
    cached = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}
