"use client";

import Link from "next/link";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowLeft, Play } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Badge, Button, Card, EmptyState } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ResearchExperimentsPage() {
  const { data: exps = [], isLoading } = useQuery({ queryKey: ["experiments"], queryFn: () => apiFetch<any[]>("/ai/experiments") });
  const sweepMut = useMutation({ mutationFn: () => apiFetch<any>("/ai/experiments/run-aim6", { method: "POST" }) });

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 bg-industrial-grid px-5 py-10">
      <div className="mx-auto max-w-6xl">
        <Link href="/research" className="mb-4 inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:underline"><ArrowLeft className="h-3.5 w-3.5" /> Back to Research</Link>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">Reproducible Experiments</h1>
            <p className="text-sm text-slate-400">Analytical simulations are explicitly separated from future real-world 5G field measurements.</p>
          </div>
          <Button size="sm" onClick={() => sweepMut.mutate()} disabled={sweepMut.isPending}><Play className="h-4 w-4" /> Run Live AI-M6 Sweep (SIM)</Button>
        </div>

        {sweepMut.data && (
          <div className="mb-6 space-y-4">
            <Badge status="SIMULATED">LIVE SIMULATED SWEEP — 4 NETWORK PROFILES</Badge>
            <div className="grid gap-4 md:grid-cols-2">
              {sweepMut.data.profiles.map((p: any) => (
                <Card key={p.profile}>
                  <h3 className="mb-2 font-mono text-xs text-cyan-400">{p.profile}</h3>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={p.results.map((r: any) => ({ ...r, delivery_pct: Math.round(r.critical_event_delivery_prob * 100) }))}>
                        <XAxis dataKey="strategy" stroke="#94a3b8" fontSize={8} />
                        <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={10} />
                        <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                        <Legend />
                        <Bar dataKey="estimated_bandwidth_saving_pct" name="BW Save %" fill="#06B6D4" />
                        <Bar dataKey="delivery_pct" name="Crit. Deliv. %" fill="#10B981" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              ))}
            </div>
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
