"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { GitCompare, Sparkles, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, EmptyState, PageHeader, StatCard } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";

export default function ProjectProgressPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const user = useAppStore((s) => s.user);
  const canVerify = Boolean(user?.is_super_admin || user?.permissions?.includes("progress:verify"));

  const { data, isLoading, error } = useQuery({ queryKey: ["progress", projectId], queryFn: () => apiFetch<any>(`/projects/${projectId}/progress`) });
  const [editId, setEditId] = useState<string | null>(null);
  const [pct, setPct] = useState("80");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // AI-M3 Real Before/After Visual Change Detection state
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [comparing, setComparing] = useState(false);
  const [diffResult, setDiffResult] = useState<any>(null);

  const updateMut = useMutation({
    mutationFn: ({ taskId, mode }: { taskId: string; mode: "submit" | "verify" }) =>
      apiFetch(
        mode === "verify" ? `/projects/${projectId}/progress/${taskId}/verify` : `/projects/${projectId}/progress/${taskId}`,
        { method: "POST", body: JSON.stringify({ reported_pct: Number(pct), note: mode === "verify" ? "Verified in command center" : "Submitted by field engineer" }) }
      ),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["progress", projectId] });
      qc.invalidateQueries({ queryKey: ["twin", projectId] });
      setEditId(null);
      setMsg(vars.mode === "verify" ? "Progress verified & live-synced to 3D Digital Twin." : "Progress report submitted (PENDING manager approval).");
      setErr("");
    },
    onError: (e: any) => setErr(e.message),
  });

  const runPhotoCompare = async (bFile?: Blob, aFile?: Blob) => {
    const f1 = bFile || beforeFile;
    const f2 = aFile || afterFile;
    if (!f1 || !f2) return;
    setComparing(true);
    setErr("");
    try {
      const fd = new FormData();
      fd.append("before_file", f1, "before.png");
      fd.append("after_file", f2, "after.png");
      const res = await apiFetch<any>(`/projects/${projectId}/progress/compare-photos`, { method: "POST", body: fd });
      setDiffResult(res);
    } catch (e: any) {
      setErr(e.message || "Photo comparison failed.");
    } finally {
      setComparing(false);
    }
  };

  const runSampleSiteDiff = async () => {
    setComparing(true);
    setErr("");
    try {
      const [r1, r2] = await Promise.all([fetch("/samples/site_before.png"), fetch("/samples/site_after.png")]);
      const [b1, b2] = await Promise.all([r1.blob(), r2.blob()]);
      await runPhotoCompare(b1, b2);
    } catch (e: any) {
      setErr(e.message || "Failed to load sample site comparison pair.");
      setComparing(false);
    }
  };

  return (
    <AppShell projectId={projectId}>
      <PageHeader title="Construction Progress, WBS & Real Visual Change Detection" subtitle="Weighted formula: sum(verified completed weights) / sum(total planned weights) + OpenCV ORB-RANSAC photo diff." />
      {isLoading ? <EmptyState message="Loading WBS progress..." /> : error ? <EmptyState message={(error as Error).message} /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Planned Weighted %" value={`${data.summary.planned_weighted_pct}%`} accent="cyan" />
            <StatCard label="Actual Verified %" value={`${data.summary.actual_weighted_pct}%`} accent="emerald" />
            <StatCard label="Schedule Variance" value={`${data.summary.variance_pct > 0 ? "+" : ""}${data.summary.variance_pct}%`} accent={data.summary.variance_pct < -5 ? "amber" : "emerald"} />
          </div>

          {msg && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-300">{msg}</div>}
          {err && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">{err}</div>}

          {/* AI-M3 Real Before/After Photo Structural Change Detector */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <GitCompare className="h-4 w-4 text-cyan-400" />
                  <h2 className="font-display text-sm font-semibold text-white">AI-M3 Real Before / After Site Photo Change Detector</h2>
                  <Badge status="ONLINE">REAL_CV (ORB + RANSAC)</Badge>
                </div>
                <p className="text-[11px] text-slate-400">Upload any 2 photos to run illumination-normalized homography registration &amp; structural change heatmap.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" disabled={comparing} onClick={runSampleSiteDiff}>
                  <Sparkles className="h-3.5 w-3.5" /> Run Sample Site Diff
                </Button>
                <Button size="sm" disabled={!beforeFile || !afterFile || comparing} onClick={() => runPhotoCompare()}>
                  {comparing ? "Aligning & Analyzing..." : "Run Real Change Detection"}
                </Button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 mb-4 text-xs">
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-navy-700 bg-navy-900/70 px-3 py-2.5 hover:border-cyan-500/50">
                <span className="truncate text-slate-300">{beforeFile ? `Before: ${beforeFile.name}` : "1. Choose Before (Baseline) Photo"}</span>
                <Upload className="h-4 w-4 text-cyan-400 shrink-0" />
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setBeforeFile(e.target.files?.[0] || null)} />
              </label>
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-navy-700 bg-navy-900/70 px-3 py-2.5 hover:border-amber-500/50">
                <span className="truncate text-slate-300">{afterFile ? `After: ${afterFile.name}` : "2. Choose After (Current) Photo"}</span>
                <Upload className="h-4 w-4 text-amber-400 shrink-0" />
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setAfterFile(e.target.files?.[0] || null)} />
              </label>
            </div>

            {diffResult && (
              <div className="grid gap-4 lg:grid-cols-3 items-start">
                <div className="lg:col-span-2 overflow-hidden rounded-xl border border-navy-700 bg-navy-950">
                  <img src={`data:image/png;base64,${diffResult.overlay_png_base64}`} alt="ORB-RANSAC Change Heatmap" className="w-full max-h-80 object-contain" />
                </div>
                <div className="rounded-xl border border-navy-700 bg-navy-900/80 p-3.5 text-xs space-y-2">
                  <div><span className="text-slate-400">Changed Area:</span> <strong className="font-mono text-amber-300">{diffResult.change_area_pct}%</strong></div>
                  <div><span className="text-slate-400">Regions Found:</span> <strong className="font-mono text-cyan-300">{diffResult.regions_detected}</strong></div>
                  <div><span className="text-slate-400">Homography:</span> <Badge status={diffResult.homography_applied ? "COMPLETED" : "WARNING"}>{diffResult.homography_applied ? `ALIGNED (${diffResult.ransac_inliers} inliers)` : "DIRECT PIXEL"}</Badge></div>
                  <div><span className="text-slate-400">Processing Time:</span> <strong className="font-mono text-emerald-300">{diffResult.processing_ms} ms</strong></div>
                  <p className="text-[11px] text-slate-400 pt-1">{diffResult.verification_note}</p>
                </div>
              </div>
            )}
          </Card>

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
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input type="number" min={0} max={100} value={pct} onChange={(e) => setPct(e.target.value)} className="w-16 rounded border border-navy-700 bg-navy-900 px-2 py-1 text-xs" />
                          <Button size="sm" variant="outline" onClick={() => updateMut.mutate({ taskId: t.id, mode: "submit" })}>Submit</Button>
                          {canVerify && <Button size="sm" onClick={() => updateMut.mutate({ taskId: t.id, mode: "verify" })}>Verify</Button>}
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
