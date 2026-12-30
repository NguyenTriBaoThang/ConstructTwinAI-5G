"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge, Card } from "@/components/ui/Primitives";

const DATASETS = [
  { name: "SH17 (Occupational Safety PPE)", task: "AI-M1 Helmet/Vest/Person", status: "PLANNED", license: "Verify upstream dataset card", note: "Candidate public PPE benchmark; must split by site/sequence to prevent leakage." },
  { name: "COCO 2017 (Pretraining)", task: "AI-M1 Person / Vehicle Pretrain", status: "PLANNED", license: "CC BY 4.0 (images per Flickr)", note: "General pretraining only; does not represent Vietnamese construction sites." },
  { name: "NASA C-MAPSS / MIMII", task: "AI-M5 Anomaly Exploration", status: "PLANNED", license: "Public NASA / CC BY-SA 4.0", note: "Industrial turbofan / machine sound datasets; do not conflate with construction cranes." },
  { name: "Local Consent-Based Site Dataset", task: "AI-M1 / AI-M3 Validation", status: "PLANNED", license: "Internal consent protocol", note: "Recommended next step for field validation in Vietnam with privacy review." },
  { name: "ConstructTwinAI-5G Parametric BIM/GLB", task: "Digital Twin 3D Demo", status: "IMPLEMENTED", license: "MIT", note: "Original parametric GLB geometry generated reproducibly (no unlicensed assets)." },
];

export default function ResearchDatasetsPage() {
  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 bg-industrial-grid px-5 py-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/research" className="mb-4 inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:underline"><ArrowLeft className="h-3.5 w-3.5" /> Back to Research</Link>
        <h1 className="font-display text-3xl font-bold text-white">Dataset Registry & Provenance Policy</h1>
        <p className="mt-1 mb-6 text-sm text-slate-400">No large proprietary datasets are committed to the repository. Every candidate dataset requires license verification and leakage-free splitting.</p>
        <div className="space-y-3">
          {DATASETS.map((d) => (
            <Card key={d.name} className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <div className="font-display text-base font-semibold text-white">{d.name}</div>
                <div className="text-xs text-cyan-400">{d.task} • License: {d.license}</div>
                <p className="mt-1 text-xs text-slate-400">{d.note}</p>
              </div>
              <Badge status={d.status}>{d.status}</Badge>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
