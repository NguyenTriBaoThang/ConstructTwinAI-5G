"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Box, AlertTriangle, CheckSquare } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function DashboardPage() {
  const { data: projects = [], isLoading } = useQuery({ queryKey: ["projects"], queryFn: () => apiFetch<any[]>("/projects") });
  const { data: alerts = [] } = useQuery({ queryKey: ["alerts-global"], queryFn: () => apiFetch<any[]>("/alerts") });
  const { data: models = [] } = useQuery({ queryKey: ["ai-models"], queryFn: () => apiFetch<any[]>("/ai/models") });

  const openAlerts = alerts.filter((a) => a.status === "OPEN").length;
  const totalAssets = projects.reduce((acc, p) => acc + (p.asset_count || 0), 0);

  return (
    <AppShell>
      <PageHeader
        title="Command Center Dashboard"
        subtitle="Multi-tenant overview across authorized construction projects, live digital twins, alerts, and AI modules."
        badge={<Badge status="SIMULATED">SIMULATED TELEMETRY</Badge>}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label="Authorized Projects" value={projects.length} sub="Strict tenant RBAC scope" accent="cyan" />
        <StatCard label="Tracked Twin Assets" value={totalAssets} sub="Linked to GLB/BIM nodes" accent="emerald" />
        <StatCard label="Open Alerts" value={openAlerts} sub="Pending acknowledgement" accent={openAlerts > 0 ? "amber" : "emerald"} />
        <StatCard label="AI / Research Modules" value={models.length} sub="Honest status registry" accent="cyan" />
      </div>

      {isLoading ? (
        <EmptyState message="Loading authorized projects..." />
      ) : projects.length === 0 ? (
        <EmptyState message="No projects assigned to your account yet. Ask an Organization Administrator to assign a role." />
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="font-display text-base font-semibold text-white">Active Projects</h2>
            {projects.map((p) => (
              <Card key={p.id} className="flex flex-wrap items-center justify-between gap-4 hover:border-cyan-500/50 transition">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-cyan-400">{p.code}</span>
                    <Badge status={p.status}>{p.status}</Badge>
                  </div>
                  <h3 className="mt-1 font-display text-lg font-semibold text-white">{p.name}</h3>
                  <p className="text-xs text-slate-400">{p.location} • {p.asset_count} assets • Roles: {p.user_roles.join(", ")}</p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/projects/${p.id}/digital-twin`} className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-navy-950 hover:bg-cyan-400">
                    <Box className="h-3.5 w-3.5" /> 3D Twin
                  </Link>
                  <Link href={`/projects/${p.id}`} className="inline-flex items-center gap-1 rounded-lg border border-navy-700 px-3 py-2 text-xs text-slate-200 hover:border-cyan-500/60">
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </Card>
            ))}
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-base font-semibold text-white flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-400" /> Recent Alerts</h2>
            <Card className="space-y-3">
              {alerts.slice(0, 6).map((a) => (
                <div key={a.id} className="border-b border-navy-700/60 pb-2.5 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <Badge status={a.severity}>{a.severity}</Badge>
                    <span className="font-mono text-[10px] text-slate-500">{a.project_code}</span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-slate-200">{a.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{a.status}</div>
                </div>
              ))}
              {alerts.length === 0 && <div className="text-xs text-slate-400">No active alerts.</div>}
              <Link href="/alerts" className="block pt-1 text-xs text-cyan-400 hover:underline">View all alerts →</Link>
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
