"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, PageHeader } from "@/components/ui/Primitives";
import { API_BASE, apiFetch, getApiBase, getStoredTokens } from "@/lib/api";
import { fmtDate } from "@/lib/utils";

export default function ProjectReportsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const [rtype, setRtype] = useState("PROGRESS");
  const [fmt, setFmt] = useState<"PDF" | "CSV">("PDF");
  const [err, setErr] = useState("");

  const { data: reports = [] } = useQuery({ queryKey: ["reports", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/reports`) });

  const createMut = useMutation({
    mutationFn: () => apiFetch(`/projects/${projectId}/reports`, { method: "POST", body: JSON.stringify({ report_type: rtype, file_format: fmt }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["reports", projectId] }); setErr(""); },
    onError: (e: any) => setErr(e.message),
  });

  const downloadReport = async (rep: any) => {
    const { access } = getStoredTokens();
    const res = await fetch(`${getApiBase()}/projects/${projectId}/reports/${rep.id}/download`, {
      headers: access ? { Authorization: `Bearer ${access}` } : {},
    });
    if (!res.ok) return setErr("Download rejected or failed.");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${rep.title.replace(/\s+/g, "_")}.${rep.file_format.toLowerCase()}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell projectId={projectId}>
      <PageHeader title="Reports & Exports (PDF / CSV)" subtitle="Generated directly from persisted database records using reportlab PDF and UTF-8 CSV exporters." />
      {err && <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">{err}</div>}
      <Card className="mb-6 flex flex-wrap items-center gap-3">
        <select value={rtype} onChange={(e) => setRtype(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-xs">
          <option value="PROGRESS">PROGRESS</option>
          <option value="SAFETY">SAFETY</option>
          <option value="EQUIPMENT">EQUIPMENT</option>
          <option value="NETWORK">NETWORK</option>
          <option value="DAILY">DAILY</option>
        </select>
        <select value={fmt} onChange={(e) => setFmt(e.target.value as any)} className="rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-xs">
          <option value="PDF">PDF</option>
          <option value="CSV">CSV</option>
        </select>
        <Button size="sm" onClick={() => createMut.mutate()}><Plus className="h-3.5 w-3.5" /> Generate Report</Button>
      </Card>

      <div className="space-y-3">
        {reports.map((r) => (
          <Card key={r.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Badge>{r.file_format}</Badge>
                <Badge status="IMPLEMENTED">{r.report_type}</Badge>
              </div>
              <div className="mt-1 font-display text-sm font-semibold text-white">{r.title}</div>
              <div className="text-[11px] text-slate-400">Generated: {fmtDate(r.created_at)}</div>
            </div>
            <Button size="sm" variant="outline" onClick={() => downloadReport(r)}><Download className="h-3.5 w-3.5" /> Download</Button>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
