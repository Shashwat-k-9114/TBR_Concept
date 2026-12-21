"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ConsoleFx, moduleOf } from "./ConsoleFx";
import {
  LayoutDashboard, Users, KanbanSquare, GraduationCap, CalendarDays, Building2, Mail, Images, Newspaper, Clapperboard,
  Handshake, HelpCircle, Settings2, ShieldCheck, Menu, X, FileSpreadsheet, Receipt, ScanLine,
  Activity, ListTodo, UsersRound, Sparkles, Megaphone, MessageCircle, CalendarRange, Wallet, FileText, PiggyBank, ArrowLeftRight, Search, Link2, Sun, LifeBuoy, BarChart3, Globe, TrendingUp, QrCode,
} from "lucide-react";

type Item = { href: string; label: string; icon: ReactNode; team?: boolean; founder?: boolean };
const GROUPS: { label: string; items: Item[] }[] = [
  { label: "Run", items: [
    { href: "/admin", label: "Ops center", icon: <LayoutDashboard size={17} /> },
    { href: "/admin/activity", label: "Activity", icon: <Activity size={17} />, team: true },
    { href: "/admin/tasks", label: "Tasks", icon: <ListTodo size={17} /> },
    { href: "/admin/leads", label: "Leads", icon: <Users size={17} />, team: true },
    { href: "/admin/pipeline", label: "Pipeline", icon: <KanbanSquare size={17} />, team: true },
    { href: "/admin/applications", label: "Candidates", icon: <GraduationCap size={17} />, team: true },
    { href: "/admin/organisations", label: "Organisations", icon: <Building2 size={17} />, team: true },
  ] },
  { label: "Talent", items: [
    { href: "/admin/people", label: "People", icon: <UsersRound size={17} />, team: true },
    { href: "/admin/introductions", label: "Introductions", icon: <Handshake size={17} />, team: true },
    { href: "/portal/talent", label: "Talent pool", icon: <Sparkles size={17} />, team: true },
  ] },
  { label: "Events", items: [
    { href: "/admin/events", label: "Events", icon: <CalendarDays size={17} />, team: true },
    { href: "/admin/checkin", label: "Check-in", icon: <ScanLine size={17} />, team: true },
    { href: "/admin/sponsorships", label: "Sponsorships", icon: <Receipt size={17} />, team: true },
  ] },
  { label: "Marketing", items: [
    { href: "/admin/social", label: "Social calendar", icon: <CalendarRange size={17} /> },
    { href: "/admin/social/library", label: "Published links", icon: <Link2 size={17} /> },
    { href: "/admin/campaigns", label: "Campaigns", icon: <Megaphone size={17} />, team: true },
    { href: "/admin/whatsapp", label: "WhatsApp", icon: <MessageCircle size={17} />, team: true },
    { href: "/admin/email", label: "Email log", icon: <Mail size={17} />, team: true },
  ] },
  { label: "Analytics", items: [
    { href: "/admin/analytics", label: "Overview", icon: <BarChart3 size={17} />, team: true },
    { href: "/admin/analytics/website", label: "Website", icon: <Globe size={17} />, team: true },
    { href: "/admin/analytics/social", label: "Social", icon: <TrendingUp size={17} /> },
    { href: "/admin/analytics/links", label: "Tracked links", icon: <QrCode size={17} /> },
  ] },
  { label: "Finance", items: [
    { href: "/admin/finance", label: "Overview", icon: <Wallet size={17} />, founder: true },
    { href: "/admin/finance/transactions", label: "Transactions", icon: <ArrowLeftRight size={17} />, founder: true },
    { href: "/admin/finance/invoices", label: "Invoices", icon: <FileText size={17} />, founder: true },
    { href: "/admin/finance/budgets", label: "Budgets", icon: <PiggyBank size={17} />, founder: true },
  ] },
  { label: "Website", items: [
    { href: "/admin/content/pages", label: "Pages and text", icon: <FileText size={17} /> },
    { href: "/admin/content/episodes", label: "Episodes", icon: <Clapperboard size={17} /> },
    { href: "/admin/content/gallery", label: "Gallery", icon: <Images size={17} /> },
    { href: "/admin/content/blog", label: "Blog", icon: <Newspaper size={17} /> },
    { href: "/admin/content/social", label: "Social & reels", icon: <Clapperboard size={17} /> },
    { href: "/admin/content/partners", label: "Partners", icon: <Handshake size={17} /> },
    { href: "/admin/content/faqs", label: "FAQs", icon: <HelpCircle size={17} /> },
    { href: "/admin/content/settings", label: "Site settings", icon: <Settings2 size={17} /> },
  ] },
  { label: "Admin", items: [
    { href: "/admin/team", label: "Team access", icon: <ShieldCheck size={17} />, team: true },
    { href: "/admin/help", label: "Help", icon: <LifeBuoy size={17} /> },
    { href: "/admin/sheets", label: "Legacy sheet", icon: <FileSpreadsheet size={17} />, team: true },
  ] },
];

