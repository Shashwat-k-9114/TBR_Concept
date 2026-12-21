import { isTeam, type Role } from "@/lib/auth";

export function portalNav(role: Role) {
  const talent = [{ href: "/portal/talent", label: "Talent pool" }, { href: "/portal/talent/requests", label: "Requests" }];
  if (role === "company") return talent;
  if (role === "college") return [{ href: "/portal/campus", label: "Campus" }];
  if (isTeam({ id: "", email: "", full_name: null, role })) return [...talent, { href: "/portal", label: "Candidate view" }, { href: "/admin", label: "Console" }];
  return [{ href: "/portal", label: "Your portal" }];
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
