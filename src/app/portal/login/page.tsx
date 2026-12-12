import { redirect } from "next/navigation";
import { SignIn } from "@/components/console/SignIn";
import { currentProfile } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/supa/config";

export const dynamic = "force-dynamic";

export default async function PortalLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await currentProfile()) redirect("/portal");
  const dest = next && next.startsWith("/portal") ? next : "/portal";
  return <SignIn title="Your portal" lede="Candidates, delegates and partners: see your application, your tickets and your QR pass. Use the email you applied or registered with." next={dest} configured={supabaseConfigured()} />;
}
