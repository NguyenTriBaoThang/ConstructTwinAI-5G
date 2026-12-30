"use client";

import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function AdminRolesPage() {
  const { data: roles = [], isLoading } = useQuery({ queryKey: ["roles"], queryFn: () => apiFetch<any[]>("/roles") });

  return (
    <AppShell>
      <PageHeader title="RBAC Roles Matrix" subtitle="10 canonical system roles enforced on every protected FastAPI endpoint." />
      {isLoading ? <EmptyState message="Loading roles..." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {roles.map((r) => (
            <Card key={r.id}>
              <div className="font-mono text-xs text-cyan-400">{r.name}</div>
              <div className="font-display text-base font-semibold text-white">{r.display_name}</div>
              <p className="mt-1 text-xs text-slate-400">{r.description}</p>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
