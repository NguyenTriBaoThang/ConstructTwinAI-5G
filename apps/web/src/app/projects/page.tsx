"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Box } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ProjectsPage() {
  const qc = useQueryClient();
  const { data: projects = [], isLoading } = useQuery({ queryKey: ["projects"], queryFn: () => apiFetch<any[]>("/projects") });
  const { data: orgs = [] } = useQuery({ queryKey: ["orgs"], queryFn: () => apiFetch<any[]>("/organizations") });
  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [location, setLocation] = useState("Ho Chi Minh City, Vietnam");
  const [error, setError] = useState("");

  const createMut = useMutation({
    mutationFn: () => apiFetch("/projects", { method: "POST", body: JSON.stringify({ organization_id: orgs[0]?.id, code, name, location }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["projects"] }); setShowForm(false); setCode(""); setName(""); setError(""); },
    onError: (e: any) => setError(e.message),
  });

  return (
    <AppShell>
      <PageHeader
        title="Construction Projects"
        subtitle="Manage multi-tenant construction sites and launch Digital Twin command workspaces."
        action={<Button size="sm" onClick={() => setShowForm((v) => !v)}><Plus className="h-4 w-4" /> New Project</Button>}
      />

      {showForm && (
        <Card className="mb-6">
          <div className="grid gap-3 md:grid-cols-3">
            <input placeholder="Project Code (e.g. HCMC-02)" value={code} onChange={(e) => setCode(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-sm" />
            <input placeholder="Project Name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-sm" />
            <input placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-sm" />
          </div>
          {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
          <div className="mt-3 flex gap-2">
            <Button size="sm" disabled={!code || !name || !orgs.length} onClick={() => createMut.mutate()}>Create Project</Button>
            <Button size="sm" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      {isLoading ? <EmptyState message="Loading projects..." /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => (
            <Card key={p.id} className="space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono text-xs text-cyan-400">{p.code}</span>
                  <h3 className="font-display text-lg font-semibold text-white">{p.name}</h3>
                  <p className="text-xs text-slate-400">{p.location}</p>
                </div>
                <Badge status={p.status}>{p.status}</Badge>
              </div>
              <p className="text-xs text-slate-300">{p.description}</p>
              <div className="flex items-center justify-between pt-2 border-t border-navy-700/60">
                <span className="text-xs text-slate-400">{p.asset_count} assets • {p.open_alerts} open alerts</span>
                <div className="flex gap-2">
                  <Link href={`/projects/${p.id}/digital-twin`} className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 border border-cyan-500/40 px-3 py-1.5 text-xs text-cyan-300 hover:bg-cyan-500/30"><Box className="h-3.5 w-3.5" /> 3D Twin</Link>
                  <Link href={`/projects/${p.id}`} className="rounded-lg bg-navy-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-navy-700">Manage</Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
