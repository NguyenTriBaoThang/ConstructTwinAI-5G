"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Eye, Layers, Moon, Radio, Ruler, Scissors, ShieldAlert, Sun, Sunset, Upload } from "lucide-react";
import { CAMERA_PRESETS, type TwinAssetInfo, type TwinMarker } from "@/components/twin/ConstructionTwinScene";
import { Badge, Button } from "@/components/ui/Primitives";

const ConstructionTwinScene = dynamic(
  () => import("@/components/twin/ConstructionTwinScene").then((m) => m.ConstructionTwinScene),
  { ssr: false }
);

const DEMO_ASSETS: TwinAssetInfo[] = [
  { asset_code: "CT-FOUND", name: "Raft Foundation & Grade Beams", status: "COMPLETED", completion_pct: 100, category: "STRUCTURE" },
  { asset_code: "CT-CORE", name: "Central RC Elevator Core", status: "UNDER_CONSTRUCTION", completion_pct: 92, category: "STRUCTURE" },
  { asset_code: "CT-FL1", name: "Level 1 — Lobby & Curtain Wall", status: "COMPLETED", completion_pct: 100, category: "FLOOR" },
  { asset_code: "CT-FL2", name: "Level 2 — Office Plate & MEP", status: "COMPLETED", completion_pct: 100, category: "FLOOR" },
  { asset_code: "CT-FL3", name: "Level 3 — Office Plate & Facade", status: "COMPLETED", completion_pct: 96, category: "FLOOR" },
  { asset_code: "CT-FL4", name: "Level 4 — Partial Facade", status: "UNDER_CONSTRUCTION", completion_pct: 74, category: "FLOOR" },
  { asset_code: "CT-FL5", name: "Level 5 — Structural Slab", status: "DELAYED", completion_pct: 58, category: "FLOOR" },
  { asset_code: "CT-FL6", name: "Level 6 — Active Deck & Rebar", status: "DELAYED", completion_pct: 34, category: "FLOOR" },
  { asset_code: "CT-MEP-ROOF", name: "Rooftop Chiller & 5G CPE Mast", status: "PLANNED", completion_pct: 20, category: "MEP" },
  { asset_code: "CT-SCAF-W", name: "West Facade Scaffolding", status: "WARNING", completion_pct: 85, category: "SCAFFOLDING" },
  { asset_code: "CT-CRANE-01", name: "Tower Crane TC-6015", status: "NORMAL", completion_pct: 100, category: "CRANE" },
  { asset_code: "CT-EXC-01", name: "Hydraulic Excavator PC-200", status: "WARNING", completion_pct: 100, category: "EXCAVATOR" },
  { asset_code: "CT-TRUCK-01", name: "Heavy Dump Truck HD-15T", status: "NORMAL", completion_pct: 100, category: "VEHICLE" },
  { asset_code: "CT-OFFICE-01", name: "2-Story Site Command Office", status: "NORMAL", completion_pct: 100, category: "OFFICE" },
  { asset_code: "CT-ELEC-01", name: "Main Electrical Panel & Generator", status: "NORMAL", completion_pct: 100, category: "ELECTRICAL" },
];

const DEMO_MARKERS: TwinMarker[] = [
  { id: "m1", label: "DEV-CRANE-01 (SIM)", position: [-16.5, 34.5, -11.5], kind: "sensor", status: "ONLINE" },
  { id: "m2", label: "DEV-EXC-01 VIBRATION WARN", position: [35.5, 4.8, 7.5], kind: "alert", status: "WARNING" },
  { id: "m3", label: "CAM-GATE-01", position: [6.0, 7.5, 25.5], kind: "camera", status: "ONLINE" },
  { id: "m4", label: "CAM-FL6-01", position: [10.5, 23.0, 6.2], kind: "camera", status: "ONLINE" },
  { id: "m5", label: "DEV-SCAF-W1", position: [-14.0, 12.0, 2.0], kind: "sensor", status: "ONLINE" },
];

