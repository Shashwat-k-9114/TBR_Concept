import type { Metadata } from "next";
import "@/components/admin/admin.css";
import "@/components/console/console.css";

export const metadata: Metadata = { title: { absolute: "Your portal · The Believing Room" }, robots: { index: false, follow: false } };

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <div className="adm">{children}</div>;
}
