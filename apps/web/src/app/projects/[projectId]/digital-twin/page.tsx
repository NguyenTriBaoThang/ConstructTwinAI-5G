"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, Camera, Eye, Layers, Moon, Navigation, PanelLeftClose, PanelLeftOpen, Radio, Ruler, Scissors, Search, ShieldAlert, Signal, Sun, Sunset, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, EmptyState } from "@/components/ui/Primitives";
import { apiFetch, getStoredTokens, getWsBase } from "@/lib/api";
import { CAMERA_PRESETS, TIMELINE_PHASES, type TwinMarker } from "@/components/twin/ConstructionTwinScene";

const ConstructionTwinScene = dynamic(
  () => import("@/components/twin/ConstructionTwinScene").then((m) => m.ConstructionTwinScene),
  { ssr: false }
);

const VN_BANDS = [
  { key: "VNPT_N78_3750", short: "VNPT n78 (3.75 GHz)" },
  { key: "MOBIFONE_N78_3850", short: "MobiFone n78 (3.85 GHz)" },
  { key: "VIETTEL_N41_2550", short: "Viettel n41 (2.55 GHz)" },
  { key: "VIETTEL_N28_700", short: "Viettel n28 (700 MHz)" },
  { key: "LTE_B3_1800", short: "4G LTE B3 (1.8 GHz)" },
];

interface WsFeedItem {
  id: string;
  type: string;
  detail: string;
  ts: string;
  syncMs?: number;
}

