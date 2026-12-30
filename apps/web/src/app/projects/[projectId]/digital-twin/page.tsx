"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, ShieldAlert, Eye, Ruler, Radio, Camera } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, EmptyState } from "@/components/ui/Primitives";
import { apiFetch, getStoredTokens, WS_BASE } from "@/lib/api";
import { CAMERA_PRESETS, type TwinMarker } from "@/components/twin/ConstructionTwinScene";

const ConstructionTwinScene = dynamic(
  () => import("@/components/twin/ConstructionTwinScene").then((m) => m.ConstructionTwinScene),
  { ssr: false }
);

export default function ProjectDigitalTwinPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const [selectedCode, setSelectedCode] = useState<string | null>("CT-CRANE-01");
  const [exploded, setExploded] = useState(0);
  const [isolatedFloor, setIsolatedFloor] = useState<number | null>(null);
  const [showZones, setShowZones] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [show5gLinks, setShow5gLinks] = useState(true);
  const [heatmap, setHeatmap] = useState(false);
  const [preset, setPreset] = useState<string | null>("overview");
  const [measureMode, setMeasureMode] = useState(false);
  const [measuredM, setMeasuredM] = useState<number | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const { data: twin, isLoading, error } = useQuery({
    queryKey: ["twin", projectId],
    queryFn: () => apiFetch<any>(`/projects/${projectId}/digital-twin`),
    refetchInterval: 15_000,
  });

  // Authenticated project-scoped WebSocket live sync
  useEffect(() => {
    const { access } = getStoredTokens();
    if (!access || !projectId) return;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${WS_BASE}/projects/${projectId}?token=${encodeURIComponent(access)}`);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => setWsConnected(false);
      ws.onmessage = () => {
        qc.invalidateQueries({ queryKey: ["twin", projectId] });
      };
    } catch {
      setWsConnected(false);
    }
    return () => {
      ws?.close();
    };
  }, [projectId, qc]);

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

  const selectedAsset = (twin?.assets || []).find((a: any) => a.asset_code === selectedCode);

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
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl font-bold text-white">3D Digital Twin Command Center</h1>
                <Badge status={wsConnected ? "ONLINE" : "OFFLINE"}>
                  <Radio className="h-3 w-3" /> {wsConnected ? "WS LIVE" : "WS POLLING"}
                </Badge>
                <Badge status="SIMULATED">SIMULATED STREAM</Badge>
              </div>
              <p className="text-xs text-slate-400">{twin.project.name} • Click any GLB asset node to inspect live fusion state & freshness</p>
            </div>
          </div>

          <div className="relative h-[68vh] min-h-[520px] overflow-hidden rounded-2xl border border-navy-700 bg-navy-950">
            <ConstructionTwinScene
              mode="interactive"
              assets={twin.assets}
              markers={markers}
              selectedAssetCode={selectedCode}
              onSelectAsset={setSelectedCode}
              exploded={exploded}
              isolatedFloor={isolatedFloor}
              showZones={showZones}
              showMarkers={showMarkers}
              show5gLinks={show5gLinks}
              heatmap={heatmap}
              measureMode={measureMode}
              onMeasureResult={setMeasuredM}
              cameraPreset={preset}
            />

            {/* Bottom Camera Preset Bar */}
            <div className="absolute bottom-3 left-3 hidden md:flex items-center gap-1 rounded-xl glass-panel px-2 py-1.5 text-[10px]">
              <Camera className="h-3.5 w-3.5 text-cyan-400 mx-1" />
              {CAMERA_PRESETS.map((cp) => (
                <button key={cp.id} onClick={() => setPreset(cp.id)} className={`rounded px-2 py-1 ${preset === cp.id ? "bg-cyan-500 text-navy-950 font-bold" : "text-slate-300 hover:bg-navy-800"}`}>
                  {cp.label}
                </button>
              ))}
            </div>

            {/* Floating Left Controls */}
            <div className="absolute left-3 top-3 w-56 space-y-2.5 rounded-xl glass-panel p-3 text-xs">
              <div className="flex items-center gap-1.5 font-display font-semibold text-white"><Layers className="h-3.5 w-3.5 text-cyan-400" /> View Controls</div>
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-300"><span>Explode Floors</span><span className="font-mono text-cyan-400">{Math.round(exploded * 100)}%</span></div>
                <input type="range" min={0} max={1} step={0.05} value={exploded} onChange={(e) => setExploded(parseFloat(e.target.value))} className="w-full accent-cyan-400" />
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
                <Button size="sm" className="col-span-2" variant={measureMode ? "primary" : "outline"} onClick={() => setMeasureMode((v) => !v)}><Ruler className="h-3 w-3" /> Measure Distance</Button>
              </div>
              {measureMode && <div className="text-[11px] text-cyan-300">{measuredM !== null ? `${measuredM} m` : "Click 2 points"}</div>}
            </div>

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
                  <div className="flex justify-between"><span className="text-slate-400">State Ver.</span><span className="font-mono">v{selectedAsset.state.version}</span></div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
