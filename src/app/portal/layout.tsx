import type { Metadata } from "next";
import "@/components/admin/admin.css";
import "@/components/console/console.css";
import "@/components/console/premium.css";
import "@/components/portal/portal.css";
import { Cinzel, EB_Garamond, JetBrains_Mono } from "next/font/google";

export const metadata: Metadata = { title: { absolute: "Your portal · The Believing Room" }, robots: { index: false, follow: false } };

const sans = EB_Garamond({ subsets: ["latin"], variable: "--c-sans", display: "swap" });
const serif = Cinzel({ subsets: ["latin"], variable: "--c-serif", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--c-mono", display: "swap" });

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <div className={`adm con-fonts pt-root ${sans.variable} ${serif.variable} ${mono.variable}`}>{children}</div>;
}