export function ConsoleFrame({ children, me, role }: { children: ReactNode; me: string; role: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const team = role === "founder" || role === "team";
  const active = (href: string) => (href === "/admin" || href === "/admin/finance" || href === "/admin/analytics" ? path === href : href === "/admin/social" ? path === href || (path.startsWith("/admin/social/") && !path.startsWith("/admin/social/library")) : path === href || path.startsWith(href + "/"));
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.documentElement.style.overflow = ""; };
  }, [open]);
  useEffect(() => {
    // "/" focuses search on a keyboard, like most tools.
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== "/" || /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) return;
      const box = document.querySelector<HTMLInputElement>(".con-side-search input");
      if (box && box.offsetParent) { e.preventDefault(); box.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const tabs: { href: string; label: string; icon: ReactNode }[] = [
    { href: "/admin", label: "Today", icon: <Sun size={21} /> },
    ...(team ? [{ href: "/admin/leads", label: "Leads", icon: <Users size={21} /> }] : []),
    { href: "/admin/tasks", label: "Tasks", icon: <ListTodo size={21} /> },
    { href: "/admin/social", label: "Social", icon: <CalendarRange size={21} /> },
    ...(team ? [] : [{ href: "/admin/social/library", label: "Links", icon: <Link2 size={21} /> }]),
  ];

  return (
    <div className="con" data-nav={open ? "open" : "closed"}>
      <header className="con-mtop">
        <Link href="/admin" className="con-mtop-brand"><img src="/brand/show-emblem-96.webp" width={28} height={28} alt="" /><b>TBR Ops</b></Link>
        <Link href="/admin/search" className="adm-icon-btn" aria-label="Search"><Search size={20} /></Link>
      </header>
      <nav className="con-side" aria-label="Console" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
          <Link href="/admin" className="con-logo">
            <img src="/brand/show-emblem-96.webp" width={34} height={34} alt="" />
            <div><b>The Believing Room</b><span>Team console</span></div>
          </Link>
          <button type="button" className="adm-icon-btn con-close" aria-label="Close menu" onClick={() => setOpen(false)} style={{ display: open ? "inline-grid" : "none" }}><X size={18} /></button>
        </div>
        <form action="/admin/search" role="search" className="con-side-search">
          <Search size={15} aria-hidden />
          <input type="search" name="q" placeholder="Search  ( / )" aria-label="Search everything" enterKeyHint="search" />
        </form>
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
      <main className="con-main" id="main" data-module={moduleOf(path)}>{children}</main>
      <ConsoleFx />
      <nav className="con-tabbar" aria-label="Main">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} aria-current={active(t.href) ? "page" : undefined} prefetch={false}>{t.icon}<span>{t.label}</span></Link>
        ))}
        <button type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-label="All sections"><Menu size={21} /><span>More</span></button>
      </nav>
    </div>
  );
}
