"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ProjectBimPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["bim", projectId], queryFn: () => apiFetch<any>(`/projects/${projectId}/bim`) });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setMsg("");
    setErr("");
    const fd = new FormData();
    fd.append("file", f);
    try {
      const res = await apiFetch(`/projects/${projectId}/bim/upload`, { method: "POST", body: fd });
      const extra = res.parsed_objects ? ` — Parsed ${res.parsed_objects} real IFC objects (${res.parser})` : "";
      setMsg(`Uploaded ${res.filename} (SHA-256: ${res.sha256.slice(0, 12)}…) — ${res.validation_status}${extra}`);
      qc.invalidateQueries({ queryKey: ["bim", projectId] });
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="BIM / IFC Model Registry"
        subtitle="Upload validated .ifc, .glb, .gltf, or .geojson models and inspect mapped IFC GUID objects."
        action={
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-navy-950 hover:bg-cyan-400">
            <Upload className="h-4 w-4" /> Upload BIM File
            <input type="file" accept=".ifc,.glb,.gltf,.geojson,.json" className="hidden" onChange={handleUpload} />
          </label>
        }
      />
      {msg && <div className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">{msg}</div>}
      {err && <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">{err}</div>}
      {isLoading ? <EmptyState message="Loading BIM registry..." /> : (
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            {(data?.models || []).map((m: any) => (
              <Card key={m.id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs text-cyan-400">{m.file_format} • {m.version}</div>
                    <div className="font-display text-base font-semibold text-white">{m.name}</div>
                  </div>
                  <Badge status="COMPLETED">{m.validation_status}</Badge>
                </div>
                <p className="mt-2 text-xs text-slate-400">{m.notes}</p>
              </Card>
            ))}
          </div>

          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-navy-700 bg-navy-900/70 text-[11px] uppercase tracking-wider text-slate-400">
                <tr><th className="px-4 py-3">IFC GUID</th><th className="px-4 py-3">IFC Type</th><th className="px-4 py-3">Object Name</th><th className="px-4 py-3">Phase</th></tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {(data?.objects || []).map((o: any) => (
                  <tr key={o.id}>
                    <td className="px-4 py-2.5 font-mono text-cyan-400">{o.ifc_guid}</td>
                    <td className="px-4 py-2.5">{o.ifc_type}</td>
                    <td className="px-4 py-2.5 text-white">{o.name}</td>
                    <td className="px-4 py-2.5"><Badge>{o.phase}</Badge></td>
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
