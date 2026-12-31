"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, Cell, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Cpu, Radio } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, PageHeader, StatCard } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ProjectAnalyticsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [nCams, setNCams] = useState(4);

  const { data: prog } = useQuery({ queryKey: ["progress", projectId], queryFn: () => apiFetch<any>(`/projects/${projectId}/progress`) });
  const { data: safety = [] } = useQuery({ queryKey: ["safety", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/safety`) });
  const { data: net = [] } = useQuery({ queryKey: ["network", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/network`) });
  const { data: mec } = useQuery({
    queryKey: ["mec-pareto", projectId, nCams],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/network/mec-pareto?n_cameras=${nCams}&fps=5&rtt_ms=18`),
  });
  const { data: energy } = useQuery({
    queryKey: ["energy-summary", projectId],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/network/energy-budget?sensor_interval_s=5&delta_suppression_pct=72`),
  });

  // Keep legacy client summaries out of browser measurement aggregates.
  const aggregatedNet = useMemo(() => {
    const groups = new Map<string, { profile: string; mode: string; rttSum: number; ulSum: number; n: number }>();
    for (const row of net) {
      if (row.source === "CLIENT_SUMMARY") continue;
      const k = `${row.profile}::${row.mode}`;
      const cur = groups.get(k) || { profile: row.profile, mode: row.mode, rttSum: 0, ulSum: 0, n: 0 };
      cur.rttSum += Number(row.rtt_ms || 0);
      cur.ulSum += Number(row.uplink_mbps || 0);
      cur.n += 1;
      groups.set(k, cur);
    }
    return Array.from(groups.values()).map((g) => ({
      label: `${g.profile} (${g.mode === "MEASURED" ? "HTTP" : "SIM"})`,
      mode: g.mode,
      mean_rtt_ms: Number((g.rttSum / g.n).toFixed(1)),
      mean_ul_mbps: Number((g.ulSum / g.n).toFixed(1)),
      samples: g.n,
    }));
  }, [net]);

  const measuredCount = net.filter((n) => n.source === "BROWSER_HTTP_V1").length;

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="Executive Site & 5G MEC Analytics"
        subtitle="Unified WBS progress, safety review queue, aggregated MEASURED vs SIMULATED link telemetry, and 5G MEC split-inference Pareto frontier."
        badge={<Badge status={measuredCount > 0 ? "COMPLETED" : "SIMULATED"}>{measuredCount} HTTP · {net.filter(n => n.mode === "SIMULATED").length} SIMULATED</Badge>}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label="Verified WBS Progress" value={`${prog?.summary?.actual_weighted_pct ?? 0}%`} sub={`Planned: ${prog?.summary?.planned_weighted_pct ?? 0}%`} accent="emerald" />
        <StatCard label="Safety Incidents" value={safety.length} sub={`${safety.filter((s) => s.status === "PENDING_REVIEW").length} pending review`} accent="amber" />
        <StatCard label="Aggregated Link Profiles" value={aggregatedNet.length} sub={`${measuredCount} HTTP runs · self-reported access type`} accent="cyan" />
        <StatCard label="Rel-17 IoT Power Saving" value={energy ? `-${energy.power_saving_vs_fixed_pct}%` : "—"} sub="AI-M6 mMTC delta + PSM (SIM)" accent="emerald" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2 mb-6">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-sm font-semibold text-white">Aggregated Mean RTT by Profile (Emerald = MEASURED, Amber = SIMULATED)</h2>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={aggregatedNet}>
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={9} />
                <YAxis stroke="#94a3b8" fontSize={10} unit="ms" />
                <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                <Bar dataKey="mean_rtt_ms" name="Mean RTT (ms)" radius={[4, 4, 0, 0]}>
                  {aggregatedNet.map((entry, idx) => (
                    <Cell key={idx} fill={entry.mode === "MEASURED" ? "#10B981" : "#F59E0B"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {mec && (
          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-cyan-400" />
                <h2 className="font-display text-sm font-semibold text-white">5G MEC vs Edge vs Cloud M/G/1 Pareto ({nCams} Cameras @ 5fps)</h2>
              </div>
              <label className="flex items-center gap-1.5 text-xs text-slate-300">
                <span>Cams:</span>
                <input type="range" min={1} max={12} step={1} value={nCams} onChange={(e) => setNCams(parseInt(e.target.value, 10))} className="w-20 accent-cyan-400" />
                <span className="font-mono text-cyan-300">{nCams}</span>
              </label>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mec.frontier}>
                  <XAxis dataKey="bw_mbps" stroke="#94a3b8" fontSize={10} unit="M" />
                  <YAxis stroke="#94a3b8" fontSize={10} unit="ms" />
                  <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                  <Legend />
                  <Line type="monotone" dataKey="cloud_e2e_ms" name="Full-Frame Cloud" stroke="#EF4444" strokeWidth={1.8} dot={false} />
                  <Line type="monotone" dataKey="edge_e2e_ms" name="On-Device Heavy Edge" stroke="#F59E0B" strokeWidth={1.8} dot={false} />
                  <Line type="monotone" dataKey="roi_mec_e2e_ms" name="ROI-Split 5G MEC" stroke="#10B981" strokeWidth={2.4} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}
      </div>

      {mec?.profiles && (
        <Card className="overflow-x-auto">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-white">MEC Offloading Decision Matrix ({nCams} Site Cameras • ROI Uplink Saving -{mec.inputs.roi_bandwidth_saving_pct}%)</h2>
            <Badge status="SIMULATED">{mec.data_mode}</Badge>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-navy-700 text-[11px] uppercase text-slate-400">
              <tr><th className="py-2 pr-3">Wireless Profile</th><th className="py-2 pr-3">Uplink / RTT</th><th className="py-2 pr-3">Heavy Edge</th><th className="py-2 pr-3">Full-Frame Cloud</th><th className="py-2 pr-3">ROI-Split 5G MEC</th><th className="py-2">Optimal Split</th></tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60">
              {mec.profiles.map((p: any) => (
                <tr key={p.profile}>
                  <td className="py-2 pr-3 font-mono text-cyan-300">{p.profile}</td>
                  <td className="py-2 pr-3 font-mono">{p.uplink_mbps} Mbps / {p.rtt_ms} ms</td>
                  <td className="py-2 pr-3 font-mono text-amber-300">{p.edge_ms} ms</td>
                  <td className="py-2 pr-3 font-mono text-red-300">{p.cloud_saturated ? "SATURATED (>1.2s)" : `${p.cloud_ms} ms`}</td>
                  <td className="py-2 pr-3 font-mono text-emerald-300 font-semibold">{p.roi_mec_ms} ms ({p.roi_mec_util_pct}% util)</td>
                  <td className="py-2"><Badge status="COMPLETED">{p.recommended}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </AppShell>
  );
}
