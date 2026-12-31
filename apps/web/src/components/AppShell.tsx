"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity, AlertTriangle, BarChart3, Bot, Box, Building2, Camera, CheckSquare,
  Cpu, Database, FileText, FlaskConical, FolderKanban, Globe, HardHat, LayoutDashboard,
  LogOut, Menu, Radio, Search, Settings, Shield, ShieldCheck, Users, Wrench, Layers, X,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { apiFetch, getStoredTokens } from "@/lib/api";

export function AppShell({ children, projectId }: { children: React.ReactNode; projectId?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, locale, setLocale, logoutLocal, hydrated } = useAppStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQ, setCmdQ] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleLogout = async () => {
    const { refresh } = getStoredTokens();
    try {
      if (refresh) await apiFetch("/auth/logout", { method: "POST", body: JSON.stringify({ refresh_token: refresh }) });
    } catch { /* ignore */ }
    logoutLocal();
    setMobileOpen(false);
    router.push("/login");
  };

  const mainNav = [
    { href: "/dashboard", label: t(locale, "dashboard"), icon: LayoutDashboard },
    { href: "/projects", label: t(locale, "projects"), icon: FolderKanban },
    { href: "/alerts", label: t(locale, "alerts"), icon: AlertTriangle },
    { href: "/tasks", label: t(locale, "tasks"), icon: CheckSquare },
    { href: "/ai-assistant", label: t(locale, "assistant"), icon: Bot },
  ];

  const projNav = projectId
    ? [
        { href: `/projects/${projectId}`, label: "Overview", icon: Building2 },
        { href: `/projects/${projectId}/digital-twin`, label: t(locale, "digitalTwin"), icon: Box },
        { href: `/projects/${projectId}/bim`, label: t(locale, "bim"), icon: Layers },
        { href: `/projects/${projectId}/progress`, label: t(locale, "progress"), icon: CheckSquare },
        { href: `/projects/${projectId}/safety`, label: t(locale, "safety"), icon: HardHat },
        { href: `/projects/${projectId}/cameras`, label: t(locale, "cameras"), icon: Camera },
        { href: `/projects/${projectId}/iot`, label: t(locale, "iot"), icon: Cpu },
        { href: `/projects/${projectId}/equipment`, label: t(locale, "equipment"), icon: Wrench },
        { href: `/projects/${projectId}/network`, label: t(locale, "network"), icon: Radio },
        { href: `/projects/${projectId}/analytics`, label: t(locale, "analytics"), icon: BarChart3 },
        { href: `/projects/${projectId}/reports`, label: t(locale, "reports"), icon: FileText },
        { href: `/projects/${projectId}/team`, label: t(locale, "team"), icon: Users },
      ]
    : [];

  const researchNav = [
    { href: "/research/models", label: t(locale, "models"), icon: Activity },
    { href: "/research/datasets", label: t(locale, "datasets"), icon: Database },
    { href: "/research/experiments", label: t(locale, "experiments"), icon: FlaskConical },
  ];

  const isAdmin = user?.is_super_admin || user?.roles?.includes("org_admin");
  const adminNav = isAdmin
    ? [
        { href: "/admin/users", label: t(locale, "users"), icon: Users },
        { href: "/admin/roles", label: t(locale, "roles"), icon: Shield },
        { href: "/admin/organizations", label: t(locale, "orgs"), icon: Building2 },
        { href: "/admin/audit-logs", label: t(locale, "auditLogs"), icon: ShieldCheck },
        { href: "/admin/system-health", label: t(locale, "systemHealth"), icon: Activity },
      ]
    : [];

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-950 text-xs text-cyan-300">
        Initializing ConstructTwinAI-5G workspace...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-navy-950 p-6 text-center">
        <div className="glass-panel max-w-md rounded-2xl p-8">
          <h2 className="font-display text-xl font-bold text-white">ConstructTwinAI-5G</h2>
          <p className="mt-2 text-sm text-slate-400">{t(locale, "loginRequired")}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/login" className="rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-navy-950 hover:bg-cyan-400">
              {t(locale, "signIn")}
            </Link>
            <Link href="/demo" className="rounded-lg border border-navy-700 px-5 py-2.5 text-sm text-slate-200 hover:border-cyan-500/60">
              3D Demo
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const renderSidebarContent = () => (
    <>
      <Link href="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5 border-b border-navy-700/80 px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-amber-500 text-navy-950 font-display font-bold">CT</div>
        <div>
          <div className="font-display text-sm font-bold leading-tight text-white">ConstructTwinAI</div>
          <div className="text-[10px] uppercase tracking-widest text-cyan-400">5G Digital Twin</div>
        </div>
      </Link>

      <div className="px-3 pt-3">
        <button
          onClick={() => { setCmdOpen(true); setMobileOpen(false); }}
          className="flex w-full items-center justify-between rounded-lg border border-navy-700 bg-navy-950/70 px-2.5 py-1.5 text-[11px] text-slate-400 hover:border-cyan-500/50 hover:text-slate-200 transition"
        >
          <span className="inline-flex items-center gap-1.5"><Search className="h-3.5 w-3.5 text-cyan-400" /> Quick Jump...</span>
          <kbd className="rounded bg-navy-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-300">Ctrl+K</kbd>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 text-xs space-y-5">
        <div>
          <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Workspace</div>
          {mainNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors", active ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30" : "text-slate-400 hover:bg-navy-800 hover:text-slate-100")}>
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        {projNav.length > 0 && (
          <div>
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400/80">Active Project</div>
            {projNav.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition-colors", active ? "bg-amber-500/15 text-amber-300 border border-amber-500/30" : "text-slate-400 hover:bg-navy-800 hover:text-slate-100")}>
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}

        <div>
          <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{t(locale, "research")}</div>
          {researchNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition-colors", active ? "bg-cyan-500/15 text-cyan-300" : "text-slate-400 hover:bg-navy-800 hover:text-slate-100")}>
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        {adminNav.length > 0 && (
          <div>
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{t(locale, "admin")}</div>
            {adminNav.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 transition-colors", active ? "bg-cyan-500/15 text-cyan-300" : "text-slate-400 hover:bg-navy-800 hover:text-slate-100")}>
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      <div className="border-t border-navy-700/80 p-3 space-y-2">
        <div className="flex items-center justify-between px-2">
          <button onClick={() => setLocale(locale === "vi" ? "en" : "vi")} className="inline-flex items-center gap-1.5 rounded-md border border-navy-700 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-500/50">
            <Globe className="h-3.5 w-3.5 text-cyan-400" />
            {locale === "vi" ? "VI / EN" : "EN / VI"}
          </button>
          <Link href="/settings" onClick={() => setMobileOpen(false)} className="rounded-md p-1.5 text-slate-400 hover:bg-navy-800 hover:text-white" title="Settings">
            <Settings className="h-4 w-4" />
          </Link>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-navy-850 px-2.5 py-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-white">{user.full_name}</div>
            <div className="truncate text-[10px] text-cyan-400">{user.roles[0] || "member"}</div>
          </div>
          <button onClick={handleLogout} className="rounded p-1.5 text-slate-400 hover:bg-red-500/20 hover:text-red-300" title={t(locale, "signOut")}>
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen flex-col lg:flex-row bg-navy-950 text-slate-100">
      {/* Mobile / Tablet Top Header */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-navy-700/80 bg-navy-900/95 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <button onClick={() => setMobileOpen(true)} className="rounded-lg border border-navy-700 p-1.5 text-slate-200 hover:border-cyan-500/60" aria-label="Open navigation">
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/dashboard" className="font-display text-sm font-bold text-white">ConstructTwinAI<span className="text-cyan-400">-5G</span></Link>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setLocale(locale === "vi" ? "en" : "vi")} className="rounded border border-navy-700 px-2 py-1 text-[11px] text-slate-300">{locale.toUpperCase()}</button>
          <button onClick={handleLogout} className="rounded p-1.5 text-slate-400 hover:text-red-300" title={t(locale, "signOut")}><LogOut className="h-4 w-4" /></button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r border-navy-700 bg-navy-900 shadow-2xl">
            <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-navy-800 hover:text-white" aria-label="Close navigation">
              <X className="h-5 w-5" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Desktop Sticky Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-navy-700/80 bg-navy-900/95 lg:flex">
        {renderSidebarContent()}
      </aside>

      <main className="flex-1 min-w-0 bg-industrial-grid">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>

      {/* MotionSites-style Ctrl+K Quick Command Palette */}
      {cmdOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-24 px-4 backdrop-blur-sm" onClick={() => setCmdOpen(false)}>
          <div className="w-full max-w-lg rounded-2xl border border-cyan-500/40 bg-navy-900 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2.5 border-b border-navy-700 px-4 py-3">
              <Search className="h-4 w-4 text-cyan-400" />
              <input
                autoFocus
                value={cmdQ}
                onChange={(e) => setCmdQ(e.target.value)}
                placeholder="Jump to 3D Twin, 5G Lab, PPE Studio, GIS Overview, RAG..."
                className="flex-1 bg-transparent text-sm text-white focus:outline-none"
              />
              <button onClick={() => setCmdOpen(false)} className="text-xs text-slate-400 hover:text-white">ESC</button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 space-y-1">
              {[...projNav, ...mainNav, ...researchNav, ...adminNav, { href: "/demo", label: "Public 3D Twin Demo", icon: Box }, { href: "/research", label: "REV WIC 2026 8/8 KPI Scorecard", icon: FlaskConical }]
                .filter((item) => !cmdQ.trim() || item.label.toLowerCase().includes(cmdQ.toLowerCase()) || item.href.toLowerCase().includes(cmdQ.toLowerCase()))
                .slice(0, 12)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      onClick={() => { setCmdOpen(false); setCmdQ(""); router.push(item.href); }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-300"
                    >
                      <span className="inline-flex items-center gap-2.5"><Icon className="h-3.5 w-3.5 text-cyan-400" /> {item.label}</span>
                      <span className="font-mono text-[10px] text-slate-500">{item.href}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
