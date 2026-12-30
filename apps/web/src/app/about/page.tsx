"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card, Badge } from "@/components/ui/Primitives";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 bg-industrial-grid">
      <div className="mx-auto max-w-4xl px-5 py-12">
        <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-cyan-400 hover:text-cyan-300"><ArrowLeft className="h-4 w-4" /> Back to Home</Link>
        <Badge status="IMPLEMENTED" className="mb-3">REV Wireless Innovation Challenge 2026</Badge>
        <h1 className="font-display text-3xl font-bold text-white">About ConstructTwinAI-5G</h1>
        <p className="mt-2 text-slate-400">
          Hệ thống bản sao số thông minh phục vụ giám sát tiến độ, an toàn lao động và tối ưu vận hành công trường xây dựng thời gian thực ứng dụng AI, IoT và công nghệ 5G.
        </p>
        <div className="mt-8 space-y-5">
          <Card>
            <h2 className="font-display text-lg font-semibold text-white">Practical Construction Challenges in Vietnam</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-300">
              <li>Information fragmented across spreadsheets, PDFs, chat groups, and isolated cameras.</li>
              <li>Delayed detection of missing PPE, restricted-zone intrusions, and equipment vibration anomalies.</li>
              <li>Rapidly changing construction topologies where wired Ethernet/fiber is costly to reposition.</li>
              <li>High bandwidth demands of 3D digital twin synchronization and multi-camera video streams.</li>
            </ul>
          </Card>
          <Card>
            <h2 className="font-display text-lg font-semibold text-white">Responsible AI & Safety Boundaries</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-300">
              <li><strong>No autonomous machinery control:</strong> Heavy equipment, cranes, and electrical panels are strictly read-only/monitored.</li>
              <li><strong>No facial recognition:</strong> Worker identity inference is disabled by default.</li>
              <li><strong>Human-in-the-loop:</strong> AI safety alerts require Safety Officer verification before confirmation or action.</li>
              <li><strong>No fabricated metrics:</strong> Simulated sensor streams and analytical network benchmarks are explicitly labeled <code>SIMULATED</code>.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
