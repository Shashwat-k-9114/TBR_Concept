import type { Metadata, Viewport } from "next";
import "@/components/admin/admin.css";

export const metadata: Metadata = {
  title: { absolute: "Admin · The Believing Room" },
  robots: { index: false, follow: false, nocache: true },
  manifest: "/ops.webmanifest",
  appleWebApp: { capable: true, title: "TBR Ops", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#120c17", viewportFit: "cover" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="adm">{children}</div>;
}
