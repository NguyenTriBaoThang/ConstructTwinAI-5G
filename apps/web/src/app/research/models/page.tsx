"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge, Card, EmptyState } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ResearchModelsPage() {
  const { data: models = [], isLoading } = useQuery({ queryKey: ["ai-models"], queryFn: () => apiFetch<any[]>("/ai/models") });

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 bg-industrial-grid px-5 py-10">
      <div className="mx-auto max-w-6xl">
        <Link href="/research" className="mb-4 inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:underline"><ArrowLeft className="h-3.5 w-3.5" /> Back to Research</Link>
        <h1 className="font-display text-3xl font-bold text-white">AI Model Registry (AI-M1 – AI-M8)</h1>
        <p className="mt-1 mb-6 text-sm text-slate-400">Zero fabricated mAP or accuracy metrics. Unbenchmarked weights are explicitly labeled.</p>
        {isLoading ? <EmptyState message="Loading model registry..." /> : (
          <div className="grid gap-4 md:grid-cols-2">
            {models.map((m) => (
              <Card key={m.id} className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs text-cyan-400">{m.code} • {m.task}</div>
                    <h2 className="font-display text-base font-semibold text-white">{m.name}</h2>
                  </div>
                  <Badge status={m.status}>{m.status}</Badge>
                </div>
                <div className="text-xs text-slate-300"><strong>Architecture:</strong> {m.architecture}</div>
                <div className="text-xs text-slate-400"><strong>License:</strong> {m.license}</div>
                <p className="text-xs text-slate-400">{m.notes}</p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
