"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Radio, Zap } from "lucide-react";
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

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="5G Network Intelligence & AI-M6 Optimizer"
        subtitle="Primary REV WIC 2026 research workbench comparing Risk-Aware Semantic Transmission against 4 baselines."
        badge={<Badge status="SIMULATED">ANALYTICAL SIMULATION</Badge>}
      />

      <div className="grid gap-5 lg:grid-cols-3 mb-6">
        <Card className="space-y-4">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-white"><Radio className="h-4 w-4 text-cyan-400" /> Link Parameters</div>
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
            <label className="block">
              <div className="flex justify-between"><span>Event Severity</span></div>
              <select value={severity} onChange={(e) => setSeverity(e.target.value as any)} className="mt-1 w-full rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-xs">
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </label>
          </div>
          <Button className="w-full" onClick={() => compareMut.mutate()} disabled={compareMut.isPending}>
            <Zap className="h-4 w-4" /> Compare 5 Strategies
          </Button>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-3 font-display text-sm font-semibold text-white">Bandwidth Saving (%) & Critical Delivery (%) Comparison</h2>
          {results.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">Adjust network sliders and click <strong>Compare 5 Strategies</strong> to evaluate AI-M6 live.</div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={results.map((r: any) => ({ ...r, delivery_pct: Math.round(r.critical_event_delivery_prob * 100), det_pct: Math.round(r.estimated_detection_retention * 100) }))}>
                  <XAxis dataKey="strategy" stroke="#94a3b8" fontSize={9} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                  <Legend />
                  <Bar dataKey="estimated_bandwidth_saving_pct" name="BW Saving %" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="delivery_pct" name="Critical Delivery %" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="det_pct" name="Det. Retention %" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {results.length > 0 && (
        <Card className="mb-6 overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-navy-700 bg-navy-900/70 text-[11px] uppercase text-slate-400">
              <tr><th className="px-4 py-3">Strategy</th><th className="px-4 py-3">Bitrate</th><th className="px-4 py-3">Res / FPS</th><th className="px-4 py-3">ROI</th><th className="px-4 py-3">Inf. Loc</th><th className="px-4 py-3">E2E Latency</th><th className="px-4 py-3">Crit. Deliv.</th><th className="px-4 py-3">Obj. Score</th></tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60">
              {results.map((r: any) => (
                <tr key={r.strategy} className={r.strategy === "RISK_AWARE_SEMANTIC" ? "bg-cyan-500/10" : ""}>
                  <td className="px-4 py-2.5 font-mono text-cyan-300">{r.strategy}</td>
                  <td className="px-4 py-2.5 font-mono">{r.video_bitrate_kbps} kbps</td>
                  <td className="px-4 py-2.5">{r.resolution} / {r.video_fps}fps</td>
                  <td className="px-4 py-2.5">{r.roi_cropping ? "YES" : "NO"}</td>
                  <td className="px-4 py-2.5">{r.inference_location}</td>
                  <td className="px-4 py-2.5 font-mono">{r.estimated_e2e_latency_ms} ms</td>
                  <td className="px-4 py-2.5 font-mono text-emerald-300">{(r.critical_event_delivery_prob * 100).toFixed(1)}%</td>
                  <td className="px-4 py-2.5 font-mono text-amber-300 font-semibold">{r.objective_score}</td>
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
              <div>Sync Delay: <strong className="font-mono">{m.twin_sync_delay_ms} ms</strong></div>
            </div>
          ))}
        </div>
      </Card>
    </AppShell>
  );
}