export default function PublicDemoPage() {
  const [selected, setSelected] = useState<string | null>("CT-CRANE-01");
  const [exploded, setExploded] = useState(0);
  const [isolatedFloor, setIsolatedFloor] = useState<number | null>(null);
  const [showZones, setShowZones] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [show5gLinks, setShow5gLinks] = useState(true);
  const [heatmap, setHeatmap] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState<"day" | "dusk" | "night">("dusk");
  const [measureMode, setMeasureMode] = useState(false);
  const [measuredM, setMeasuredM] = useState<number | null>(null);
  const [preset, setPreset] = useState<string | null>("overview");
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [sectionCut, setSectionCut] = useState<number | null>(null);
  const [extraUrl, setExtraUrl] = useState<string | null>(null);
  const extraUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (extraUrlRef.current) URL.revokeObjectURL(extraUrlRef.current);
    };
  }, []);

  const selectedInfo = DEMO_ASSETS.find((a) => a.asset_code === selected);

  const handleImportGlb = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (extraUrlRef.current) URL.revokeObjectURL(extraUrlRef.current);
    const url = URL.createObjectURL(file);
    extraUrlRef.current = url;
    setExtraUrl(url);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-navy-950 text-slate-100">
      <ConstructionTwinScene
        mode="interactive"
        assets={DEMO_ASSETS}
        markers={DEMO_MARKERS}
        selectedAssetCode={selected}
        onSelectAsset={setSelected}
        exploded={exploded}
        isolatedFloor={isolatedFloor}
        showZones={showZones}
        showMarkers={showMarkers}
        show5gLinks={show5gLinks}
        heatmap={heatmap}
        timeOfDay={timeOfDay}
        measureMode={measureMode}
        onMeasureResult={setMeasuredM}
        extraGlbUrl={extraUrl}
        cameraPreset={preset}
        presetTrigger={presetTrigger}
        sectionCutY={sectionCut}
      />

      {/* Top HUD Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl glass-panel px-4 py-2.5">
          <Link href="/" className="text-slate-400 hover:text-cyan-300"><ArrowLeft className="h-4 w-4" /></Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold text-white">Saigon Tech Tower — Live 3D Twin Demo</span>
              <Badge status="SIMULATED">SIMULATED DATA</Badge>
            </div>
            <p className="text-[11px] text-slate-400">6 PBR GLB assets • Animated 5G topology arcs (Cyan eMBB • Amber/Red URLLC* • Emerald mMTC)</p>
          </div>
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg glass-panel px-3 py-2 text-xs text-slate-200 hover:border-cyan-500/50">
            <Upload className="h-3.5 w-3.5 text-cyan-400" /> Import GLB
            <input type="file" accept=".glb,.gltf" className="hidden" onChange={handleImportGlb} />
          </label>
          <Link href="/login" className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-navy-950 hover:bg-cyan-400">
            Open Command Center
          </Link>
        </div>
      </div>

      {/* Bottom Camera Presets Dock */}
      <div className="fixed bottom-4 left-1/2 z-20 -translate-x-1/2 hidden md:flex items-center gap-1.5 rounded-xl glass-panel px-2.5 py-2">
        <Camera className="h-3.5 w-3.5 text-cyan-400 mx-1" />
        {CAMERA_PRESETS.map((cp) => (
          <button key={cp.id} onClick={() => { setPreset(cp.id); setPresetTrigger((n) => n + 1); }} className={`rounded-lg px-2.5 py-1 text-[11px] transition ${preset === cp.id ? "bg-cyan-500 text-navy-950 font-semibold" : "text-slate-300 hover:bg-navy-800"}`}>
            {cp.label}
          </button>
        ))}
      </div>

      {/* Left Control Panel */}
      <div className="fixed left-4 top-24 z-20 w-64 space-y-3 rounded-xl glass-panel p-4 text-xs">
        <div className="flex items-center gap-2 font-display font-semibold text-white"><Layers className="h-4 w-4 text-cyan-400" /> Twin Controls</div>

        <div>
          <div className="mb-1 flex justify-between text-slate-300"><span>Exploded View</span><span className="font-mono text-cyan-400">{Math.round(exploded * 100)}%</span></div>
          <input type="range" min={0} max={1} step={0.05} value={exploded} onChange={(e) => setExploded(parseFloat(e.target.value))} className="w-full accent-cyan-400" />
        </div>

        <div>
          <div className="mb-1 flex justify-between text-slate-300"><span className="inline-flex items-center gap-1"><Scissors className="h-3 w-3 text-amber-400" /> Section Cut</span><span className="font-mono text-amber-400">{sectionCut === null ? "OFF" : `${sectionCut} m`}</span></div>
          <input type="range" min={2} max={28} step={1} value={sectionCut ?? 28} onChange={(e) => { const v = parseFloat(e.target.value); setSectionCut(v >= 28 ? null : v); }} className="w-full accent-amber-400" />
        </div>

        <div>
          <div className="mb-1.5 text-slate-300">Floor Isolation</div>
          <div className="grid grid-cols-4 gap-1">
            <button onClick={() => setIsolatedFloor(null)} className={`rounded px-1.5 py-1 text-[11px] ${isolatedFloor === null ? "bg-cyan-500 text-navy-950 font-semibold" : "bg-navy-800 text-slate-300"}`}>All</button>
            {[1, 2, 3, 4, 5, 6].map((lv) => (
              <button key={lv} onClick={() => setIsolatedFloor(lv)} className={`rounded px-1.5 py-1 text-[11px] ${isolatedFloor === lv ? "bg-amber-500 text-navy-950 font-semibold" : "bg-navy-800 text-slate-300"}`}>L{lv}</button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <Button size="sm" variant={showZones ? "primary" : "outline"} onClick={() => setShowZones((v) => !v)}><ShieldAlert className="h-3.5 w-3.5" /> Zones</Button>
          <Button size="sm" variant={show5gLinks ? "primary" : "outline"} onClick={() => setShow5gLinks((v) => !v)}><Radio className="h-3.5 w-3.5" /> 5G Arcs</Button>
          <Button size="sm" variant={showMarkers ? "primary" : "outline"} onClick={() => setShowMarkers((v) => !v)}><Eye className="h-3.5 w-3.5" /> Sensors</Button>
          <Button size="sm" variant={heatmap ? "secondary" : "outline"} onClick={() => setHeatmap((v) => !v)}>Heatmap</Button>
          <Button size="sm" className="col-span-2" variant={measureMode ? "primary" : "outline"} onClick={() => setMeasureMode((v) => !v)}><Ruler className="h-3.5 w-3.5" /> Distance Measure</Button>
        </div>

        {measureMode && (
          <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-2 text-[11px] text-cyan-200">
            {measuredM !== null ? `Measured distance: ${measuredM} m` : "Click two points on the 3D scene."}
          </div>
        )}

        <div className="flex gap-1.5">
          <button onClick={() => setTimeOfDay("day")} className={`flex-1 rounded-lg py-1.5 flex items-center justify-center ${timeOfDay === "day" ? "bg-amber-500/30 text-amber-300" : "bg-navy-800 text-slate-400"}`}><Sun className="h-3.5 w-3.5" /></button>
          <button onClick={() => setTimeOfDay("dusk")} className={`flex-1 rounded-lg py-1.5 flex items-center justify-center ${timeOfDay === "dusk" ? "bg-cyan-500/30 text-cyan-300" : "bg-navy-800 text-slate-400"}`}><Sunset className="h-3.5 w-3.5" /></button>
          <button onClick={() => setTimeOfDay("night")} className={`flex-1 rounded-lg py-1.5 flex items-center justify-center ${timeOfDay === "night" ? "bg-indigo-500/30 text-indigo-300" : "bg-navy-800 text-slate-400"}`}><Moon className="h-3.5 w-3.5" /></button>
        </div>
      </div>

      {/* Right Asset Inspector */}
      {selectedInfo && (
        <div className="fixed bottom-4 right-4 z-20 w-72 rounded-xl glass-panel p-4 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono text-[11px] text-cyan-400">{selectedInfo.asset_code}</div>
              <div className="font-display text-sm font-semibold text-white">{selectedInfo.name}</div>
            </div>
            <Badge status={selectedInfo.status}>{selectedInfo.status}</Badge>
          </div>
          <div className="mt-3 space-y-1.5 text-slate-300">
            <div className="flex justify-between"><span className="text-slate-400">Category</span><span>{selectedInfo.category}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Completion</span><span className="font-mono">{selectedInfo.completion_pct}%</span></div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-navy-800">
              <div className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400" style={{ width: `${selectedInfo.completion_pct}%` }} />
            </div>
            <p className="pt-1 text-[10px] text-amber-300/90">Decorative crane motion & 5G arcs illustrate topology; status values are simulated.</p>
          </div>
        </div>
      )}
    </div>
  );
}
