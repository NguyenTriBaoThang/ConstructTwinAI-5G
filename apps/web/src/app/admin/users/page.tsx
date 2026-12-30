"use client";

import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";
import { fmtDate } from "@/lib/utils";

export default function AdminUsersPage() {
  const { data: users = [], isLoading, error } = useQuery({ queryKey: ["admin-users"], queryFn: () => apiFetch<any[]>("/admin/users") });

  return (
    <AppShell>
      <PageHeader title="User Management" subtitle="Platform-wide registered accounts (requires admin:read permission)." />
      {isLoading ? <EmptyState message="Loading users..." /> : error ? <EmptyState message={(error as Error).message} /> : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-navy-700 bg-navy-900/70 text-[11px] uppercase text-slate-400">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">MFA</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Last Login</th></tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2.5 text-white">{u.full_name} {u.is_super_admin && <Badge status="IMPLEMENTED" className="ml-1">SA</Badge>}</td>
                  <td className="px-4 py-2.5 font-mono text-cyan-400">{u.email}</td>
                  <td className="px-4 py-2.5">{u.mfa_enabled ? "ON" : "OFF"}</td>
                  <td className="px-4 py-2.5"><Badge status={u.is_active ? "ONLINE" : "OFFLINE"}>{u.is_active ? "ACTIVE" : "DISABLED"}</Badge></td>
                  <td className="px-4 py-2.5 text-slate-400">{fmtDate(u.last_login_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </AppShell>
  );
}
