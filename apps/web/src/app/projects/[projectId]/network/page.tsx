"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AreaChart, Area, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Activity, BatteryCharging, Gauge, Navigation, Radio, Signal, Sliders, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, PageHeader } from "@/components/ui/Primitives";
import { apiFetch, getApiBase, getStoredTokens } from "@/lib/api";

export default function ProjectNetworkPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const [bw, setBw] = useState(1.2);
  const [rtt, setRtt] = useState(115);
  const [loss, setLoss] = useState(3.5);
  const [jitter, setJitter] = useState(26);
  const [severity, setSeverity] = useState<"LOW" | "MEDIUM" | "HIGH" | "CRITICAL">("CRITICAL");
  const [scenario, setScenario] = useState<"CRANE_HANDOVER_5G_4G" | "OUTAGE_BLACKOUT">("OUTAGE_BLACKOUT");
  const [probeLabel, setProbeLabel] = useState("REAL_BROWSER_LINK");
  const [probing, setProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<any>(null);
  const [sliceMbps, setSliceMbps] = useState(4.5);
  const [mmtcNodes, setMmtcNodes] = useState(120);
  const [rfBand, setRfBand] = useState("VNPT_N78_3750");
  const [rfElev, setRfElev] = useState(1.8);
  const [iotInterval, setIotInterval] = useState(5);
  const [deltaPct, setDeltaPct] = useState(72);

  const { data: measurements = [] } = useQuery({ queryKey: ["network", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/network`) });
  const { data: imt } = useQuery({ queryKey: ["imt2020", projectId], queryFn: () => apiFetch<any>(`/projects/${projectId}/network/imt2020-matrix`) });
  const { data: trace, refetch: runTrace, isFetching: tracing } = useQuery({
    queryKey: ["trace", projectId, scenario],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/network/simulate-trace?n_slots=120&seed=42&scenario=${scenario}`),
  });
  const { data: ablData } = useQuery({
    queryKey: ["ablation", projectId],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/network/ablation`),
  });
  const { data: rfMap } = useQuery({
    queryKey: ["rf-map", projectId, rfBand, rfElev],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/network/rf-map?band_key=${rfBand}&elevation_m=${rfElev}`),
  });
  const { data: walkHo } = useQuery({
    queryKey: ["handover-walk", projectId],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/network/handover-walk?seed=42`),
  });
  const { data: energy } = useQuery({
    queryKey: ["energy-budget", projectId, iotInterval, deltaPct],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/network/energy-budget?sensor_interval_s=${iotInterval}&delta_suppression_pct=${deltaPct}`),
  });
  const sliceMut = useMutation({
    mutationFn: () =>
      apiFetch<any>(`/projects/${projectId}/network/allocate-slices`, {
        method: "POST",
        body: JSON.stringify({ total_uplink_mbps: sliceMbps, mmtc_sensor_count: mmtcNodes, active_urllc_alerts: 2, urllc_copies: 3, mmtc_delta_encoding: true }),
      }),
  });
  const sigMut = useMutation({
    mutationFn: () => apiFetch<any>(`/projects/${projectId}/network/significance?n_seeds=20&scenario=${scenario}`),
  });

  // REAL Browser-to-Server RTT, Jitter, Loss, Uplink & Downlink Measurement Probe!
  const runRealProbe = async () => {
    setProbing(true);
    setProbeResult(null);
    try {
      const { access } = getStoredTokens();
      const hdrs: Record<string, string> = access ? { Authorization: `Bearer ${access}` } : {};
      const rtts: number[] = [];
      let fails = 0;

      const base = getApiBase();
      // 1. 6 timed ping echoes for real RTT, jitter & loss
      for (let i = 0; i < 6; i++) {
        const t0 = performance.now();
        try {
          const r = await fetch(`${base}/projects/${projectId}/network/probe-ping?size_kb=0&_=${Date.now()}`, { headers: hdrs, cache: "no-store" });
          if (r.ok) rtts.push(performance.now() - t0);
          else fails++;
        } catch {
          fails++;
        }
      }
      const meanRtt = rtts.length ? rtts.reduce((a, b) => a + b, 0) / rtts.length : 500;
      const jit = rtts.length > 1
        ? rtts.slice(1).reduce((acc, v, idx) => acc + Math.abs(v - rtts[idx]), 0) / (rtts.length - 1)
        : 0;
      const lossPct = (fails / 6) * 100;

      // 2. Real 512 KB downlink measurement
      const dlBytes = 512 * 1024;
      const td0 = performance.now();
      const dRes = await fetch(`${base}/projects/${projectId}/network/probe-ping?size_kb=512&_=${Date.now()}`, { headers: hdrs, cache: "no-store" });
      await dRes.arrayBuffer();
      const dlSec = Math.max(0.002, (performance.now() - td0) / 1000);
      const dlMbps = Math.min(2000, (dlBytes * 8) / (dlSec * 1_000_000));

      // 3. Real 512 KB uplink measurement
      const payload = new Uint8Array(dlBytes);
      const tu0 = performance.now();
      await fetch(`${base}/projects/${projectId}/network/probe-upload`, {
        method: "POST",
        headers: { ...hdrs, "Content-Type": "application/octet-stream" },
        body: payload,
      });
      const ulSec = Math.max(0.002, (performance.now() - tu0) / 1000);
      const ulMbps = Math.min(2000, (dlBytes * 8) / (ulSec * 1_000_000));

      // 4. Persist as MEASURED and run live LYAPUNOV_SEMANTIC!
      const saved = await apiFetch<any>(`/projects/${projectId}/network/probe-record`, {
        method: "POST",
        body: JSON.stringify({
          profile: probeLabel,
          rtt_ms: Number(meanRtt.toFixed(2)),
          jitter_ms: Number(jit.toFixed(2)),
          packet_loss_pct: Number(lossPct.toFixed(1)),
          uplink_mbps: Number(ulMbps.toFixed(2)),
          downlink_mbps: Number(dlMbps.toFixed(2)),
        }),
      });
      setProbeResult(saved);
      setBw(Math.min(50, Math.max(0.3, Number(ulMbps.toFixed(1)))));
      setRtt(Math.min(300, Math.max(8, Math.round(meanRtt))));
      qc.invalidateQueries({ queryKey: ["network", projectId] });
    } catch (e: any) {
      setProbeResult({ error: e.message || "Real probe failed." });
    } finally {
      setProbing(false);
    }
  };

  const compareMut = useMutation({
    mutationFn: () =>
      apiFetch<any>(`/projects/${projectId}/network/compare`, {
        method: "POST",
        body: JSON.stringify({
          bandwidth_mbps: bw, rtt_ms: rtt, packet_loss_pct: loss, jitter_ms: jitter,
          event_severity: severity, edge_load_pct: 40, asset_importance: 0.9, twin_state_age_s: 2.0,
        }),
      }),
  });

  const results = compareMut.data?.results || [];
  const mergedTrace = (trace?.curves?.LYAPUNOV_SEMANTIC || []).map((pt: any, i: number) => ({
    slot: pt.slot,
    bw_mbps: pt.bw_mbps,
    aoi_lyap: pt.aoi_ms,
    aoi_fixed: trace?.curves?.FIXED_BITRATE?.[i]?.aoi_ms ?? 0,
    deliv_lyap: pt.delivery_pct,
    deliv_fixed: trace?.curves?.FIXED_BITRATE?.[i]?.delivery_pct ?? 0,
  }));

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="5G Real Link Probe & AI-M6 v2 Lyapunov Lab"
        subtitle="Measure your REAL Wi-Fi / 4G / 5G hotspot link directly (persisted as MEASURED) and benchmark against simulated outage/handover traces."
        badge={<Badge status="ONLINE">MEASURED + SIMULATED</Badge>}
      />

      {/* REAL BROWSER-TO-SERVER 5G/4G/Wi-Fi PROBE */}
      <Card className="mb-6 border-emerald-500/35">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-emerald-400" />
              <h2 className="font-display text-sm font-semibold text-white">Real Live Browser-to-Server Link Probe</h2>
              <Badge status="COMPLETED">MEASURED (REAL LINK)</Badge>
            </div>
            <p className="text-[11px] text-slate-400">Connect your phone 5G hotspot or Wi-Fi and click Measure to persist real RTT, jitter, uplink/downlink Mbps and drive Lyapunov adaptation.</p>
          </div>
          <div className="flex items-center gap-2">
            <select value={probeLabel} onChange={(e) => setProbeLabel(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-xs">
              <option value="REAL_5G_HOTSPOT">REAL_5G_HOTSPOT</option>
              <option value="REAL_4G_LTE">REAL_4G_LTE</option>
              <option value="REAL_WIFI">REAL_WIFI</option>
              <option value="REAL_BROWSER_LINK">REAL_BROWSER_LINK</option>
            </select>
            <Button size="sm" onClick={runRealProbe} disabled={probing}>
              <Activity className="h-3.5 w-3.5" /> {probing ? "Measuring..." : "Run Real Link Probe"}
            </Button>
          </div>
        </div>
        {probeResult && !probeResult.error && (
          <div className="grid gap-3 sm:grid-cols-4 text-xs rounded-lg bg-navy-900 p-3">
            <div><span className="text-slate-400">Real RTT:</span> <strong className="font-mono text-emerald-300">{probeResult.rtt_ms} ms</strong></div>
            <div><span className="text-slate-400">Real Jitter:</span> <strong className="font-mono text-cyan-300">{probeResult.jitter_ms} ms</strong></div>
            <div><span className="text-slate-400">Real Uplink:</span> <strong className="font-mono text-amber-300">{probeResult.uplink_mbps} Mbps</strong></div>
            <div><span className="text-slate-400">Lyapunov Action:</span> <strong className="font-mono text-white">{probeResult.lyapunov_decision.video_bitrate_kbps} kbps / {probeResult.lyapunov_decision.inference_location}</strong></div>
          </div>
        )}
        {probeResult?.error && <div className="text-xs text-red-400">{probeResult.error}</div>}
      </Card>

      {/* Instant 6-Strategy Calculator */}
      <div className="grid gap-5 lg:grid-cols-3 mb-6">
        <Card className="space-y-4">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-white"><Radio className="h-4 w-4 text-cyan-400" /> Strategy Calculator</div>
          <div className="space-y-3 text-xs">
            <label className="block"><div className="flex justify-between"><span>Uplink BW</span><span className="font-mono text-cyan-400">{bw} Mbps</span></div><input type="range" min={0.3} max={50} step={0.1} value={bw} onChange={(e) => setBw(parseFloat(e.target.value))} className="w-full accent-cyan-400" /></label>
            <label className="block"><div className="flex justify-between"><span>RTT</span><span className="font-mono text-amber-400">{rtt} ms</span></div><input type="range" min={8} max={300} step={1} value={rtt} onChange={(e) => setRtt(parseFloat(e.target.value))} className="w-full accent-amber-400" /></label>
            <label className="block"><div className="flex justify-between"><span>Loss</span><span className="font-mono text-red-400">{loss}%</span></div><input type="range" min={0} max={15} step={0.1} value={loss} onChange={(e) => setLoss(parseFloat(e.target.value))} className="w-full accent-red-400" /></label>
            <select value={severity} onChange={(e) => setSeverity(e.target.value as any)} className="w-full rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-xs">
              <option value="LOW">LOW</option><option value="MEDIUM">MEDIUM</option><option value="HIGH">HIGH</option><option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
          <Button className="w-full" onClick={() => compareMut.mutate()} disabled={compareMut.isPending}><Zap className="h-4 w-4" /> Compare 6 Strategies</Button>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-3 font-display text-sm font-semibold text-white">6-Strategy Comparison (Analytical)</h2>
          {results.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">Run a real probe or click <strong>Compare 6 Strategies</strong>.</div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={results.map((r: any) => ({ ...r, delivery_pct: Math.round(r.critical_event_delivery_prob * 100), det_pct: Math.round(r.estimated_detection_retention * 100) }))}>
                  <XAxis dataKey="strategy" stroke="#94a3b8" fontSize={8} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                  <Legend />
                  <Bar dataKey="estimated_bandwidth_saving_pct" name="BW Save %" fill="#06B6D4" />
                  <Bar dataKey="delivery_pct" name="Crit. Deliv. %" fill="#10B981" />
                  <Bar dataKey="det_pct" name="Det. Ret. %" fill="#F59E0B" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* 120-Slot Outage Blackout vs Crane Handover Trace */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button size="sm" variant={scenario === "OUTAGE_BLACKOUT" ? "secondary" : "outline"} onClick={() => setScenario("OUTAGE_BLACKOUT")}>OUTAGE_BLACKOUT (S&F Proof)</Button>
          <Button size="sm" variant={scenario === "CRANE_HANDOVER_5G_4G" ? "primary" : "outline"} onClick={() => setScenario("CRANE_HANDOVER_5G_4G")}>CRANE_HANDOVER_5G_4G</Button>
        </div>
        <Button size="sm" variant="outline" onClick={() => runTrace()} disabled={tracing}>Refresh Trace</Button>
      </div>

      {trace?.summary && (
        <Card className="mb-6 overflow-x-auto">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-white">Trace Summary — {scenario}</h2>
            <Badge status="SIMULATED">SIMULATED</Badge>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-navy-700 text-[11px] uppercase text-slate-400">
              <tr><th className="py-2 pr-3">Strategy</th><th className="py-2 pr-3">Objective</th><th className="py-2 pr-3">BW Save %</th><th className="py-2 pr-3">Event Recovery %</th><th className="py-2 pr-3">Dropped</th><th className="py-2">Mean AoI</th></tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60">
              {trace.summary.map((s: any) => (
                <tr key={s.strategy} className={s.strategy === "LYAPUNOV_SEMANTIC" ? "bg-emerald-500/10" : ""}>
                  <td className="py-2 pr-3 font-mono text-cyan-300">{s.strategy}</td>
                  <td className="py-2 pr-3 font-mono text-amber-300">{s.mean_objective.toFixed(4)}</td>
                  <td className="py-2 pr-3 font-mono">{s.mean_bw_saving_pct}%</td>
                  <td className="py-2 pr-3 font-mono text-emerald-300 font-semibold">{s.event_recovery_rate_pct}%</td>
                  <td className="py-2 pr-3 font-mono text-red-300">{s.events_dropped}</td>
                  <td className="py-2 font-mono">{s.mean_aoi_ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {mergedTrace.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2 mb-6">
          <Card>
            <h2 className="mb-2 font-display text-sm font-semibold text-white">Age of Information (AoI ms)</h2>
            <div className="h-56 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={mergedTrace}><XAxis dataKey="slot" stroke="#94a3b8" fontSize={10} /><YAxis stroke="#94a3b8" fontSize={10} /><Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} /><Legend /><Line type="monotone" dataKey="aoi_fixed" name="FIXED" stroke="#EF4444" dot={false} /><Line type="monotone" dataKey="aoi_lyap" name="LYAPUNOV v2" stroke="#10B981" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></div>
          </Card>
          <Card>
            <h2 className="mb-2 font-display text-sm font-semibold text-white">Critical Event Delivery %</h2>
            <div className="h-56 w-full"><ResponsiveContainer width="100%" height="100%"><AreaChart data={mergedTrace}><XAxis dataKey="slot" stroke="#94a3b8" fontSize={10} /><YAxis domain={[0, 105]} stroke="#94a3b8" fontSize={10} /><Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} /><Legend /><Area type="monotone" dataKey="deliv_fixed" name="FIXED" stroke="#EF4444" fill="#EF4444" fillOpacity={0.14} /><Area type="monotone" dataKey="deliv_lyap" name="LYAPUNOV v2" stroke="#06B6D4" fill="#06B6D4" fillOpacity={0.22} /></AreaChart></ResponsiveContainer></div>
          </Card>
        </div>
      )}

      {measurements.length > 0 && (
        <Card className="mb-6">
          <h2 className="mb-3 font-display text-sm font-semibold text-white">Persisted Measurements (MEASURED vs SIMULATED)</h2>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 text-xs">
            {measurements.slice(0, 8).map((m) => (
              <div key={m.id} className={`rounded-lg border p-3 space-y-1 ${m.mode === "MEASURED" ? "border-emerald-500/50 bg-emerald-500/5" : "border-navy-700 bg-navy-900/70"}`}>
                <div className="flex justify-between gap-1"><span className="font-mono text-cyan-400 truncate">{m.profile}</span><Badge status={m.mode === "MEASURED" ? "COMPLETED" : "SIMULATED"}>{m.mode}</Badge></div>
                <div>RTT: <strong className="font-mono">{m.rtt_ms} ms</strong> • Jitter: <strong className="font-mono">{m.jitter_ms} ms</strong></div>
                <div>UL/DL: <strong className="font-mono">{m.uplink_mbps}/{m.downlink_mbps} Mbps</strong></div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* AI-M6 v3 KKT Multi-Slice 5G Allocator & 20-Seed Wilcoxon Significance */}
      <div className="grid gap-5 lg:grid-cols-2 mb-6">
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display text-sm font-semibold text-white"><Sliders className="h-4 w-4 text-cyan-400" /> AI-M6 v3 KKT 5G Multi-Slice Allocator</div>
            <Button size="sm" onClick={() => sliceMut.mutate()} disabled={sliceMut.isPending}>Solve KKT</Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <label><div className="flex justify-between"><span>Cell Uplink</span><span className="font-mono text-cyan-300">{sliceMbps} Mbps</span></div><input type="range" min={0.6} max={25} step={0.1} value={sliceMbps} onChange={(e) => setSliceMbps(parseFloat(e.target.value))} className="w-full accent-cyan-400" /></label>
            <label><div className="flex justify-between"><span>mMTC Sensors</span><span className="font-mono text-emerald-300">{mmtcNodes} nodes</span></div><input type="range" min={20} max={500} step={10} value={mmtcNodes} onChange={(e) => setMmtcNodes(parseInt(e.target.value, 10))} className="w-full accent-emerald-400" /></label>
          </div>
          {sliceMut.data && (
            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap gap-3 font-mono text-[11px] text-slate-300">
                <span>URLLC: <strong className="text-amber-300">{sliceMut.data.slices.urllc_reserved_kbps} kbps</strong></span>
                <span>mMTC: <strong className="text-emerald-300">{sliceMut.data.slices.mmtc_reserved_kbps} kbps</strong></span>
                <span>eMBB: <strong className="text-cyan-300">{sliceMut.data.slices.embb_allocated_kbps} kbps</strong></span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {sliceMut.data.cameras.map((c: any) => (
                  <div key={c.camera_code} className="rounded bg-navy-900 p-2">
                    <div className="flex justify-between"><span className="font-mono text-cyan-400">{c.camera_code}</span><span className="text-amber-300">w={c.risk_weight}</span></div>
                    <div className="font-semibold text-white">{c.allocated_kbps} kbps</div>
                    <div className="text-[10px] text-slate-400">{c.resolution} @ {c.fps}fps</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card className="space-y-3 overflow-x-auto">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-white">20-Seed Paired Wilcoxon Significance (scipy)</h2>
            <Button size="sm" variant="secondary" onClick={() => sigMut.mutate()} disabled={sigMut.isPending}>{sigMut.isPending ? "Testing 20 seeds..." : "Run 20-Seed Test"}</Button>
          </div>
          {!sigMut.data ? (
            <p className="text-xs text-slate-400">Run 20 paired Gilbert-Elliott seeds to compute exact 95% Student-t CI, Wilcoxon signed-rank p-values, and Cohen&apos;s d effect size (SIMULATED).</p>
          ) : (
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-navy-700 text-slate-400 uppercase">
                <tr><th className="py-1.5 pr-2">Strategy</th><th className="py-1.5 pr-2">Obj (95% CI)</th><th className="py-1.5 pr-2">p-val</th><th className="py-1.5">Sig.</th></tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {sigMut.data.results.map((r: any) => (
                  <tr key={r.strategy} className={r.strategy === "LYAPUNOV_SEMANTIC" ? "bg-emerald-500/10" : ""}>
                    <td className="py-1.5 pr-2 font-mono text-cyan-300">{r.strategy}</td>
                    <td className="py-1.5 pr-2 font-mono">{r.obj_mean.toFixed(4)} ± {r.obj_ci95_half.toFixed(4)}</td>
                    <td className="py-1.5 pr-2 font-mono">{r.wilcoxon_p_vs_lyapunov ?? "—"}</td>
                    <td className="py-1.5 font-mono text-amber-300">{r.significance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      {/* 3GPP TR 38.901 Vietnam Commercial 5G RF Propagation Workbench */}
      {rfMap && (
        <Card className="mb-6 border-cyan-500/30 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Signal className="h-4 w-4 text-cyan-400" />
                <h2 className="font-display text-sm font-semibold text-white">3GPP TR 38.901 Vietnam 5G Spectrum Propagation Workbench</h2>
                <Badge status="SIMULATED">3GPP_SIMULATED</Badge>
              </div>
              <p className="text-[11px] text-slate-400">{rfMap.standard} • Ray-box RC shear-core blockage (<code>CT-CORE</code>) &amp; floor-slab attenuation</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <select value={rfBand} onChange={(e) => setRfBand(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-xs">
                <option value="VNPT_N78_3750">VNPT VinaPhone n78 (3700–3800 MHz)</option>
                <option value="MOBIFONE_N78_3850">MobiFone n78 (3800–3900 MHz)</option>
                <option value="VIETTEL_N41_2550">Viettel n41 (2500–2600 MHz)</option>
                <option value="VIETTEL_N28_700">Viettel Low-Band n28 (700 MHz)</option>
                <option value="LTE_B3_1800">4G LTE Reference B3 (1800 MHz)</option>
              </select>
              <label className="flex items-center gap-2">
                <span className="text-slate-400">UE Height:</span>
                <input type="range" min={1.8} max={22} step={1.0} value={rfElev} onChange={(e) => setRfElev(parseFloat(e.target.value))} className="w-24 accent-cyan-400" />
                <span className="font-mono text-cyan-300 w-10">{rfElev}m</span>
              </label>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="h-56 w-full">
              <div className="mb-1 text-[11px] text-slate-400">Per-UE Uplink Mbps across Vietnam MIC 2024–2025 Auctioned Bands (Crane LOS vs Deep Floor-2 NLOS)</div>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rfMap.vietnam_band_comparison}>
                  <XAxis dataKey="band" stroke="#94a3b8" fontSize={9} />
                  <YAxis stroke="#94a3b8" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                  <Legend />
                  <Bar dataKey="crane_los_ul_mbps" name="Crane LOS Mbps" fill="#06B6D4" />
                  <Bar dataKey="floor2_deep_ul_mbps" name="Floor-2 Deep NLOS Mbps" fill="#F59E0B" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-navy-700 text-slate-400 uppercase">
                  <tr><th className="py-1.5 pr-2">Site Asset</th><th className="py-1.5 pr-2">Path</th><th className="py-1.5 pr-2">SINR</th><th className="py-1.5 pr-2">CQI</th><th className="py-1.5 pr-2">UL Mbps</th><th className="py-1.5">Routing</th></tr>
                </thead>
                <tbody className="divide-y divide-navy-700/60">
                  {rfMap.asset_links.map((al: any) => (
                    <tr key={al.asset_code}>
                      <td className="py-1.5 pr-2 font-mono text-cyan-300">{al.asset_code}</td>
                      <td className="py-1.5 pr-2">{al.nlos ? "NLOS" : "LOS"}</td>
                      <td className="py-1.5 pr-2 font-mono">{al.sinr_db} dB</td>
                      <td className="py-1.5 pr-2 font-mono">{al.cqi}/15</td>
                      <td className="py-1.5 pr-2 font-mono text-emerald-300">{al.ue_uplink_mbps}</td>
                      <td className="py-1.5"><Badge status={al.quality === "EXCELLENT" || al.quality === "GOOD" ? "COMPLETED" : "WARNING"}>{al.quality}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      )}

      {/* 3GPP TS 38.331 5G Mobility Handover & Rel-17 IoT Energy Lab (8/8 REV WIC KPIs) */}
      <div className="grid gap-5 lg:grid-cols-3 mb-6">
        {walkHo && (
          <Card className="lg:col-span-2 space-y-4 border-cyan-500/30">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Navigation className="h-4 w-4 text-cyan-400" />
                  <h2 className="font-display text-sm font-semibold text-white">3GPP TS 38.331 5G Mobility Walk-Test &amp; Dual-Connectivity</h2>
                  <Badge status="SIMULATED">3GPP_SIMULATED</Badge>
                </div>
                <p className="text-[11px] text-slate-400">80-step 3D Saigon Tech Tower route (Gate → West Scaffold → Deep Floor-2 Core → Level 6 → Crane Cab)</p>
              </div>
            </div>

            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={walkHo.proposed_trajectory}>
                  <XAxis dataKey="step" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={10} unit="dB" />
                  <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 11 }} />
                  <Legend />
                  <Line type="monotone" dataKey="n78_sinr_db" name="VNPT n78 (3.75GHz)" stroke="#06B6D4" strokeWidth={1.8} dot={false} />
                  <Line type="monotone" dataKey="n41_sinr_db" name="Viettel n41 (2.55GHz)" stroke="#F59E0B" strokeWidth={1.6} dot={false} />
                  <Line type="monotone" dataKey="n28_sinr_db" name="Viettel n28 (700MHz)" stroke="#10B981" strokeWidth={1.6} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-navy-700 text-slate-400 uppercase">
                  <tr><th className="py-1.5 pr-2">Mobility Strategy</th><th className="py-1.5 pr-2">Mean UL</th><th className="py-1.5 pr-2">Mean AoI</th><th className="py-1.5 pr-2">HO / Ping-Pong</th><th className="py-1.5">Outage</th></tr>
                </thead>
                <tbody className="divide-y divide-navy-700/60">
                  {walkHo.summary.map((s: any) => (
                    <tr key={s.strategy} className={s.strategy === "PROPOSED_5G_DC_LYAPUNOV" ? "bg-emerald-500/10" : ""}>
                      <td className="py-1.5 pr-2 font-mono text-cyan-300">{s.strategy}</td>
                      <td className="py-1.5 pr-2 font-mono text-emerald-300">{s.mean_ul_mbps} Mbps</td>
                      <td className="py-1.5 pr-2 font-mono">{s.mean_aoi_ms} ms</td>
                      <td className="py-1.5 pr-2 font-mono">{s.handovers} / <span className={s.ping_pong_count > 0 ? "text-red-400" : "text-emerald-300"}>{s.ping_pong_count}</span></td>
                      <td className="py-1.5 font-mono">{s.outage_pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {energy && (
          <Card className="space-y-4 border-emerald-500/30">
            <div>
              <div className="flex items-center gap-2">
                <BatteryCharging className="h-4 w-4 text-emerald-400" />
                <h2 className="font-display text-sm font-semibold text-white">3GPP Rel-17 IoT Energy Budget</h2>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400">5000 mAh / 3.7 V sensor node ({energy.data_mode})</p>
            </div>
            <div className="space-y-2.5 text-xs">
              <label className="block"><div className="flex justify-between"><span>Telemetry Interval</span><span className="font-mono text-cyan-300">{iotInterval}s</span></div><input type="range" min={1} max={30} step={1} value={iotInterval} onChange={(e) => setIotInterval(parseInt(e.target.value, 10))} className="w-full accent-cyan-400" /></label>
              <label className="block"><div className="flex justify-between"><span>AI-M6 Delta Suppression</span><span className="font-mono text-emerald-300">-{deltaPct}%</span></div><input type="range" min={0} max={90} step={2} value={deltaPct} onChange={(e) => setDeltaPct(parseInt(e.target.value, 10))} className="w-full accent-emerald-400" /></label>
            </div>
            <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 text-center">
              <div className="text-[10px] uppercase tracking-wider text-emerald-300">Power Saving vs Fixed Periodic MQTT</div>
              <div className="font-display text-2xl font-bold text-white">-{energy.power_saving_vs_fixed_pct}%</div>
            </div>
            <div className="space-y-2 text-[11px]">
              {energy.modes.map((m: any) => (
                <div key={m.mode} className={`rounded-lg border p-2.5 ${m.mode === "AI_M6_DELTA_EDRX_PSM" ? "border-emerald-500/45 bg-emerald-500/10" : "border-navy-700 bg-navy-900/70"}`}>
                  <div className="font-medium text-white">{m.label}</div>
                  <div className="mt-1 flex justify-between font-mono text-slate-300">
                    <span>{m.avg_power_mw} mW</span>
                    <strong className={m.mode === "AI_M6_DELTA_EDRX_PSM" ? "text-emerald-300" : "text-slate-200"}>{m.battery_life_days} days</strong>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      {ablData?.ablation && imt && (
        <Card className="overflow-x-auto">
          <h2 className="mb-2 font-display text-sm font-semibold text-white">IMT-2020 Pillars & Reference Justification</h2>
          <div className="grid gap-3 md:grid-cols-3 text-xs">
            {imt.pillars.map((p: any) => (
              <div key={p.pillar} className="rounded-lg border border-navy-700 bg-navy-900/70 p-3">
                <div className="font-semibold text-cyan-300">{p.pillar}</div>
                <p className="mt-1 text-slate-400">{p.use_case}</p>
                <div className="mt-2 font-mono text-[11px] text-amber-300">{p.target_kpi}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </AppShell>
  );
}
