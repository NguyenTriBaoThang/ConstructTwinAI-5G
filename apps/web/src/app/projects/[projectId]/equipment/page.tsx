"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, Waves } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ProjectEquipmentPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data, isLoading } = useQuery({ queryKey: ["equipment", projectId], queryFn: () => apiFetch<any>(`/projects/${projectId}/equipment`) });

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="Equipment Health, Page-CUSUM Drift & rFFT Vibration Spectrum"
        subtitle="Real scikit-learn IsolationForest + Page-CUSUM drift + NumPy rFFT harmonic spectrum on telemetry windows. Does NOT claim remaining useful life (RUL)."
        badge={<Badge status="TESTED">AI-M5 v3 • rFFT + CUSUM</Badge>}
      />
      {isLoading ? <EmptyState message="Evaluating equipment telemetry..." /> : (
        <div className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-2">
            {(data?.equipment || []).map((eq: any) => (
              <Card key={eq.id} className="space-y-3.5">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-mono text-xs text-cyan-400">{eq.asset_code} • {eq.category}</div>
                    <h3 className="font-display text-base font-semibold text-white">{eq.name}</h3>
                  </div>
                  <Badge status={eq.anomaly.severity}>{eq.anomaly.severity}</Badge>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs rounded-lg bg-navy-900 p-3">
                  <div><div className="text-[10px] text-slate-400">Ensemble</div><strong className="font-mono text-white">{eq.anomaly.anomaly_score}</strong></div>
                  <div><div className="text-[10px] text-slate-400">CUSUM Max</div><strong className="font-mono text-cyan-300">{eq.anomaly.cusum_max ?? 0}</strong></div>
                  <div><div className="text-[10px] text-slate-400">Emp. p-val</div><strong className="font-mono text-emerald-300">{eq.anomaly.empirical_p_value ?? "—"}</strong></div>
                  <div><div className="text-[10px] text-slate-400">HF Energy</div><strong className="font-mono text-amber-300">{eq.anomaly.fft_spectrum ? `${Math.round(eq.anomaly.fft_spectrum.high_freq_energy_ratio * 100)}%` : "—"}</strong></div>
                </div>

                {eq.anomaly.abnormal_channels?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {eq.anomaly.abnormal_channels.map((ch: any) => (
                      <Badge key={ch.channel} status="WARNING">{ch.channel}: {ch.value} (z={ch.z_score})</Badge>
                    ))}
                  </div>
                )}

                {eq.anomaly.cusum_series?.length >= 4 && (
                  <div className="grid gap-3 sm:grid-cols-2 pt-1">
                    <div className="rounded-lg border border-navy-700/70 bg-navy-900/60 p-2.5">
                      <div className="mb-1 flex items-center gap-1 text-[10px] font-mono text-cyan-300"><Activity className="h-3 w-3" /> Page-CUSUM Drift Curve</div>
                      <div className="h-28 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={eq.anomaly.cusum_series}>
                            <XAxis dataKey="step" stroke="#64748b" fontSize={9} />
                            <YAxis stroke="#64748b" fontSize={9} width={28} />
                            <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 10 }} />
                            <Line type="monotone" dataKey="cusum" name="CUSUM" stroke="#06B6D4" strokeWidth={2} dot={false} />
                            <Line type="monotone" dataKey="vibration_mms" name="Vib mm/s" stroke="#F59E0B" strokeWidth={1.5} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {eq.anomaly.fft_spectrum?.bins?.length > 0 && (
                      <div className="rounded-lg border border-navy-700/70 bg-navy-900/60 p-2.5">
                        <div className="mb-1 flex items-center gap-1 text-[10px] font-mono text-amber-300"><Waves className="h-3 w-3" /> NumPy rFFT Vibration Spectrum</div>
                        <div className="h-28 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={eq.anomaly.fft_spectrum.bins}>
                              <XAxis dataKey="freq_norm" stroke="#64748b" fontSize={9} />
                              <YAxis stroke="#64748b" fontSize={9} width={28} />
                              <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 10 }} />
                              <Bar dataKey="amplitude" name="FFT |X(f)|" fill="#F59E0B" />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <p className="text-xs text-slate-300">{eq.anomaly.recommended_action}</p>
              </Card>
            ))}
          </div>

          <Card>
            <h2 className="mb-3 font-display text-sm font-semibold text-white">Maintenance Work Orders</h2>
            <div className="space-y-2 text-xs">
              {(data?.maintenance_orders || []).map((mo: any) => (
                <div key={mo.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-navy-700 bg-navy-900/70 p-3">
                  <div>
                    <div className="font-medium text-white">{mo.title}</div>
                    <div className="text-slate-400">{mo.notes}</div>
                  </div>
                  <div className="flex gap-2">
                    <Badge status={mo.priority}>{mo.priority}</Badge>
                    <Badge status={mo.status}>{mo.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
