import "@/components/console/console.css";
import "@/components/console/premium.css";
import { Inter, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import { ConsoleFrame } from "@/components/console/Nav";
import { platformConfigured, requireStaff } from "@/lib/auth";
import { Setup } from "@/components/console/Setup";

export const dynamic = "force-dynamic";

// Console type: Inter for the interface (closest open match to SF Pro), Instrument Serif for moments, JetBrains Mono for figures.
const sans = Inter({ subsets: ["latin"], variable: "--c-sans", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--c-serif", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--c-mono", display: "swap" });

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  if (!platformConfigured()) return <Setup />;
  const me = await requireStaff("editor");
  return <div className={`${sans.variable} ${serif.variable} ${mono.variable} con-fonts`}><ConsoleFrame me={me.full_name ?? me.email} role={me.role}>{children}</ConsoleFrame></div>;
}
