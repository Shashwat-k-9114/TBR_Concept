"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard, Users, KanbanSquare, GraduationCap, CalendarDays, Building2, Mail, Images, Newspaper, Clapperboard,
  Handshake, HelpCircle, Settings2, ShieldCheck, Menu, X, FileSpreadsheet, Receipt, ScanLine,
  Activity, ListTodo, Megaphone, MessageCircle, CalendarRange, Wallet, FileText, PiggyBank, ArrowLeftRight,
} from "lucide-react";

type Item = { href: string; label: string; icon: ReactNode; team?: boolean; founder?: boolean };
const GROUPS: { label: string; items: Item[] }[] = [
  { label: "Run", items: [
    { href: "/admin", label: "Dashboard", icon: <LayoutDashboard size={17} />, team: true },
    { href: "/admin/activity", label: "Activity", icon: <Activity size={17} />, team: true },
    { href: "/admin/tasks", label: "Tasks", icon: <ListTodo size={17} /> },
    { href: "/admin/leads", label: "Leads", icon: <Users size={17} />, team: true },
    { href: "/admin/pipeline", label: "Pipeline", icon: <KanbanSquare size={17} />, team: true },
    { href: "/admin/applications", label: "Candidates", icon: <GraduationCap size={17} />, team: true },
    { href: "/admin/organisations", label: "Organisations", icon: <Building2 size={17} />, team: true },
  ] },
  { label: "Events", items: [
    { href: "/admin/events", label: "Events", icon: <CalendarDays size={17} />, team: true },
    { href: "/admin/checkin", label: "Check-in", icon: <ScanLine size={17} />, team: true },
    { href: "/admin/sponsorships", label: "Sponsorships", icon: <Receipt size={17} />, team: true },
  ] },
  { label: "Marketing", items: [
    { href: "/admin/social", label: "Social calendar", icon: <CalendarRange size={17} /> },
    { href: "/admin/campaigns", label: "Campaigns", icon: <Megaphone size={17} />, team: true },
    { href: "/admin/whatsapp", label: "WhatsApp", icon: <MessageCircle size={17} />, team: true },
    { href: "/admin/email", label: "Email log", icon: <Mail size={17} />, team: true },
  ] },
  { label: "Finance", items: [
    { href: "/admin/finance", label: "Overview", icon: <Wallet size={17} />, founder: true },
    { href: "/admin/finance/transactions", label: "Transactions", icon: <ArrowLeftRight size={17} />, founder: true },
    { href: "/admin/finance/invoices", label: "Invoices", icon: <FileText size={17} />, founder: true },
    { href: "/admin/finance/budgets", label: "Budgets", icon: <PiggyBank size={17} />, founder: true },
  ] },
  { label: "Website", items: [
    { href: "/admin/content/gallery", label: "Gallery", icon: <Images size={17} /> },
    { href: "/admin/content/blog", label: "Blog", icon: <Newspaper size={17} /> },
    { href: "/admin/content/social", label: "Social & reels", icon: <Clapperboard size={17} /> },
    { href: "/admin/content/partners", label: "Partners", icon: <Handshake size={17} /> },
    { href: "/admin/content/faqs", label: "FAQs", icon: <HelpCircle size={17} /> },
    { href: "/admin/content/settings", label: "Site settings", icon: <Settings2 size={17} /> },
  ] },
  { label: "Admin", items: [
    { href: "/admin/team", label: "Team access", icon: <ShieldCheck size={17} />, team: true },
    { href: "/admin/sheets", label: "Legacy sheet", icon: <FileSpreadsheet size={17} />, team: true },
  ] },
];

export function ConsoleFrame({ children, me, role }: { children: ReactNode; me: string; role: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const team = role === "founder" || role === "team";
  const active = (href: string) => (href === "/admin" || href === "/admin/finance" ? path === href : path === href || path.startsWith(href + "/"));

  return (
    <div className="con" data-nav={open ? "open" : "closed"}>
      <div className="con-mtop">
        <button type="button" className="adm-icon-btn" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={20} /></button>
        <b style={{ fontFamily: "var(--font-display)" }}>TBR Console</b>
        <span style={{ width: 36 }} />
      </div>
      <nav className="con-side" aria-label="Console" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
          <Link href="/admin" className="con-logo">
            <img src="/brand/show-emblem-96.webp" width={34} height={34} alt="" />
            <div><b>The Believing Room</b><span>Team console</span></div>
          </Link>
          <button type="button" className="adm-icon-btn con-close" aria-label="Close menu" onClick={() => setOpen(false)} style={{ display: open ? "inline-grid" : "none" }}><X size={18} /></button>
        </div>
        {GROUPS.map((g) => {
          const items = g.items.filter((i) => (i.founder ? role === "founder" : team || !i.team));
          if (!items.length) return null;
          return (
            <div key={g.label}>
              <p className="con-group">{g.label}</p>
              {items.map((i) => (
                <Link key={i.href} href={i.href} className="con-link" aria-current={active(i.href) ? "page" : undefined} prefetch={false} onClick={() => setOpen(false)}>
                  {i.icon}{i.label}
                </Link>
              ))}
            </div>
          );
        })}
        <div className="con-me">
          <span>{me}<br /><span className="con-pill" data-tone="gold">{role}</span></span>
          <a href="/" className="adm-link" target="_blank" rel="noreferrer">View website ↗</a>
          <form action="/auth/signout" method="post"><button className="adm-btn adm-btn-small" type="submit">Sign out</button></form>
        </div>
      </nav>
      <div className="con-main">{children}</div>
    </div>
  );
}
