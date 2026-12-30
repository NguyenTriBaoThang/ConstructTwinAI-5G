"use client";

import Link from "next/link";
import { ArrowLeft, Database, FlaskConical, Activity } from "lucide-react";
import { Card, Badge } from "@/components/ui/Primitives";

export default function ResearchOverviewPage() {
  const rqs = [
    ["RQ1", "How accurately can AI identify construction safety events under realistic site conditions?"],
    ["RQ2", "How accurately can multi-source data synchronize physical construction assets with digital representations?"],
    ["RQ3", "Can risk-aware semantic transmission reduce bandwidth consumption while maintaining critical event detection quality?"],
    ["RQ4", "How does the proposed framework perform across 4G, 5G, Wi-Fi and degraded network conditions?"],
    ["RQ5", "Can the system maintain digital twin state freshness and critical event delivery during network degradation?"],
    ["RQ6", "What practical benefits and limitations are observed by construction management users?"],
  ];

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 bg-industrial-grid">
      <div className="mx-auto max-w-5xl px-5 py-12">
        <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-cyan-400 hover:text-cyan-300"><ArrowLeft className="h-4 w-4" /> Back to Home</Link>
        <Badge status="EXPERIMENTAL" className="mb-3">Research Framework</Badge>
        <h1 className="font-display text-3xl font-bold text-white">Research Questions & Proposed Contributions</h1>
        <p className="mt-2 text-sm text-slate-400">All contributions below remain proposed/experimental until backed by independent real-world field validation.</p>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Link href="/research/models" className="rounded-xl border border-navy-700 bg-navy-850 p-5 hover:border-cyan-500/60">
            <Activity className="h-5 w-5 text-cyan-400 mb-2" />
            <div className="font-display font-semibold text-white">Model Registry</div>
            <p className="mt-1 text-xs text-slate-400">AI-M1 through AI-M8 statuses, licenses & honest readiness.</p>
          </Link>
          <Link href="/research/datasets" className="rounded-xl border border-navy-700 bg-navy-850 p-5 hover:border-cyan-500/60">
            <Database className="h-5 w-5 text-amber-400 mb-2" />
            <div className="font-display font-semibold text-white">Dataset Registry</div>
            <p className="mt-1 text-xs text-slate-400">Candidate public datasets (SH17, COCO, C-MAPSS) & split policy.</p>
          </Link>
          <Link href="/research/experiments" className="rounded-xl border border-navy-700 bg-navy-850 p-5 hover:border-cyan-500/60">
            <FlaskConical className="h-5 w-5 text-emerald-400 mb-2" />
            <div className="font-display font-semibold text-white">Experiments & Benchmarks</div>
            <p className="mt-1 text-xs text-slate-400">Reproducible AI-M6 5G transmission comparisons (SIMULATED).</p>
          </Link>
        </div>

        <div className="mt-8 grid gap-3 md:grid-cols-2">
          {rqs.map(([id, q]) => (
            <Card key={id}>
              <div className="font-mono text-xs text-cyan-400">{id}</div>
              <p className="mt-1 text-sm text-slate-200">{q}</p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
