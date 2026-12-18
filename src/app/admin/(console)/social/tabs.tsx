import Link from "next/link";

const TABS = [["calendar", "/admin/social", "Calendar"], ["board", "/admin/social?view=board", "By status"], ["library", "/admin/social/library", "Published library"]] as const;

export function SocialTabs({ current, query = "" }: { current: "calendar" | "board" | "library"; query?: string }) {
  return (
    <nav className="con-tabs" aria-label="Social views">
      {TABS.map(([k, href, label]) => (
        <Link key={k} href={k === "library" ? href : `${href}${query ? (href.includes("?") ? "&" : "?") + query : ""}`} aria-current={current === k ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
