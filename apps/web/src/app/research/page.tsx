"use client";

import Link from "next/link";
import { ArrowLeft, Activity, CheckCircle2, Database, FlaskConical, Radio } from "lucide-react";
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

  const revWicKpis = [
    ["1. Uplink / Downlink Throughput", "KKT Multi-Slice eMBB Water-Filling + Real Browser Probe + ROI-Split 5G MEC (-87.9% UL)", "MEASURED + SIMULATED", "/research/experiments"],
    ["2. End-to-End Latency", "Real WebSocket 3D Push Sync (ms) + Real ONNX CPU Timing + M/G/1 MEC Pareto", "MEASURED + ANALYTICAL", "/research/experiments"],
    ["3. Reliability & Outage Recovery", "OUTAGE_BLACKOUT Store-and-Forward (100% event recovery, 0 dropped) + Idempotency", "TESTED + SIMULATED", "/research/experiments"],
    ["4. Mobility & Vertical Handover", "3GPP TS 38.331 Event A3 & 5G Dual-Connectivity (n78+n41/n28): 0% outage, 0 ping-pong", "3GPP_SIMULATED", "/demo"],
    ["5. Connection Density (mMTC)", "120–500 IoT Sensor Grid with Delta Encoding (-72% payload) + MQTT/CSV Ingestion", "TESTED + SIMULATED", "/demo"],
    ["6. Coverage & Concrete Blockage", "3GPP TR 38.901 UMa Ray-Box CT-CORE Shadow Map across VNPT n78, MobiFone n78, Viettel n41/n28", "3GPP_SIMULATED", "/demo"],
    ["7. Occupational Safety & Security", "Real Construction-PPE YOLOv8n ONNX (CC-BY-4.0) + Argon2id/RBAC + Zero Face Recognition", "REAL_CV + TESTED", "/login"],
    ["8. IoT Energy Consumption", "3GPP Rel-17 eDRX/PSM Power Budget (-77.9% mW: 16.9d → 76.4d on 5000 mAh LiFePO4)", "SIMULATED_POWER_MODEL", "/login"],
  ];

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 bg-industrial-grid">
      <div className="mx-auto max-w-6xl px-5 py-12">
        <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-cyan-400 hover:text-cyan-300"><ArrowLeft className="h-4 w-4" /> Back to Home</Link>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Badge status="IMPLEMENTED">REV WIC 2026 • 8/8 5G KPIs</Badge>
          <Badge status="EXPERIMENTAL">Research Framework</Badge>
        </div>
        <h1 className="font-display text-3xl font-bold text-white">Research Framework &amp; REV WIC 2026 Technical Verification</h1>
        <p className="mt-2 text-sm text-slate-400">Every metric explicitly separates <strong>MEASURED / REAL_CV</strong> runs from <strong>3GPP_SIMULATED / SIMULATED</strong> analytical studies. No commercial 5G SLA or slicing availability is assumed on public networks.</p>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Link href="/research/models" className="rounded-xl border border-navy-700 bg-navy-850 p-5 hover:border-cyan-500/60 transition">
            <Activity className="h-5 w-5 text-cyan-400 mb-2" />
            <div className="font-display font-semibold text-white">Model Registry</div>
            <p className="mt-1 text-xs text-slate-400">AI-M1 through AI-M8 statuses, licenses (CC-BY-4.0 / Apache-2.0 / MIT) &amp; honest limits.</p>
          </Link>
          <Link href="/research/datasets" className="rounded-xl border border-navy-700 bg-navy-850 p-5 hover:border-cyan-500/60 transition">
            <Database className="h-5 w-5 text-amber-400 mb-2" />
            <div className="font-display font-semibold text-white">Dataset Registry</div>
            <p className="mt-1 text-xs text-slate-400">Public safety/equipment datasets (SH17, Construction-PPE, COCO, C-MAPSS) &amp; leakage-free splits.</p>
          </Link>
          <Link href="/research/experiments" className="rounded-xl border border-navy-700 bg-navy-850 p-5 hover:border-cyan-500/60 transition">
            <FlaskConical className="h-5 w-5 text-emerald-400 mb-2" />
            <div className="font-display font-semibold text-white">Experiments &amp; MEC Pareto Lab</div>
            <p className="mt-1 text-xs text-slate-400">Live Lyapunov v2 ablation, 20-seed Wilcoxon (p &lt; 0.001), and 5G MEC M/G/1 Pareto frontier.</p>
          </Link>
        </div>

        {/* REV WIC 2026 8/8 Official 5G Technical KPI Verification Scorecard */}
        <Card className="mt-8 border-cyan-500/35 overflow-x-auto">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-base font-bold text-white">REV WIC 2026 — Official 8/8 5G Technical KPI Scorecard</h2>
            </div>
            <Badge status="COMPLETED">revwic.vn/#cong-nghe-5g</Badge>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-navy-700 text-[11px] uppercase text-slate-400">
              <tr><th className="py-2 pr-3">Official 5G KPI</th><th className="py-2 pr-3">Implemented Engineering Evidence</th><th className="py-2 pr-3">Data Provenance</th><th className="py-2">Live Link</th></tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60">
              {revWicKpis.map(([kpi, ev, prov, href]) => (
                <tr key={kpi}>
                  <td className="py-2.5 pr-3 font-medium text-white whitespace-nowrap flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> {kpi}</td>
                  <td className="py-2.5 pr-3 text-slate-300">{ev}</td>
                  <td className="py-2.5 pr-3"><Badge status={prov.includes("MEASURED") || prov.includes("REAL_CV") ? "COMPLETED" : "SIMULATED"}>{prov}</Badge></td>
                  <td className="py-2.5"><Link href={href} className="text-cyan-400 hover:underline whitespace-nowrap">Verify →</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <h2 className="mt-10 mb-4 font-display text-xl font-bold text-white">Research Questions (RQ1–RQ6)</h2>
        <div className="grid gap-3 md:grid-cols-2">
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
