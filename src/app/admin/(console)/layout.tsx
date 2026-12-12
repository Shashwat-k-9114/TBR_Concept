import "@/components/console/console.css";
import { ConsoleFrame } from "@/components/console/Nav";
import { requireStaff } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/supa/config";
import { Setup } from "@/components/console/Setup";

export const dynamic = "force-dynamic";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  if (!supabaseConfigured()) return <Setup />;
  const me = await requireStaff("editor");
  return <ConsoleFrame me={me.full_name ?? me.email} role={me.role}>{children}</ConsoleFrame>;
}
