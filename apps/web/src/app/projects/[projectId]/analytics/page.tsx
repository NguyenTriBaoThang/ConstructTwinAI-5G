"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, PageHeader, StatCard } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ProjectAnalyticsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: prog } = useQuery({ queryKey: ["progress", projectId], queryFn: () => apiFetch<any>(`/projects/${projectId}/progress`) });
  const { data: safety = [] } = useQuery({ queryKey: ["safety", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/safety`) });
  const { data: net = [] } = useQuery({ queryKey: ["network", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/network`) });

  return (
    <AppShell projectId={projectId}>
      <PageHeader title="Project Analytics" subtitle="Consolidated metrics across WBS progress, safety review queue, and simulated network profiles." badge={<Badge status="SIMULATED">SIMULATED DATA</Badge>} />
      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <StatCard label="Actual Progress" value={`${prog?.summary?.actual_weighted_pct ?? 0}%`} accent="emerald" />
        <StatCard label="Total Safety Incidents" value={safety.length} accent="amber" />
        <StatCard label="Network Profiles Sampled" value={net.length} accent="cyan" />
      </div>
      <Card>
        <h2 className="mb-3 font-display text-sm font-semibold text-white">Simulated RTT Latency by Wireless Profile (ms)</h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={net}>
              <XAxis dataKey="profile" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 12 }} />
              <Bar dataKey="rtt_ms" name="RTT (ms)" fill="#F59E0B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </AppShell>
  );
}
