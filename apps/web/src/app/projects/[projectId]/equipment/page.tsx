"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ProjectEquipmentPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data, isLoading } = useQuery({ queryKey: ["equipment", projectId], queryFn: () => apiFetch<any>(`/projects/${projectId}/equipment`) });

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="Equipment Health & Isolation Forest Anomaly Detection"
        subtitle="Real scikit-learn IsolationForest scoring on telemetry windows. Does NOT claim remaining useful life (RUL) prediction."
        badge={<Badge status="TESTED">AI-M5</Badge>}
      />
      {isLoading ? <EmptyState message="Evaluating equipment telemetry..." /> : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {(data?.equipment || []).map((eq: any) => (
              <Card key={eq.id} className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-mono text-xs text-cyan-400">{eq.asset_code} • {eq.category}</div>
                    <h3 className="font-display text-base font-semibold text-white">{eq.name}</h3>
                  </div>
                  <Badge status={eq.anomaly.severity}>{eq.anomaly.severity}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs rounded-lg bg-navy-900 p-3">
                  <div><span className="text-slate-400">Ensemble Score:</span> <strong className="font-mono text-white">{eq.anomaly.anomaly_score}</strong></div>
                  <div><span className="text-slate-400">Kind:</span> <strong className="font-mono text-amber-300">{eq.anomaly.anomaly_kind || "NONE"}</strong></div>
                  <div><span className="text-slate-400">CUSUM Max:</span> <strong className="font-mono text-cyan-300">{eq.anomaly.cusum_max ?? 0}</strong></div>
                  <div><span className="text-slate-400">Emp. p-value:</span> <strong className="font-mono text-emerald-300">{eq.anomaly.empirical_p_value ?? "—"}</strong></div>
                </div>
                {eq.anomaly.abnormal_channels?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {eq.anomaly.abnormal_channels.map((ch: any) => (
                      <Badge key={ch.channel} status="WARNING">{ch.channel}: {ch.value} (z={ch.z_score})</Badge>
                    ))}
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
