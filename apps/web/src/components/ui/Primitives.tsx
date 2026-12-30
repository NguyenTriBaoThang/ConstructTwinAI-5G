"use client";

import React from "react";
import { cn, statusBadgeClass } from "@/lib/utils";

export function Badge({ children, status, className }: { children: React.ReactNode; status?: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide", status ? statusBadgeClass(status) : "border-slate-700 bg-slate-800/60 text-slate-300", className)}>
      {children}
    </span>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-xl border border-navy-700/80 bg-navy-850/80 p-5 backdrop-blur-md", className)}>{children}</div>;
}

export function StatCard({ label, value, sub, accent = "cyan" }: { label: string; value: string | number; sub?: string; accent?: "cyan" | "amber" | "emerald" | "red" }) {
  const cls = {
    cyan: "text-cyan-400 border-cyan-500/20",
    amber: "text-amber-400 border-amber-500/20",
    emerald: "text-emerald-400 border-emerald-500/20",
    red: "text-red-400 border-red-500/20",
  }[accent];
  return (
    <div className={cn("rounded-xl border bg-navy-850/85 p-4", cls)}>
      <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-1.5 font-display text-2xl font-bold text-white">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-400">{sub}</div>}
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "outline" | "danger"; size?: "sm" | "md" | "lg" }) {
  const v = {
    primary: "bg-cyan-500 text-navy-950 hover:bg-cyan-400 font-semibold shadow-lg shadow-cyan-500/20",
    secondary: "bg-amber-500 text-navy-950 hover:bg-amber-400 font-semibold",
    outline: "border border-navy-700 bg-navy-850/70 text-slate-200 hover:border-cyan-500/60 hover:text-cyan-300",
    danger: "bg-red-600/80 text-white hover:bg-red-500 font-medium",
  }[variant];
  const s = {
    sm: "px-3 py-1.5 text-xs rounded-md",
    md: "px-4 py-2 text-sm rounded-lg",
    lg: "px-6 py-3 text-sm rounded-xl",
  }[size];
  return (
    <button className={cn("inline-flex items-center justify-center gap-2 transition-all disabled:cursor-not-allowed disabled:opacity-50", v, s, className)} {...props}>
      {children}
    </button>
  );
}

export function PageHeader({ title, subtitle, badge, action }: { title: string; subtitle?: string; badge?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-navy-700/70 pb-4">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <div className="rounded-xl border border-dashed border-navy-700 bg-navy-900/50 p-10 text-center text-sm text-slate-400">{message}</div>;
}
