import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const STATUS_COLORS: Record<string, string> = {
  NORMAL: "#10B981",
  COMPLETED: "#10B981",
  ONLINE: "#10B981",
  UNDER_CONSTRUCTION: "#06B6D4",
  PLANNED: "#64748B",
  WARNING: "#F59E0B",
  DELAYED: "#F97316",
  UNDER_MAINTENANCE: "#A855F7",
  CRITICAL: "#EF4444",
  OFFLINE: "#6B7280",
  UNVERIFIED: "#94A3B8",
  OPEN: "#F59E0B",
  PENDING_REVIEW: "#F59E0B",
  ACKNOWLEDGED: "#06B6D4",
  RESOLVED: "#10B981",
  IN_PROGRESS: "#3B82F6",
};

export function statusBadgeClass(status: string): string {
  switch (status?.toUpperCase()) {
    case "NORMAL":
    case "COMPLETED":
    case "ONLINE":
    case "RESOLVED":
    case "APPROVED":
    case "TESTED":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
    case "WARNING":
    case "DELAYED":
    case "PENDING_REVIEW":
    case "OPEN":
    case "EXPERIMENTAL":
    case "SIMULATED":
      return "bg-amber-500/15 text-amber-300 border-amber-500/30";
    case "CRITICAL":
    case "FAIL":
    case "HIGH":
      return "bg-red-500/15 text-red-300 border-red-500/30";
    case "UNDER_CONSTRUCTION":
    case "IN_PROGRESS":
    case "IMPLEMENTED":
    case "ACKNOWLEDGED":
      return "bg-cyan-500/15 text-cyan-300 border-cyan-500/30";
    default:
      return "bg-slate-500/15 text-slate-300 border-slate-500/30";
  }
}

export function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}
