"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ProjectTeamPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [roleName, setRoleName] = useState("site_engineer");
  const [err, setErr] = useState("");

  const { data: members = [] } = useQuery({ queryKey: ["members", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/members`) });
  const { data: roles = [] } = useQuery({ queryKey: ["roles"], queryFn: () => apiFetch<any[]>("/roles") });

  const assignMut = useMutation({
    mutationFn: () => apiFetch(`/projects/${projectId}/members`, { method: "POST", body: JSON.stringify({ email, role_name: roleName }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["members", projectId] }); setEmail(""); setErr(""); },
    onError: (e: any) => setErr(e.message),
  });

  return (
    <AppShell projectId={projectId}>
      <PageHeader title="Project Team & Scoped RBAC" subtitle="Assign backend-enforced roles within this project tenant." />
      <Card className="mb-5 flex flex-wrap gap-3 items-center">
        <input placeholder="User email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-xs min-w-[220px]" />
        <select value={roleName} onChange={(e) => setRoleName(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-xs">
          {roles.map((r) => <option key={r.name} value={r.name}>{r.display_name}</option>)}
        </select>
        <Button size="sm" onClick={() => assignMut.mutate()}>Assign Role</Button>
        {err && <span className="text-xs text-red-400">{err}</span>}
      </Card>
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-navy-700 bg-navy-900/70 text-[11px] uppercase text-slate-400">
            <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Project Role</th></tr>
          </thead>
          <tbody className="divide-y divide-navy-700/60">
            {members.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-2.5 text-white">{m.full_name}</td>
                <td className="px-4 py-2.5 font-mono text-cyan-400">{m.email}</td>
                <td className="px-4 py-2.5"><Badge status="IMPLEMENTED">{m.role_display}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </AppShell>
  );
}
