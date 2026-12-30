"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";
import { fmtDate } from "@/lib/utils";

export default function ProjectSafetyPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const { data: incidents = [], isLoading } = useQuery({ queryKey: ["safety", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/safety`) });
  const [showNew, setShowNew] = useState(false);
  const [itype, setItype] = useState("MISSING_HELMET");
  const [severity, setSeverity] = useState("HIGH");
  const [desc, setDesc] = useState("");
  const [err, setErr] = useState("");

  const createMut = useMutation({
    mutationFn: () => apiFetch(`/projects/${projectId}/safety`, { method: "POST", body: JSON.stringify({ incident_type: itype, severity, description: desc, data_source: "MANUAL" }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["safety", projectId] }); setShowNew(false); setDesc(""); setErr(""); },
    onError: (e: any) => setErr(e.message),
  });

  const reviewMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/projects/${projectId}/safety/${id}/review`, { method: "POST", body: JSON.stringify({ status, resolution_notes: `Reviewed as ${status}` }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["safety", projectId] }); setErr(""); },
    onError: (e: any) => setErr(e.message),
  });

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="AI Safety Monitoring & Human Review"
        subtitle="No facial recognition. All AI alerts require human Safety Officer verification before confirmation."
        badge={<Badge status="SIMULATED">DEMO EVENTS LABELED</Badge>}
        action={<Button size="sm" onClick={() => setShowNew((v) => !v)}><Plus className="h-4 w-4" /> Report Incident</Button>}
      />

      {err && <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">{err}</div>}

      {showNew && (
        <Card className="mb-5 space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <select value={itype} onChange={(e) => setItype(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-xs">
              <option value="MISSING_HELMET">MISSING_HELMET</option>
              <option value="MISSING_VEST">MISSING_VEST</option>
              <option value="ZONE_INTRUSION">ZONE_INTRUSION</option>
              <option value="PROXIMITY_WARNING">PROXIMITY_WARNING</option>
            </select>
            <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-xs">
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
            <input placeholder="Observation description" value={desc} onChange={(e) => setDesc(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-xs" />
          </div>
          <Button size="sm" onClick={() => createMut.mutate()}>Submit Report</Button>
        </Card>
      )}

      {isLoading ? <EmptyState message="Loading safety incidents..." /> : (
        <div className="space-y-3">
          {incidents.map((inc) => (
            <Card key={inc.id} className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge status={inc.severity}>{inc.severity}</Badge>
                  <Badge status={inc.status}>{inc.status}</Badge>
                  <Badge status={inc.data_source}>{inc.data_source}</Badge>
                  <span className="font-mono text-[11px] text-cyan-400">{inc.asset_code}</span>
                </div>
                <div className="font-display text-sm font-semibold text-white">{inc.incident_type} {inc.confidence ? `(${Math.round(inc.confidence * 100)}% conf.)` : ""}</div>
                <p className="text-xs text-slate-300">{inc.description}</p>
                <p className="text-[11px] text-slate-500">Detected: {fmtDate(inc.detected_at)} {inc.resolution_notes ? `• Note: ${inc.resolution_notes}` : ""}</p>
              </div>
              {inc.status !== "RESOLVED" && inc.status !== "FALSE_POSITIVE" && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => reviewMut.mutate({ id: inc.id, status: "FALSE_POSITIVE" })}>False Positive</Button>
                  <Button size="sm" variant="secondary" onClick={() => reviewMut.mutate({ id: inc.id, status: "CONFIRMED" })}>Confirm</Button>
                  <Button size="sm" onClick={() => reviewMut.mutate({ id: inc.id, status: "RESOLVED" })}>Resolve</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
