"use client";

import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";
import { fmtDate } from "@/lib/utils";

export default function AdminOrganizationsPage() {
  const { data: orgs = [], isLoading, error } = useQuery({ queryKey: ["admin-orgs"], queryFn: () => apiFetch<any[]>("/admin/organizations") });

  return (
    <AppShell>
      <PageHeader title="Organizations (Multi-Tenant)" subtitle="Strict tenant boundary isolation verified by automated cross-tenant tests." />
      {isLoading ? <EmptyState message="Loading organizations..." /> : error ? <EmptyState message={(error as Error).message} /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {orgs.map((o) => (
            <Card key={o.id}>
              <div className="font-mono text-xs text-cyan-400">{o.slug}</div>
              <h2 className="font-display text-lg font-semibold text-white">{o.name}</h2>
              <p className="mt-1 text-xs text-slate-400">{o.country} • Created {fmtDate(o.created_at)}</p>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
