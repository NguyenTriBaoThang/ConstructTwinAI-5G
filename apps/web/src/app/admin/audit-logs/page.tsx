"use client";

import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";
import { fmtDate } from "@/lib/utils";

export default function AdminAuditLogsPage() {
  const { data: logs = [], isLoading, error } = useQuery({ queryKey: ["audit-logs"], queryFn: () => apiFetch<any[]>("/admin/audit-logs") });

  return (
    <AppShell>
      <PageHeader title="Security & Operational Audit Logs" subtitle="Immutable trail of logins, failures, RBAC assignments, BIM uploads, progress verifications, and reviews." />
      {isLoading ? <EmptyState message="Loading audit logs..." /> : error ? <EmptyState message={(error as Error).message} /> : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-navy-700 bg-navy-900/70 text-[11px] uppercase text-slate-400">
              <tr><th className="px-4 py-3">Timestamp</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Resource</th><th className="px-4 py-3">Outcome</th><th className="px-4 py-3">IP</th></tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2 text-slate-400">{fmtDate(l.created_at)}</td>
                  <td className="px-4 py-2 font-mono text-cyan-300">{l.action}</td>
                  <td className="px-4 py-2">{l.resource_type}</td>
                  <td className="px-4 py-2"><Badge status={l.outcome === "SUCCESS" ? "ONLINE" : "CRITICAL"}>{l.outcome}</Badge></td>
                  <td className="px-4 py-2 font-mono text-slate-400">{l.ip_address || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </AppShell>
  );
}
