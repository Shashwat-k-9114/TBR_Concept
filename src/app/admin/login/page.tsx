import { redirect } from "next/navigation";
import { SignIn } from "@/components/console/SignIn";
import { currentProfile, isEditor } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/supa/config";

export const dynamic = "force-dynamic";
const safe = (n?: string) => (n && /^\/admin(\/|\?|$)/.test(n) && !n.startsWith("/admin/login") ? n : "/admin");

export default async function ConsoleLogin({ searchParams }: { searchParams: Promise<{ next?: string; denied?: string }> }) {
  const { next, denied } = await searchParams;
  const p = await currentProfile();
  if (p && isEditor(p)) redirect(safe(next));
  return <SignIn title="Team console" lede="CRM, events, email and the website's content. Team accounts only." next={safe(next)} configured={supabaseConfigured()} denied={Boolean(denied) || Boolean(p)} />;
}
