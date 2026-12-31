"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowLeft, Cpu, Play } from "lucide-react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Badge, Button, Card, EmptyState } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ResearchExperimentsPage() {
  const [nCams, setNCams] = useState(4);
  const { data: exps = [], isLoading } = useQuery({ queryKey: ["experiments"], queryFn: () => apiFetch<any[]>("/ai/experiments") });
  const { data: mec } = useQuery({ queryKey: ["public-mec", nCams], queryFn: () => apiFetch<any>(`/ai/mec-pareto?n_cameras=${nCams}&fps=5&rtt_ms=18`) });
  const v2Mut = useMutation({ mutationFn: () => apiFetch<any>("/ai/experiments/run-aim6-v2?seed=42&n_slots=120", { method: "POST" }) });
  const sigMut = useMutation({ mutationFn: () => apiFetch<any>("/ai/experiments/significance?n_seeds=20&scenario=CRANE_HANDOVER_5G_4G") });

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 bg-industrial-grid px-5 py-10">
      <div className="mx-auto max-w-6xl">
        <Link href="/research" className="mb-4 inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:underline"><ArrowLeft className="h-3.5 w-3.5" /> Back to Research</Link>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">Reproducible Experiments — AI-M6 v2 Lyapunov Lab</h1>
            <p className="text-sm text-slate-400">Multi-seed Gilbert-Elliott burst-loss simulations explicitly separated from future commercial 5G field measurements.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => v2Mut.mutate()} disabled={v2Mut.isPending}>
              <Play className="h-4 w-4" /> {v2Mut.isPending ? "Running 5-Seed Ablation..." : "Run Lyapunov v2 + Ablation (SIM)"}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => sigMut.mutate()} disabled={sigMut.isPending}>
              {sigMut.isPending ? "Running 20 Seeds..." : "20-Seed Wilcoxon p-Test (SIM)"}
            </Button>
          </div>
        </div>

        {mec && (
          <Card className="mb-6 border-cyan-500/30">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-cyan-400" />
                  <h2 className="font-display text-base font-semibold text-white">5G MEC vs On-Device Edge vs ROI-Split M/G/1 Pareto Frontier</h2>
                  <Badge status="SIMULATED">{mec.data_mode}</Badge>
                </div>
                <p className="text-[11px] text-slate-400">{mec.standard} • ROI cropping cuts uplink payload by {mec.inputs.roi_bandwidth_saving_pct}% across {nCams} site cameras</p>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <span>Site Cameras:</span>
                <input type="range" min={1} max={12} step={1} value={nCams} onChange={(e) => setNCams(parseInt(e.target.value, 10))} className="w-24 accent-cyan-400" />
                <span className="font-mono text-cyan-300">{nCams}</span>
              </label>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mec.frontier}>
                  <XAxis dataKey="bw_mbps" stroke="#94a3b8" fontSize={10} unit=" Mbps" />
                  <YAxis stroke="#94a3b8" fontSize={10} unit=" ms" />
                  <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                  <Legend />
                  <Line type="monotone" dataKey="cloud_e2e_ms" name="Full-Frame Cloud" stroke="#EF4444" strokeWidth={1.8} dot={false} />
                  <Line type="monotone" dataKey="edge_e2e_ms" name="On-Device Heavy Edge (185ms)" stroke="#F59E0B" strokeWidth={1.8} dot={false} />
                  <Line type="monotone" dataKey="roi_mec_e2e_ms" name="ROI-Split 5G MEC (Proposed)" stroke="#10B981" strokeWidth={2.4} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        {sigMut.data && (
          <Card className="mb-6 overflow-x-auto border-emerald-500/35">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">20-Seed Paired Wilcoxon Signed-Rank Significance ({sigMut.data.scenario})</h2>
              <Badge status="SIMULATED">SIMULATED • scipy.stats</Badge>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-navy-700 text-[11px] uppercase text-slate-400">
                <tr><th className="py-2 pr-3">Strategy</th><th className="py-2 pr-3">Objective (95% CI)</th><th className="py-2 pr-3">BW Save</th><th className="py-2 pr-3">Mean AoI</th><th className="py-2 pr-3">Wilcoxon p</th><th className="py-2 pr-3">Cohen&apos;s d</th><th className="py-2">Sig.</th></tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {sigMut.data.results.map((r: any) => (
                  <tr key={r.strategy} className={r.strategy === "LYAPUNOV_SEMANTIC" ? "bg-emerald-500/10" : ""}>
                    <td className="py-2 pr-3 font-mono text-cyan-300">{r.strategy}</td>
                    <td className="py-2 pr-3 font-mono text-white">{r.obj_mean.toFixed(4)} ± {r.obj_ci95_half.toFixed(4)}</td>
                    <td className="py-2 pr-3 font-mono">{r.bw_save_mean_pct}%</td>
                    <td className="py-2 pr-3 font-mono">{r.aoi_mean_ms} ms</td>
                    <td className="py-2 pr-3 font-mono">{r.wilcoxon_p_vs_lyapunov ?? "—"}</td>
                    <td className="py-2 pr-3 font-mono">{r.cohens_d_vs_lyapunov}</td>
                    <td className="py-2 font-mono text-amber-300">{r.significance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}

        {v2Mut.data && (
          <div className="mb-8 space-y-5">
            <Badge status="SIMULATED">LIVE SIMULATED — 120-SLOT CRANE HANDOVER & 5-SEED ABLATION</Badge>

            <Card>
              <h2 className="mb-3 font-display text-base font-semibold text-white">6-Strategy Comparison (120-Slot Trace Mean)</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={v2Mut.data.trace.summary}>
                    <XAxis dataKey="strategy" stroke="#94a3b8" fontSize={9} />
                    <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                    <Legend />
                    <Bar dataKey="mean_bw_saving_pct" name="BW Save %" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="mean_critical_delivery_pct" name="Crit. Deliv. %" fill="#10B981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="mean_detection_retention_pct" name="Det. Ret. %" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-navy-700 text-[11px] uppercase text-slate-400">
                    <tr><th className="py-2 pr-3">Strategy</th><th className="py-2 pr-3">Objective</th><th className="py-2 pr-3">BW Save %</th><th className="py-2 pr-3">Crit. Deliv.</th><th className="py-2 pr-3">Mean / p95 Lat</th><th className="py-2">Mean AoI</th></tr>
                  </thead>
                  <tbody className="divide-y divide-navy-700/60">
                    {v2Mut.data.trace.summary.map((r: any) => (
                      <tr key={r.strategy} className={r.strategy === "LYAPUNOV_SEMANTIC" ? "bg-cyan-500/10" : ""}>
                        <td className="py-2 pr-3 font-mono text-cyan-300">{r.strategy}</td>
                        <td className="py-2 pr-3 font-mono text-amber-300 font-semibold">{r.mean_objective.toFixed(4)}</td>
                        <td className="py-2 pr-3 font-mono">{r.mean_bw_saving_pct}%</td>
                        <td className="py-2 pr-3 font-mono text-emerald-300">{r.mean_critical_delivery_pct}%</td>
                        <td className="py-2 pr-3 font-mono">{r.mean_e2e_latency_ms} / {r.p95_e2e_latency_ms} ms</td>
                        <td className="py-2 font-mono">{r.mean_aoi_ms} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <h2 className="mb-3 font-display text-base font-semibold text-white">5-Way Ablation Study (5 Seeds Mean ± Std)</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-navy-700 text-[11px] uppercase text-slate-400">
                    <tr><th className="py-2 pr-3">Variant</th><th className="py-2 pr-3">Objective (mean ± std)</th><th className="py-2 pr-3">BW Save %</th><th className="py-2 pr-3">Crit. Deliv. %</th><th className="py-2">Mean AoI</th></tr>
                  </thead>
                  <tbody className="divide-y divide-navy-700/60">
                    {v2Mut.data.ablation.map((a: any) => (
                      <tr key={a.variant} className={a.variant.startsWith("Full") ? "bg-emerald-500/10" : ""}>
                        <td className="py-2 pr-3 text-white">{a.variant}</td>
                        <td className="py-2 pr-3 font-mono text-amber-300">{a.obj_mean.toFixed(4)} ± {a.obj_std.toFixed(4)}</td>
                        <td className="py-2 pr-3 font-mono">{a.bw_save_mean_pct}%</td>
                        <td className="py-2 pr-3 font-mono text-emerald-300">{a.delivery_mean_pct}%</td>
                        <td className="py-2 font-mono">{a.aoi_mean_ms} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {isLoading ? <EmptyState message="Loading experiments..." /> : exps.map((e) => (
          <Card key={e.id} className="mb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <div className="font-mono text-xs text-cyan-400">{e.code} • {e.module}</div>
                <h2 className="font-display text-base font-semibold text-white">{e.title}</h2>
              </div>
              <Badge status={e.data_mode}>{e.data_mode}</Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-navy-700 text-[11px] uppercase text-slate-400">
                  <tr><th className="py-2 pr-3">Method</th><th className="py-2 pr-3">Bitrate (kbps)</th><th className="py-2 pr-3">BW Save %</th><th className="py-2 pr-3">Crit. Deliv.</th><th className="py-2 pr-3">E2E ms</th><th className="py-2">Obj. Score</th></tr>
                </thead>
                <tbody className="divide-y divide-navy-700/60">
                  {e.results.map((r: any) => (
                    <tr key={r.method_name}>
                      <td className="py-2 pr-3 font-mono text-cyan-300">{r.method_name}</td>
                      <td className="py-2 pr-3 font-mono">{r.metrics.video_bitrate_kbps}</td>
                      <td className="py-2 pr-3 font-mono">{r.metrics.estimated_bandwidth_saving_pct}%</td>
                      <td className="py-2 pr-3 font-mono text-emerald-300">{(r.metrics.critical_event_delivery_prob * 100).toFixed(1)}%</td>
                      <td className="py-2 pr-3 font-mono">{r.metrics.estimated_e2e_latency_ms}</td>
                      <td className="py-2 font-mono text-amber-300">{r.metrics.objective_score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