export default function ProjectDigitalTwinPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const [selectedCode, setSelectedCode] = useState<string | null>("CT-CRANE-01");
  const [searchQ, setSearchQ] = useState("");
  const [exploded, setExploded] = useState(0);
  const [isolatedFloor, setIsolatedFloor] = useState<number | null>(null);
  const [timelineMonth, setTimelineMonth] = useState(6);
  const [sectionCut, setSectionCut] = useState<number | null>(null);
  const [showZones, setShowZones] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [show5gLinks, setShow5gLinks] = useState(true);
  const [showRfHeatmap, setShowRfHeatmap] = useState(false);
  const [rfBand, setRfBand] = useState("VNPT_N78_3750");
  const [showWalkTest, setShowWalkTest] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [heatmap, setHeatmap] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState<"day" | "dusk" | "night">("dusk");
  const [preset, setPreset] = useState<string | null>("overview");
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [measureMode, setMeasureMode] = useState(false);
  const [measuredM, setMeasuredM] = useState<number | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastSyncMs, setLastSyncMs] = useState<number | null>(null);
  const [feed, setFeed] = useState<WsFeedItem[]>([]);
  const [injecting, setInjecting] = useState(false);
  const [injectMsg, setInjectMsg] = useState("");
  const pendingSentRef = useRef<{ trace: string; start: number } | null>(null);

  const { data: twin, isLoading, error } = useQuery({
    queryKey: ["twin", projectId],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/digital-twin`),
    refetchInterval: 15_000,
  });

  const { data: rfData } = useQuery({
    queryKey: ["twin-rf", projectId, rfBand],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/network/rf-map?band_key=${rfBand}&elevation_m=1.8`),
    enabled: showRfHeatmap && Boolean(projectId),
  });

  const { data: walkData } = useQuery({
    queryKey: ["twin-walk", projectId],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/network/handover-walk?seed=42`),
    enabled: showWalkTest && Boolean(projectId),
  });

  // Auto-reconnecting project-scoped WebSocket with REAL round-trip sync latency tracking
  useEffect(() => {
    if (!projectId) return;
    let ws: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const connect = () => {
      const { access } = getStoredTokens();
      if (!access || disposed) return;
      try {
        ws = new WebSocket(`${getWsBase()}/projects/${projectId}?token=${encodeURIComponent(access)}`);
        ws.onopen = () => setWsConnected(true);
        ws.onclose = () => {
          setWsConnected(false);
          if (!disposed) {
            retryTimer = setTimeout(connect, 3500);
          }
        };
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            if (msg.type === "CONNECTED") return;
            let syncMs: number | undefined;
            const pending = pendingSentRef.current;
            if (pending && msg.type === "ASSET_STATE_UPDATED" && msg.trace_id === pending.trace) {
              syncMs = Number((performance.now() - pending.start).toFixed(1));
              setLastSyncMs(syncMs);
              pendingSentRef.current = null;
            }
            setFeed((prev) => [
              {
                id: `${Date.now()}-${Math.random()}`,
                type: msg.type || "EVENT",
                detail: msg.asset_code ? `${msg.asset_code} → ${msg.status || msg.actual_pct + "%"}` : (msg.incident_type || "State updated"),
                ts: new Date().toLocaleTimeString(),
                syncMs,
              },
              ...prev.slice(0, 5),
            ]);
            qc.invalidateQueries({ queryKey: ["twin", projectId] });
          } catch {
            /* ignore ping/pong */
          }
        };
      } catch {
        setWsConnected(false);
      }
    };
    connect();

    return () => {
      disposed = true;
      pendingSentRef.current = null;
      if (retryTimer) clearTimeout(retryTimer);
      ws?.close();
    };
  }, [projectId, qc]);

  const triggerLiveSyncDemo = async (deviceCode: string, assetCode: string, spike: boolean) => {
    setInjecting(true);
    setInjectMsg("");
    setLastSyncMs(null);
    const trace = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
    pendingSentRef.current = { trace, start: performance.now() };
    try {
      const res = await apiFetch<any>(`/projects/${projectId}/telemetry`, {
        method: "POST",
        body: JSON.stringify({
          device_code: deviceCode,
          trace_id: trace,
          idempotency_key: `twin-hud:${trace}`,
          temperature_c: spike ? 72.4 : 36.8,
          vibration_mms: spike ? 9.8 : 2.1,
          current_a: spike ? 32.5 : 18.2,
          voltage_v: 380.1,
          data_source: "SIMULATED",
        }),
      });
      if (!res.applied) {
        pendingSentRef.current = null;
        setInjectMsg("The simulated observation was superseded. The asset state did not change.");
        return;
      }
      setSelectedCode(assetCode);
      setInjectMsg(`SIMULATED · ${assetCode} → ${res.fused_status}`);
      qc.invalidateQueries({ queryKey: ["twin", projectId] });
    } catch (e: any) {
      pendingSentRef.current = null;
      setInjectMsg(e.message || "Requires telemetry:ingest role (Admin / IoT Tech).");
    } finally {
      setInjecting(false);
    }
  };

  const markers: TwinMarker[] = useMemo(() => {
    if (!twin) return [];
    const list: TwinMarker[] = [];
    for (const c of twin.cameras || []) {
      list.push({ id: c.id, label: c.code, position: [c.position.x, c.position.y, c.position.z], kind: "camera", status: c.status });
    }
    for (const a of twin.assets || []) {
      if (["WARNING", "CRITICAL"].includes(a.status)) {
        list.push({ id: `alert-${a.id}`, label: `${a.asset_code} (${a.status})`, position: [a.position.x, a.position.y + 3.2, a.position.z], kind: "alert", status: a.status });
      }
    }
    return list;
  }, [twin]);

  const filteredAssets = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q || !twin?.assets) return [];
    return twin.assets.filter((a: any) => a.asset_code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)).slice(0, 6);
  }, [searchQ, twin]);

  const selectedAsset = (twin?.assets || []).find((a: any) => a.asset_code === selectedCode);
  const demoExcavator = twin?.assets?.find((a: any) => a.asset_code === "CT-EXC-01");
  const hasDemoDevice = demoExcavator && twin.devices?.some((d: any) =>
    d.code === "DEV-EXC-01" && d.asset_id === demoExcavator.id && d.data_source === "SIMULATED");
  const phaseInfo = TIMELINE_PHASES.find((p) => p.month === timelineMonth) || TIMELINE_PHASES[5];

  return (
    <AppShell projectId={projectId}>
      {isLoading ? (
        <EmptyState message="Loading live Digital Twin snapshot..." />
      ) : error ? (
        <EmptyState message={(error as Error).message} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl font-bold text-white">3D Digital Twin Command Center</h1>
                <Badge status={wsConnected ? "ONLINE" : "OFFLINE"}>
                  <Radio className="h-3 w-3" /> {wsConnected ? "WS LIVE" : "RECONNECTING"}
                </Badge>
                {lastSyncMs !== null && (
                  <Badge status="COMPLETED">MEASURED SYNC: {lastSyncMs} ms</Badge>
                )}
              </div>
              <p className="text-xs text-slate-400">{twin.project.name} • 4D Timeline, 3GPP 5G RF Coverage & Live WebSocket Asset Fusion</p>
            </div>

            {hasDemoDevice && <div className="flex flex-wrap items-center gap-2">
              <Badge status="SIMULATED">SIMULATED</Badge>
              <Button size="sm" variant="danger" disabled={injecting} onClick={() => triggerLiveSyncDemo("DEV-EXC-01", "CT-EXC-01", true)}>
                <Zap className="h-3.5 w-3.5" /> Trigger Excavator CRITICAL
              </Button>
              <Button size="sm" variant="outline" disabled={injecting} onClick={() => triggerLiveSyncDemo("DEV-EXC-01", "CT-EXC-01", false)}>
                Reset Excavator Normal
              </Button>
            </div>}
          </div>

          {injectMsg && (
            <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">{injectMsg}</div>
          )}

          <div className="relative h-[72vh] min-h-[560px] overflow-hidden rounded-2xl border border-navy-700 bg-navy-950">
            <ConstructionTwinScene
              mode="interactive"
              assets={twin.assets}
              markers={markers}
              selectedAssetCode={selectedCode}
              onSelectAsset={setSelectedCode}
              exploded={exploded}
              isolatedFloor={isolatedFloor}
              timelineMonth={timelineMonth}
              sectionCutY={sectionCut}
              showZones={showZones}
              showMarkers={showMarkers}
              show5gLinks={show5gLinks}
              showRfHeatmap={showRfHeatmap}
              rfCells={rfData?.cells || []}
              showWalkTest={showWalkTest}
              walkPoints={walkData?.proposed_trajectory || []}
              heatmap={heatmap}
              timeOfDay={timeOfDay}
              measureMode={measureMode}
              onMeasureResult={setMeasuredM}
              cameraPreset={preset}
              presetTrigger={presetTrigger}
            />

            {/* Top-Right Asset Search + Live WS Event Feed */}
            <div className="absolute right-3 top-3 w-64 space-y-2 text-xs">
              <div className="relative rounded-xl glass-panel p-2">
                <Search className="absolute left-4 top-4 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search asset (CT-FL6, CRANE...)"
                  className="w-full rounded-lg bg-navy-900/90 pl-8 pr-2 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-400"
                />
                {filteredAssets.length > 0 && (
                  <div className="mt-1.5 space-y-1">
                    {filteredAssets.map((a: any) => (
                      <button
                        key={a.id}
                        onClick={() => { setSelectedCode(a.asset_code); setSearchQ(""); }}
                        className="flex w-full items-center justify-between rounded px-2 py-1 text-left hover:bg-navy-800"
                      >
                        <span className="font-mono text-cyan-300">{a.asset_code}</span>
                        <Badge status={a.status}>{a.status}</Badge>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {feed.length > 0 && (
                <div className="rounded-xl glass-panel p-2.5 space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">Live WebSocket Events</div>
                  {feed.map((f) => (
                    <div key={f.id} className="rounded bg-navy-900/80 px-2 py-1 text-[10px]">
                      <div className="flex justify-between text-cyan-300">
                        <span>{f.type}</span>
                        <span className="text-slate-500">{f.syncMs !== undefined ? `${f.syncMs}ms` : f.ts}</span>
                      </div>
                      <div className="text-slate-300 truncate">{f.detail}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Camera Preset Bar */}
            <div className="absolute bottom-3 left-3 hidden md:flex items-center gap-1 rounded-xl glass-panel px-2 py-1.5 text-[10px]">
              <Camera className="h-3.5 w-3.5 text-cyan-400 mx-1" />
              {CAMERA_PRESETS.map((cp) => (
                <button
                  key={cp.id}
                  onClick={() => { setPreset(cp.id); setPresetTrigger((n) => n + 1); }}
                  className={`rounded px-2 py-1 ${preset === cp.id ? "bg-cyan-500 text-navy-950 font-bold" : "text-slate-300 hover:bg-navy-800"}`}
                >
                  {cp.label}
                </button>
              ))}
            </div>

            {/* Floating Left Controls (Collapsible) */}
            {!controlsOpen ? (
              <button
                onClick={() => setControlsOpen(true)}
                className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-xl glass-panel px-3 py-2 text-xs font-medium text-cyan-300"
              >
                <PanelLeftOpen className="h-3.5 w-3.5" /> View Controls
              </button>
            ) : (
            <div className="absolute left-3 top-3 w-56 max-h-[calc(100%-4.5rem)] overflow-y-auto space-y-2.5 rounded-xl glass-panel p-3 text-xs">
              <div className="flex items-center justify-between font-display font-semibold text-white">
                <span className="inline-flex items-center gap-1.5"><Layers className="h-3.5 w-3.5 text-cyan-400" /> View Controls</span>
                <button onClick={() => setControlsOpen(false)} aria-label="Collapse view controls" className="text-slate-400 hover:text-white"><PanelLeftClose className="h-3.5 w-3.5" /></button>
              </div>

              <div className="rounded-lg border border-emerald-500/25 bg-navy-900/70 p-2">
                <div className="mb-0.5 flex justify-between text-[11px] text-slate-200">
                  <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3 text-emerald-400" /> 4D Phase</span>
                  <span className="font-mono text-emerald-300">M{timelineMonth}/6</span>
                </div>
                <input type="range" min={1} max={6} step={1} value={timelineMonth} onChange={(e) => setTimelineMonth(parseInt(e.target.value, 10))} className="w-full accent-emerald-400" />
                <div className="text-[10px] text-slate-400 truncate">{phaseInfo.label}</div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-300"><span>Explode Floors</span><span className="font-mono text-cyan-400">{Math.round(exploded * 100)}%</span></div>
                <input type="range" min={0} max={1} step={0.05} value={exploded} onChange={(e) => setExploded(parseFloat(e.target.value))} className="w-full accent-cyan-400" />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-300">
                  <span className="inline-flex items-center gap-1"><Scissors className="h-3 w-3 text-amber-400" /> Section Cut</span>
                  <span className="font-mono text-amber-400">{sectionCut === null ? "OFF" : `${sectionCut} m`}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={28}
                  step={1}
                  value={sectionCut ?? 28}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setSectionCut(v >= 28 ? null : v);
                  }}
                  className="w-full accent-amber-400"
                />
              </div>
              <div className="grid grid-cols-4 gap-1">
                <button onClick={() => setIsolatedFloor(null)} className={`rounded py-1 text-[10px] ${isolatedFloor === null ? "bg-cyan-500 text-navy-950 font-bold" : "bg-navy-800 text-slate-300"}`}>All</button>
                {[1, 2, 3, 4, 5, 6].map((lv) => (
                  <button key={lv} onClick={() => setIsolatedFloor(lv)} className={`rounded py-1 text-[10px] ${isolatedFloor === lv ? "bg-amber-500 text-navy-950 font-bold" : "bg-navy-800 text-slate-300"}`}>L{lv}</button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1">
                <Button size="sm" variant={showZones ? "primary" : "outline"} onClick={() => setShowZones((v) => !v)}><ShieldAlert className="h-3 w-3" /> Zones</Button>
                <Button size="sm" variant={show5gLinks ? "primary" : "outline"} onClick={() => setShow5gLinks((v) => !v)}><Radio className="h-3 w-3" /> 5G Arcs</Button>
                <Button size="sm" variant={showMarkers ? "primary" : "outline"} onClick={() => setShowMarkers((v) => !v)}><Eye className="h-3 w-3" /> Pins</Button>
                <Button size="sm" variant={heatmap ? "secondary" : "outline"} onClick={() => setHeatmap((v) => !v)}>Heat</Button>
                <Button size="sm" variant={showRfHeatmap ? "secondary" : "outline"} onClick={() => setShowRfHeatmap((v) => !v)}><Signal className="h-3 w-3" /> 3GPP RF</Button>
                <Button size="sm" variant={showWalkTest ? "primary" : "outline"} onClick={() => setShowWalkTest((v) => !v)}><Navigation className="h-3 w-3" /> Walk 5G</Button>
                <Button size="sm" className="col-span-2" variant={measureMode ? "primary" : "outline"} onClick={() => setMeasureMode((v) => !v)}><Ruler className="h-3 w-3" /> Measure Distance</Button>
              </div>
              {showRfHeatmap && (
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2 space-y-1">
                  <select value={rfBand} onChange={(e) => setRfBand(e.target.value)} className="w-full rounded border border-navy-700 bg-navy-950 px-1.5 py-1 text-[10px] text-white">
                    {VN_BANDS.map((b) => <option key={b.key} value={b.key}>{b.short}</option>)}
                  </select>
                  {rfData?.summary && (
                    <div className="font-mono text-[10px] text-slate-300">
                      Mean {rfData.summary.mean_sinr_db} dB • Min {rfData.summary.min_sinr_db} dB
                    </div>
                  )}
                </div>
              )}
              {measureMode && <div className="text-[11px] text-cyan-300">{measuredM !== null ? `${measuredM} m` : "Click 2 points"}</div>}
              <div className="flex gap-1">
                <button onClick={() => setTimeOfDay("day")} className={`flex-1 rounded py-1 flex items-center justify-center ${timeOfDay === "day" ? "bg-amber-500/30 text-amber-300" : "bg-navy-800 text-slate-400"}`}><Sun className="h-3.5 w-3.5" /></button>
                <button onClick={() => setTimeOfDay("dusk")} className={`flex-1 rounded py-1 flex items-center justify-center ${timeOfDay === "dusk" ? "bg-cyan-500/30 text-cyan-300" : "bg-navy-800 text-slate-400"}`}><Sunset className="h-3.5 w-3.5" /></button>
                <button onClick={() => setTimeOfDay("night")} className={`flex-1 rounded py-1 flex items-center justify-center ${timeOfDay === "night" ? "bg-indigo-500/30 text-indigo-300" : "bg-navy-800 text-slate-400"}`}><Moon className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            )}

            {/* Selected Asset Live State Inspector */}
            {selectedAsset && (
              <div className="absolute bottom-3 right-3 w-72 rounded-xl glass-panel p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] text-cyan-400">{selectedAsset.asset_code}</div>
                    <div className="font-display text-sm font-semibold text-white">{selectedAsset.name}</div>
                  </div>
                  <Badge status={selectedAsset.status}>{selectedAsset.status}</Badge>
                </div>
                <div className="mt-2.5 space-y-1 text-slate-300">
                  <div className="flex justify-between"><span className="text-slate-400">Source</span><span>{selectedAsset.state.source}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Quality Flag</span><Badge status={selectedAsset.state.quality_flag}>{selectedAsset.state.quality_flag}</Badge></div>
                  <div className="flex justify-between"><span className="text-slate-400">Freshness</span><span className={selectedAsset.state.is_stale ? "text-amber-400" : "text-emerald-400"}>{selectedAsset.state.is_stale ? "STALE" : "FRESH"} ({selectedAsset.state.age_seconds}s)</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Completion</span><span className="font-mono">{selectedAsset.completion_pct}%</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">State Ver.</span><span className="font-mono">#{selectedAsset.state.version}</span></div>
                </div>
              </div>
            )}
          </div>

          {/* Live Asset Dependency & Relationship Graph (M02) */}
          {twin.relationships?.length > 0 && (
            <div className="rounded-xl border border-navy-700 bg-navy-850/90 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-white">Live Digital Twin Asset Relationship Graph</h2>
                <span className="text-[11px] text-slate-400">Click any asset badge to focus in 3D</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                {twin.relationships.map((rel: any, idx: number) => {
                  const src = (twin.assets || []).find((a: any) => a.id === rel.source_asset_id);
                  const tgt = (twin.assets || []).find((a: any) => a.id === rel.target_asset_id);
                  if (!src || !tgt) return null;
                  return (
                    <div key={idx} className="flex items-center justify-between gap-2 rounded-lg border border-navy-700 bg-navy-900/80 px-3 py-2">
                      <button onClick={() => setSelectedCode(src.asset_code)} className="font-mono text-cyan-300 hover:underline">{src.asset_code}</button>
                      <span className="rounded bg-navy-800 px-1.5 py-0.5 font-mono text-[9px] text-amber-300">{rel.relation_type}</span>
                      <button onClick={() => setSelectedCode(tgt.asset_code)} className="font-mono text-emerald-300 hover:underline">{tgt.asset_code}</button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
