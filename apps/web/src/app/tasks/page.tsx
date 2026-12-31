"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function TasksPage() {
  const { data: tasks = [], isLoading } = useQuery({ queryKey: ["tasks-global"], queryFn: () => apiFetch<any[]>("/tasks") });

  return (
    <AppShell>
      <PageHeader title="WBS Construction Tasks" subtitle="Aggregated work breakdown structure items across your authorized projects." />
      {isLoading ? <EmptyState message="Loading tasks..." /> : tasks.length === 0 ? <EmptyState message="No tasks found." /> : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-navy-700 bg-navy-900/70 text-[11px] uppercase tracking-wider text-slate-400">
              <tr><th className="px-4 py-3">WBS</th><th className="px-4 py-3">Project</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Weight</th><th className="px-4 py-3">Planned</th><th className="px-4 py-3">Actual</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60">
              {tasks.map((t) => (
                <tr key={t.id} className="hover:bg-navy-800/40">
                  <td className="px-4 py-3 font-mono text-cyan-400"><Link href={`/projects/${t.project_id}/progress`} className="hover:underline">{t.wbs_code}</Link></td>
                  <td className="px-4 py-3"><Link href={`/projects/${t.project_id}/progress`} className="hover:underline text-slate-200">{t.project_code}</Link></td>
                  <td className="px-4 py-3 text-white">{t.title}</td>
                  <td className="px-4 py-3 font-mono">{t.weight}</td>
                  <td className="px-4 py-3 font-mono">{t.planned_pct}%</td>
                  <td className="px-4 py-3 font-mono text-emerald-300">{t.actual_pct}%</td>
                  <td className="px-4 py-3"><Badge status={t.status}>{t.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </AppShell>
  );
}
