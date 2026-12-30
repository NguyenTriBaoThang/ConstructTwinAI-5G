"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, EmptyState, PageHeader, StatCard } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ProjectProgressPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["progress", projectId], queryFn: () => apiFetch<any>(`/projects/${projectId}/progress`) });
  const [editId, setEditId] = useState<string | null>(null);
  const [pct, setPct] = useState("80");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const verifyMut = useMutation({
    mutationFn: (taskId: string) => apiFetch(`/projects/${projectId}/progress/${taskId}/verify`, { method: "POST", body: JSON.stringify({ reported_pct: Number(pct), note: "Verified in command center" }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["progress", projectId] }); setEditId(null); setMsg("Progress verified & synced to Digital Twin."); setErr(""); },
    onError: (e: any) => setErr(e.message),
  });

  return (
    <AppShell projectId={projectId}>
      <PageHeader title="Construction Progress & WBS" subtitle="Weighted formula: sum(verified completed weights) / sum(total planned weights)." />
      {isLoading ? <EmptyState message="Loading WBS progress..." /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Planned Weighted %" value={`${data.summary.planned_weighted_pct}%`} accent="cyan" />
            <StatCard label="Actual Verified %" value={`${data.summary.actual_weighted_pct}%`} accent="emerald" />
            <StatCard label="Schedule Variance" value={`${data.summary.variance_pct > 0 ? "+" : ""}${data.summary.variance_pct}%`} accent={data.summary.variance_pct < -5 ? "amber" : "emerald"} />
          </div>

          {msg && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-300">{msg}</div>}
          {err && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">{err}</div>}

          <Card>
            <h2 className="mb-3 font-display text-sm font-semibold text-white">Planned vs Actual by WBS Package</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.tasks}>
                  <XAxis dataKey="wbs_code" stroke="#94a3b8" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 12 }} />
                  <Legend />
                  <Bar dataKey="planned_pct" name="Planned %" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="actual_pct" name="Actual %" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-navy-700 bg-navy-900/70 text-[11px] uppercase text-slate-400">
                <tr><th className="px-4 py-3">WBS</th><th className="px-4 py-3">Component</th><th className="px-4 py-3">Wt</th><th className="px-4 py-3">Planned</th><th className="px-4 py-3">Actual</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {data.tasks.map((t: any) => (
                  <tr key={t.id}>
                    <td className="px-4 py-2.5 font-mono text-cyan-400">{t.wbs_code}</td>
                    <td className="px-4 py-2.5 text-white">{t.title}</td>
                    <td className="px-4 py-2.5 font-mono">{t.weight}</td>
                    <td className="px-4 py-2.5 font-mono">{t.planned_pct}%</td>
                    <td className="px-4 py-2.5 font-mono text-emerald-300">{t.actual_pct}%</td>
                    <td className="px-4 py-2.5"><Badge status={t.status}>{t.status}</Badge></td>
                    <td className="px-4 py-2.5">
                      {editId === t.id ? (
                        <div className="flex items-center gap-1.5">
                          <input type="number" min={0} max={100} value={pct} onChange={(e) => setPct(e.target.value)} className="w-16 rounded border border-navy-700 bg-navy-900 px-2 py-1 text-xs" />
                          <Button size="sm" onClick={() => verifyMut.mutate(t.id)}>Verify</Button>
                        </div>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => { setEditId(t.id); setPct(String(t.actual_pct)); }}>Update</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
