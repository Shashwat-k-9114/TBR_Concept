import { redirect } from "next/navigation";
import { SignIn } from "@/components/console/SignIn";
import { currentProfile, platformConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function PortalLogin({ searchParams }: { searchParams: Promise<{ next?: string; expired?: string }> }) {
  const { next, expired } = await searchParams;
  if (await currentProfile()) redirect("/portal");
  const dest = next && next.startsWith("/portal") ? next : "/portal";
  return <SignIn title="Your portal" lede="Candidates, delegates and partners: see your application, your tickets and your QR pass. Use the email you applied or registered with." next={dest} configured={platformConfigured()} notice={expired ? "That sign-in link has expired or was already used. Request a new code." : undefined} />;
}
