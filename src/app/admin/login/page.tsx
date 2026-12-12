import { redirect } from "next/navigation";
import { SignIn } from "@/components/console/SignIn";
import { currentProfile, isEditor, platformConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";
const safe = (n?: string) => (n && /^\/admin(\/|\?|$)/.test(n) && !n.startsWith("/admin/login") ? n : "/admin");

export default async function ConsoleLogin({ searchParams }: { searchParams: Promise<{ next?: string; denied?: string }> }) {
  const { next, denied } = await searchParams;
  const p = await currentProfile();
  if (p && isEditor(p)) redirect(safe(next));
  const notice = denied || p ? "That account doesn't have team access. Ask a founder to add your email under Team access." : undefined;
  return <SignIn title="Team console" lede="CRM, events, email and the website's content. Team accounts only." next={safe(next)} configured={platformConfigured()} notice={notice} />;
}
