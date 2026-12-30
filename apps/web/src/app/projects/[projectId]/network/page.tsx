"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { AreaChart, Area, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Activity, Radio, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ProjectNetworkPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [bw, setBw] = useState(1.2);
  const [rtt, setRtt] = useState(115);
  const [loss, setLoss] = useState(3.5);
  const [jitter, setJitter] = useState(26);
  const [severity, setSeverity] = useState<"LOW" | "MEDIUM" | "HIGH" | "CRITICAL">("CRITICAL");

  const { data: measurements = [] } = useQuery({ queryKey: ["network", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/network`) });
  const { data: imt } = useQuery({ queryKey: ["imt2020", projectId], queryFn: () => apiFetch<any>(`/projects/${projectId}/network/imt2020-matrix`) });
  const { data: trace, refetch: runTrace, isFetching: tracing } = useQuery({
    queryKey: ["trace", projectId],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/network/simulate-trace?n_slots=120&seed=42`),
  });
  const { data: ablData } = useQuery({
    queryKey: ["ablation", projectId],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/network/ablation`),
  });

  const compareMut = useMutation({
    mutationFn: () =>
      apiFetch<any>(`/projects/${projectId}/network/compare`, {
        method: "POST",
        body: JSON.stringify({
          bandwidth_mbps: bw, rtt_ms: rtt, packet_loss_pct: loss, jitter_ms: jitter,
          event_severity: severity, edge_load_pct: 40, asset_importance: 0.9, twin_state_age_s: 2.0,
        }),
      }),
  });

  const applyPreset = (p: string) => {
    if (p === "5G") { setBw(35); setRtt(18); setLoss(0.2); setJitter(3); }
    else if (p === "WIFI") { setBw(18); setRtt(26); setLoss(0.5); setJitter(6); }
    else if (p === "4G") { setBw(4.5); setRtt(58); setLoss(1.6); setJitter(14); }
    else { setBw(1.1); setRtt(125); setLoss(4.2); setJitter(32); }
  };

  const results = compareMut.data?.results || [];

  // Merge trace AoI curves for synchronized Recharts visualization
  const mergedTrace = (trace?.curves?.LYAPUNOV_SEMANTIC || []).map((pt: any, i: number) => ({
    slot: pt.slot,
    bw_mbps: pt.bw_mbps,
    aoi_lyap: pt.aoi_ms,
    aoi_fixed: trace?.curves?.FIXED_BITRATE?.[i]?.aoi_ms ?? 0,
    aoi_risk: trace?.curves?.RISK_AWARE_SEMANTIC?.[i]?.aoi_ms ?? 0,
    deliv_lyap: pt.delivery_pct,
    deliv_fixed: trace?.curves?.FIXED_BITRATE?.[i]?.delivery_pct ?? 0,
  }));

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="5G IMT-2020 Network Lab & AI-M6 v2 Lyapunov Optimizer"
        subtitle="Aligned with revwic.vn/#cong-nghe-5g — Drift-Plus-Penalty + Age of Information (AoI) across eMBB, URLLC-class & mMTC."
        badge={<Badge status="SIMULATED">SIMULATED BENCHMARK</Badge>}
        action={<Button size="sm" variant="outline" onClick={() => runTrace()} disabled={tracing}><Activity className="h-3.5 w-3.5" /> Re-run 120-Slot Trace</Button>}
      />

      {/* Point-in-time 6-Strategy Calculator */}
      <div className="grid gap-5 lg:grid-cols-3 mb-6">
        <Card className="space-y-4">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-white"><Radio className="h-4 w-4 text-cyan-400" /> Instant Link Parameters</div>
          <div className="flex flex-wrap gap-1.5">
            {[["5G", "5G Lab"], ["WIFI", "Wi-Fi 6"], ["4G", "4G LTE"], ["DEG", "Degraded"]].map(([k, lb]) => (
              <Button key={k} size="sm" variant="outline" onClick={() => applyPreset(k)}>{lb}</Button>
            ))}
          </div>
          <div className="space-y-3 text-xs">
            <label className="block">
              <div className="flex justify-between"><span>Uplink Bandwidth</span><span className="font-mono text-cyan-400">{bw} Mbps</span></div>
              <input type="range" min={0.3} max={50} step={0.1} value={bw} onChange={(e) => setBw(parseFloat(e.target.value))} className="w-full accent-cyan-400" />
            </label>
            <label className="block">
              <div className="flex justify-between"><span>RTT Latency</span><span className="font-mono text-amber-400">{rtt} ms</span></div>
              <input type="range" min={8} max={300} step={1} value={rtt} onChange={(e) => setRtt(parseFloat(e.target.value))} className="w-full accent-amber-400" />
            </label>
            <label className="block">
              <div className="flex justify-between"><span>Packet Loss</span><span className="font-mono text-red-400">{loss}%</span></div>
              <input type="range" min={0} max={15} step={0.1} value={loss} onChange={(e) => setLoss(parseFloat(e.target.value))} className="w-full accent-red-400" />
            </label>
            <select value={severity} onChange={(e) => setSeverity(e.target.value as any)} className="w-full rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-xs">
              <option value="LOW">LOW</option><option value="MEDIUM">MEDIUM</option><option value="HIGH">HIGH</option><option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
          <Button className="w-full" onClick={() => compareMut.mutate()} disabled={compareMut.isPending}>
            <Zap className="h-4 w-4" /> Compare 6 Strategies
          </Button>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-3 font-display text-sm font-semibold text-white">BW Saving %, Critical Delivery % & Detection Retention %</h2>
          {results.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">Adjust link sliders and click <strong>Compare 6 Strategies</strong> to inspect live Lyapunov vs baselines.</div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={results.map((r: any) => ({ ...r, delivery_pct: Math.round(r.critical_event_delivery_prob * 100), det_pct: Math.round(r.estimated_detection_retention * 100) }))}>
                  <XAxis dataKey="strategy" stroke="#94a3b8" fontSize={8} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                  <Legend />
                  <Bar dataKey="estimated_bandwidth_saving_pct" name="BW Save %" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="delivery_pct" name="Crit. Deliv. %" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="det_pct" name="Det. Ret. %" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* 120-Slot Stochastic Gilbert-Elliott Handover Trace */}
      {mergedTrace.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2 mb-6">
          <Card>
            <h2 className="mb-2 font-display text-sm font-semibold text-white">120-Slot Handover Trace — Age of Information (AoI ms)</h2>
            <p className="mb-3 text-[11px] text-slate-400">Lower is fresher. Notice crane-handover dips at slots 35–65 & 82–98 (SIMULATED).</p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mergedTrace}>
                  <XAxis dataKey="slot" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                  <Legend />
                  <Line type="monotone" dataKey="aoi_fixed" name="FIXED AoI (ms)" stroke="#EF4444" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="aoi_risk" name="RISK-AWARE v1 (ms)" stroke="#F59E0B" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="aoi_lyap" name="LYAPUNOV v2 (ms)" stroke="#10B981" strokeWidth={2.2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <h2 className="mb-2 font-display text-sm font-semibold text-white">Critical Event Delivery (%) vs Stochastic Uplink</h2>
            <p className="mb-3 text-[11px] text-slate-400">URLLC-class redundant signaling keeps delivery near 100% during burst loss.</p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={mergedTrace}>
                  <XAxis dataKey="slot" stroke="#94a3b8" fontSize={10} />
                  <YAxis domain={[0, 105]} stroke="#94a3b8" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                  <Legend />
                  <Area type="monotone" dataKey="deliv_fixed" name="FIXED Deliv. %" stroke="#EF4444" fill="#EF4444" fillOpacity={0.14} />
                  <Area type="monotone" dataKey="deliv_lyap" name="LYAPUNOV v2 Deliv. %" stroke="#06B6D4" fill="#06B6D4" fillOpacity={0.22} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* 5-Way Multi-Seed Ablation Study */}
      {ablData?.ablation && (
        <Card className="mb-6 overflow-x-auto">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-white">5-Way Ablation Study (5 Seeds Mean ± Std)</h2>
            <Badge status="SIMULATED">SIMULATED</Badge>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-navy-700 text-[11px] uppercase text-slate-400">
              <tr><th className="py-2 pr-3">Variant</th><th className="py-2 pr-3">Objective (mean ± std)</th><th className="py-2 pr-3">BW Save %</th><th className="py-2 pr-3">Crit. Deliv. %</th><th className="py-2 pr-3">Mean Latency</th><th className="py-2">Mean AoI</th></tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60">
              {ablData.ablation.map((a: any) => (
                <tr key={a.variant} className={a.variant.startsWith("Full") ? "bg-cyan-500/10" : ""}>
                  <td className="py-2 pr-3 font-medium text-white">{a.variant}</td>
                  <td className="py-2 pr-3 font-mono text-amber-300">{a.obj_mean.toFixed(4)} ± {a.obj_std.toFixed(4)}</td>
                  <td className="py-2 pr-3 font-mono text-cyan-300">{a.bw_save_mean_pct}%</td>
                  <td className="py-2 pr-3 font-mono text-emerald-300">{a.delivery_mean_pct}%</td>
                  <td className="py-2 pr-3 font-mono">{a.latency_mean_ms} ms</td>
                  <td className="py-2 font-mono">{a.aoi_mean_ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* IMT-2020 5G vs 4G / Wi-Fi 6 / NB-IoT Matrix */}
      {imt && (
        <Card className="mb-6 overflow-x-auto">
          <h2 className="mb-1 font-display text-sm font-semibold text-white">IMT-2020 Technology Justification (revwic.vn/#cong-nghe-5g)</h2>
          <p className="mb-3 text-[11px] text-slate-400">{imt.honesty_note}</p>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-navy-700 text-[11px] uppercase text-slate-400">
              <tr><th className="py-2 pr-3">Technology</th><th className="py-2 pr-3">Uplink Ref</th><th className="py-2 pr-3">Latency Ref</th><th className="py-2 pr-3">Mobility</th><th className="py-2 pr-3">Density</th><th className="py-2">Fallback Role</th></tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60">
              {imt.technologies.map((tech: any) => (
                <tr key={tech.tech}>
                  <td className="py-2 pr-3 font-medium text-cyan-300">{tech.tech}</td>
                  <td className="py-2 pr-3">{tech.uplink_ref}</td>
                  <td className="py-2 pr-3">{tech.latency_ref}</td>
                  <td className="py-2 pr-3">{tech.mobility}</td>
                  <td className="py-2 pr-3">{tech.density}</td>
                  <td className="py-2">{tech.fallback_role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card>
        <h2 className="mb-3 font-display text-sm font-semibold text-white">Recorded Link Profiles (Labeled SIMULATED)</h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 text-xs">
          {measurements.map((m) => (
            <div key={m.id} className="rounded-lg border border-navy-700 bg-navy-900/70 p-3 space-y-1">
              <div className="flex justify-between"><span className="font-mono text-cyan-400">{m.profile}</span><Badge status={m.mode}>{m.mode}</Badge></div>
              <div>RTT: <strong className="font-mono">{m.rtt_ms} ms</strong> • Loss: <strong className="font-mono">{m.packet_loss_pct}%</strong></div>
              <div>UL/DL: <strong className="font-mono">{m.uplink_mbps}/{m.downlink_mbps} Mbps</strong></div>
            </div>
          ))}
        </div>
      </Card>
    </AppShell>
  );
}
