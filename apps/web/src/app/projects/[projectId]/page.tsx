"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Box, HardHat, Radio, Cpu, CheckSquare, FileText } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ProjectOverviewPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: proj, isLoading, error } = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => apiFetch<any>(`/projects/${projectId}`),
  });

  return (
    <AppShell projectId={projectId}>
      {isLoading ? (
        <EmptyState message="Loading project workspace..." />
      ) : error ? (
        <EmptyState message={(error as Error).message} />
      ) : (
        <>
          <PageHeader
            title={proj.name}
            subtitle={`${proj.code} • ${proj.location} • Your roles: ${proj.user_roles.join(", ")}`}
            badge={<Badge status={proj.status}>{proj.status}</Badge>}
            action={
              <Link href={`/projects/${projectId}/digital-twin`} className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-navy-950 hover:bg-cyan-400">
                <Box className="h-4 w-4" /> Launch 3D Digital Twin
              </Link>
            }
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
            <StatCard label="Weighted Progress" value={`${proj.kpis.weighted_progress_pct}%`} sub="Verified component formula" accent="cyan" />
            <StatCard label="Twin Assets" value={proj.kpis.assets_total} sub="Synced to GLB nodes" accent="emerald" />
            <StatCard label="IoT Devices Online" value={`${proj.kpis.devices_online} / ${proj.kpis.devices_total}`} sub="ESP32 via Wi-Fi/5G GW" accent="cyan" />
            <StatCard label="Pending Safety Reviews" value={proj.kpis.incidents_pending} sub={`${proj.kpis.open_alerts} open alerts`} accent={proj.kpis.incidents_pending > 0 ? "amber" : "emerald"} />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              { href: "digital-twin", icon: Box, title: "3D Digital Twin", desc: "Interactive PBR site, floor isolation, exploded view & live state sync." },
              { href: "safety", icon: HardHat, title: "AI Safety Monitoring", desc: "Human-verified helmet/vest alerts and restricted-zone incidents." },
              { href: "network", icon: Radio, title: "5G Network Optimizer", desc: "Live AI-M6 semantic transmission calculator & baseline comparison." },
              { href: "iot", icon: Cpu, title: "IoT Devices & Telemetry", desc: "Device health, offline detection & real/simulated telemetry streams." },
              { href: "progress", icon: CheckSquare, title: "Progress & WBS", desc: "Planned vs actual progress with engineer verification workflow." },
              { href: "reports", icon: FileText, title: "Reports (PDF / CSV)", desc: "Export verifiable reports generated straight from persisted data." },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <Link key={m.href} href={`/projects/${projectId}/${m.href}`} className="rounded-xl border border-navy-700 bg-navy-850 p-5 hover:border-cyan-500/60 transition">
                  <Icon className="h-5 w-5 text-cyan-400 mb-2" />
                  <h3 className="font-display font-semibold text-white">{m.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">{m.desc}</p>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </AppShell>
  );
}
