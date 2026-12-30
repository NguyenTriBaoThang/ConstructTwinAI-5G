"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";
import { fmtDate } from "@/lib/utils";

export default function AlertsPage() {
  const qc = useQueryClient();
  const { data: alerts = [], isLoading } = useQuery({ queryKey: ["alerts-global"], queryFn: () => apiFetch<any[]>("/alerts") });

  const actionMut = useMutation({
    mutationFn: ({ projectId, alertId, action }: { projectId: string; alertId: string; action: "ACKNOWLEDGE" | "RESOLVE" }) =>
      apiFetch(`/projects/${projectId}/alerts/${alertId}/action`, { method: "POST", body: JSON.stringify({ action, note: "Updated from global alerts console" }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts-global"] }),
  });

  return (
    <AppShell>
      <PageHeader title="Alerts & Incident Queue" subtitle="Deduplicated alerts across safety, equipment anomalies, network degradation, and stale telemetry." />
      {isLoading ? <EmptyState message="Loading alerts..." /> : alerts.length === 0 ? <EmptyState message="No alerts found." /> : (
        <div className="space-y-3">
          {alerts.map((a) => (
            <Card key={a.id} className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge status={a.severity}>{a.severity}</Badge>
                  <Badge status={a.status}>{a.status}</Badge>
                  <span className="font-mono text-[11px] text-cyan-400">{a.project_code} • {a.category}</span>
                </div>
                <div className="font-medium text-sm text-white">{a.title}</div>
                <p className="text-xs text-slate-400">{a.message} • {fmtDate(a.created_at)}</p>
              </div>
              {a.status !== "RESOLVED" && (
                <div className="flex gap-2">
                  {a.status === "OPEN" && <Button size="sm" variant="outline" onClick={() => actionMut.mutate({ projectId: a.project_id, alertId: a.id, action: "ACKNOWLEDGE" })}>Acknowledge</Button>}
                  <Button size="sm" onClick={() => actionMut.mutate({ projectId: a.project_id, alertId: a.id, action: "RESOLVE" })}>Resolve</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
