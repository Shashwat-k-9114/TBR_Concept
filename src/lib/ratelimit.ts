import "server-only";
import { one } from "@/lib/db/sql";

/** Fixed-window limit shared by every serverless instance. Returns true when the call is allowed. */
export async function allow(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const r = await one<{ hits: number }>(
    `insert into rate_limits (key, window_start, hits) values ($1, now(), 1)
     on conflict (key) do update set
       hits = case when rate_limits.window_start < now() - make_interval(secs => $2) then 1 else rate_limits.hits + 1 end,
       window_start = case when rate_limits.window_start < now() - make_interval(secs => $2) then now() else rate_limits.window_start end
     returning hits`,
    [key, windowSeconds],
  );
  return (r?.hits ?? 0) <= max;
}
