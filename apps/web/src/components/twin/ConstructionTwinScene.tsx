"use client";

import React, { Component, ReactNode, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Grid, Html, Line, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { STATUS_COLORS } from "@/lib/utils";

export interface TwinAssetInfo {
  asset_code: string;
  name?: string;
  status?: string;
  completion_pct?: number;
  category?: string;
  is_stale?: boolean;
}

export interface TwinMarker {
  id: string;
  label: string;
  position: [number, number, number];
  kind: "sensor" | "camera" | "alert";
  status?: string;
}

export interface TwinSceneProps {
  mode?: "hero" | "interactive";
  assets?: TwinAssetInfo[];
  markers?: TwinMarker[];
  selectedAssetCode?: string | null;
  onSelectAsset?: (assetCode: string) => void;
  exploded?: number; // 0..1
  isolatedFloor?: number | null; // 1..6 or null
  showZones?: boolean;
  showMarkers?: boolean;
  heatmap?: boolean;
  timeOfDay?: "day" | "dusk" | "night";
  measureMode?: boolean;
  onMeasureResult?: (distMeters: number | null) => void;
  extraGlbUrl?: string | null;
  reducedMotion?: boolean;
  className?: string;
}

class CanvasErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-navy-950 p-6 text-center text-sm text-slate-300">
          <div>
            <p className="font-display text-base font-semibold text-amber-400">3D WebGL Renderer Notice</p>
            <p className="mt-1 text-slate-400">{this.state.message || "Unable to initialize WebGL context in this browser."}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function resolveCanonicalCode(node: THREE.Object3D): string | null {
  let cur: THREE.Object3D | null = node;
  while (cur) {
    if (cur.name && cur.name.startsWith("CT-")) {
      return cur.name.split("__")[0];
    }
    cur = cur.parent;
  }
  return null;
}

function GlbModelGroup({
  url,
  position = [0, 0, 0],
  rotationY = 0,
  assetMap,
  selectedCode,
  onSelect,
  exploded = 0,
  isolatedFloor = null,
  heatmap = false,
  animateCrane = false,
  reducedMotion = false,
  onPointClick,
}: {
  url: string;
  position?: [number, number, number];
  rotationY?: number;
  assetMap: Map<string, TwinAssetInfo>;
  selectedCode?: string | null;
  onSelect?: (code: string) => void;
  exploded?: number;
  isolatedFloor?: number | null;
  heatmap?: boolean;
  animateCrane?: boolean;
  reducedMotion?: boolean;
  onPointClick?: (p: THREE.Vector3) => void;
}) {
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);
  const cloned = useMemo(() => scene.clone(true), [scene]);
  const origMaterials = useRef<Map<string, { emissive: THREE.Color; emissiveIntensity: number; color: THREE.Color; opacity: number; transparent: boolean }>>(new Map());

  useEffect(() => {
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          mesh.material = mat;
          origMaterials.current.set(mesh.uuid, {
            emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
            emissiveIntensity: mat.emissiveIntensity ?? 0,
            color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
            opacity: mat.opacity ?? 1,
            transparent: mat.transparent ?? false,
          });
        }
      }
    });
  }, [cloned]);

  useEffect(() => {
    cloned.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const orig = origMaterials.current.get(mesh.uuid);
      if (!mat || !orig) return;

      const code = resolveCanonicalCode(mesh);
      const info = code ? assetMap.get(code) : undefined;

      // Restore base state
      mat.emissive.copy(orig.emissive);
      mat.emissiveIntensity = orig.emissiveIntensity;
      mat.color.copy(orig.color);
      mat.opacity = orig.opacity;
      mat.transparent = orig.transparent;

      // Floor isolation dimming / visibility
      if (isolatedFloor !== null && code && code.startsWith("CT-FL")) {
        const lv = parseInt(code.replace("CT-FL", ""), 10);
        if (!Number.isNaN(lv) && lv !== isolatedFloor) {
          mat.transparent = true;
          mat.opacity = 0.08;
        }
      }

      // Heatmap tint by completion percentage
      if (heatmap && info && typeof info.completion_pct === "number" && code?.startsWith("CT-FL")) {
        const pct = info.completion_pct;
        const heat = pct >= 90 ? "#10B981" : pct >= 65 ? "#06B6D4" : pct >= 45 ? "#F59E0B" : "#EF4444";
        mat.color.lerp(new THREE.Color(heat), 0.55);
        mat.emissive.set(heat);
        mat.emissiveIntensity = 0.16;
      } else if (info?.status && ["WARNING", "CRITICAL", "DELAYED"].includes(info.status)) {
        const c = STATUS_COLORS[info.status] || "#F59E0B";
        mat.emissive.set(c);
        mat.emissiveIntensity = info.status === "CRITICAL" ? 0.34 : 0.16;
      }

      // Selected highlight
      if (selectedCode && code === selectedCode) {
        mat.emissive.set("#22D3EE");
        mat.emissiveIntensity = 0.42;
      }
    });
  }, [cloned, assetMap, selectedCode, isolatedFloor, heatmap]);

  useFrame((state, delta) => {
    if (animateCrane && groupRef.current && !reducedMotion) {
      // Gentle decorative crane slew oscillation (clearly labeled non-sensor motion)
      groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.16) * 0.28 + 0.42;
    }
    if (url.includes("construction_site_tower")) {
      cloned.traverse((obj) => {
        if (obj.parent === cloned || (obj.name && /^CT-FL[1-6]$/.test(obj.name)) || obj.name === "CT-MEP-ROOF") {
          let targetY = 0;
          if (obj.name.startsWith("CT-FL")) {
            const lv = parseInt(obj.name.replace("CT-FL", ""), 10);
            if (!Number.isNaN(lv)) targetY = (lv - 1) * exploded * 3.8;
          } else if (obj.name === "CT-MEP-ROOF") {
            targetY = 6 * exploded * 3.8;
          }
          if (Math.abs(obj.position.y - targetY) > 0.005) {
            obj.position.y = THREE.MathUtils.lerp(obj.position.y, targetY, Math.min(1, delta * 6));
          }
        }
      });
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={[0, rotationY, 0]}>
      <primitive
        object={cloned}
        onClick={(e: any) => {
          e.stopPropagation();
          if (onPointClick) onPointClick(e.point.clone());
          const code = resolveCanonicalCode(e.object);
          if (code && onSelect) onSelect(code);
        }}
      />
    </group>
  );
}

function HeroCameraRig({ active, reducedMotion }: { active: boolean; reducedMotion: boolean }) {
  const { camera } = useThree();
  useFrame((state) => {
    if (!active || reducedMotion) return;
    const t = state.clock.elapsedTime * 0.14;
    const radius = 58 + Math.sin(t * 0.5) * 8;
    camera.position.x = Math.cos(t) * radius;
    camera.position.z = Math.sin(t) * radius + 4;
    camera.position.y = 26 + Math.sin(t * 0.7) * 5;
    camera.lookAt(0, 10, 0);
  });
  return null;
}

function SafetyZones() {
  const zones: { label: string; pos: [number, number, number]; size: [number, number, number]; color: string }[] = [
    { label: "CRANE SWING EXCLUSION", pos: [-16.5, 0.25, -11.5], size: [15.0, 0.35, 15.0], color: "#EF4444" },
    { label: "EXCAVATION PERIMETER", pos: [36.0, 0.25, 7.5], size: [11.5, 0.35, 10.5], color: "#F59E0B" },
    { label: "WEST SCAFFOLD CORRIDOR", pos: [-13.5, 0.25, 0.0], size: [3.4, 0.35, 16.5], color: "#F97316" },
    { label: "SAFE PEDESTRIAN WALKWAY", pos: [0, 0.16, 18.0], size: [42.0, 0.14, 2.0], color: "#10B981" },
  ];
  return (
    <group>
      {zones.map((z) => (
        <group key={z.label} position={z.pos}>
          <mesh>
            <boxGeometry args={z.size} />
            <meshStandardMaterial color={z.color} transparent opacity={0.18} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[z.size[0], 0.06, z.size[2]]} />
            <meshStandardMaterial color={z.color} wireframe transparent opacity={0.75} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function ConstructionTwinScene({
  mode = "interactive",
  assets = [],
  markers = [],
  selectedAssetCode = null,
  onSelectAsset,
  exploded = 0,
  isolatedFloor = null,
  showZones = false,
  showMarkers = true,
  heatmap = false,
  timeOfDay = "dusk",
  measureMode = false,
  onMeasureResult,
  extraGlbUrl = null,
  reducedMotion = false,
  className = "h-full w-full",
}: TwinSceneProps) {
  const [measurePts, setMeasurePts] = useState<THREE.Vector3[]>([]);

  const assetMap = useMemo(() => {
    const m = new Map<string, TwinAssetInfo>();
    assets.forEach((a) => m.set(a.asset_code, a));
    return m;
  }, [assets]);

  const handlePointClick = (pt: THREE.Vector3) => {
    if (!measureMode) return;
    setMeasurePts((prev) => {
      const next = prev.length >= 2 ? [pt] : [...prev, pt];
      if (next.length === 2 && onMeasureResult) {
        onMeasureResult(Number(next[0].distanceTo(next[1]).toFixed(2)));
      } else if (onMeasureResult) {
        onMeasureResult(null);
      }
      return next;
    });
  };

  useEffect(() => {
    if (!measureMode) {
      setMeasurePts([]);
      onMeasureResult?.(null);
    }
  }, [measureMode, onMeasureResult]);

  const skyBg = timeOfDay === "day" ? "#1e3a5f" : timeOfDay === "night" ? "#03060d" : "#07101f";
  const sunInt = timeOfDay === "day" ? 2.6 : timeOfDay === "night" ? 0.55 : 1.75;
  const sunColor = timeOfDay === "day" ? "#fff5e0" : timeOfDay === "night" ? "#8ab4f8" : "#ffd2a6";
  const envPreset = timeOfDay === "day" ? "city" : timeOfDay === "night" ? "night" : "sunset";

  return (
    <CanvasErrorBoundary>
      <div className={className}>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: mode === "hero" ? [56, 28, 54] : [48, 28, 48], fov: 42, near: 0.5, far: 400 }}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        >
          <color attach="background" args={[skyBg]} />
          <fog attach="fog" args={[skyBg, 95, 220]} />

          <ambientLight intensity={timeOfDay === "night" ? 0.25 : 0.45} />
          <hemisphereLight args={[timeOfDay === "day" ? "#bae6fd" : "#38bdf8", "#1e293b", timeOfDay === "night" ? 0.35 : 0.7]} />
          <directionalLight
            position={[45, 65, 38]}
            intensity={sunInt}
            color={sunColor}
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-camera-left={-58}
            shadow-camera-right={58}
            shadow-camera-top={58}
            shadow-camera-bottom={-58}
          />
          <directionalLight position={[-42, 24, -36]} intensity={0.65} color="#06b6d4" />

          <Suspense fallback={
            <Html center>
              <div className="rounded-lg border border-cyan-500/40 bg-navy-900/90 px-4 py-2 text-xs text-cyan-300">
                Loading PBR GLB Construction Twin...
              </div>
            </Html>
          }>
            <Environment preset={envPreset} />

            <GlbModelGroup
              url="/models/site_environment.glb"
              assetMap={assetMap}
              selectedCode={selectedAssetCode}
              onSelect={onSelectAsset}
              onPointClick={handlePointClick}
            />
            <GlbModelGroup
              url="/models/construction_site_tower.glb"
              assetMap={assetMap}
              selectedCode={selectedAssetCode}
              onSelect={onSelectAsset}
              exploded={exploded}
              isolatedFloor={isolatedFloor}
              heatmap={heatmap}
              onPointClick={handlePointClick}
            />
            <GlbModelGroup
              url="/models/tower_crane_tc6015.glb"
              position={[-16.5, 0, -11.5]}
              assetMap={assetMap}
              selectedCode={selectedAssetCode}
              onSelect={onSelectAsset}
              animateCrane
              reducedMotion={reducedMotion}
              onPointClick={handlePointClick}
            />
            <GlbModelGroup
              url="/models/excavator_pc200.glb"
              position={[35.5, 0, 7.5]}
              rotationY={-1.15}
              assetMap={assetMap}
              selectedCode={selectedAssetCode}
              onSelect={onSelectAsset}
              onPointClick={handlePointClick}
            />
            <GlbModelGroup
              url="/models/dump_truck_hd.glb"
              position={[13.0, 0, 21.5]}
              assetMap={assetMap}
              selectedCode={selectedAssetCode}
              onSelect={onSelectAsset}
              onPointClick={handlePointClick}
            />
            {/* Instanced PPE workers */}
            <GlbModelGroup url="/models/worker_ppe.glb" position={[-13.2, 5.76, 2.2]} rotationY={1.4} assetMap={assetMap} onSelect={onSelectAsset} />
            <GlbModelGroup url="/models/worker_ppe.glb" position={[3.2, 22.0, -2.5]} rotationY={-0.6} assetMap={assetMap} onSelect={onSelectAsset} />
            <GlbModelGroup url="/models/worker_ppe.glb" position={[18.8, 0.12, 18.2]} rotationY={3.0} assetMap={assetMap} onSelect={onSelectAsset} />

            {extraGlbUrl && (
              <GlbModelGroup url={extraGlbUrl} position={[0, 0, 0]} assetMap={assetMap} />
            )}

            <ContactShadows position={[0, 0.02, 0]} opacity={0.42} scale={110} blur={1.8} far={45} />
          </Suspense>

          <Grid
            position={[0, -0.02, 0]}
            args={[180, 180]}
            cellSize={4}
            cellThickness={0.5}
            cellColor="#13233d"
            sectionSize={20}
            sectionThickness={1}
            sectionColor="#0e7490"
            fadeDistance={140}
            infiniteGrid
          />

          {showZones && <SafetyZones />}

          {showMarkers &&
            markers.map((m) => {
              const col = m.kind === "alert" ? "#EF4444" : m.kind === "camera" ? "#06B6D4" : STATUS_COLORS[m.status || "ONLINE"] || "#10B981";
              return (
                <group key={m.id} position={m.position}>
                  <mesh>
                    <sphereGeometry args={[0.55, 16, 16]} />
                    <meshStandardMaterial color={col} emissive={col} emissiveIntensity={1.6} />
                  </mesh>
                  {mode === "interactive" && (
                    <Html distanceFactor={36} position={[0, 1.35, 0]} center>
                      <div className="whitespace-nowrap rounded border border-slate-700/80 bg-navy-950/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-100 shadow-lg">
                        <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: col }} />
                        {m.label}
                      </div>
                    </Html>
                  )}
                </group>
              );
            })}

          {measurePts.length === 2 && (
            <Line points={[measurePts[0], measurePts[1]]} color="#22D3EE" lineWidth={2.5} />
          )}

          {mode === "hero" ? (
            <HeroCameraRig active reducedMotion={reducedMotion} />
          ) : (
            <OrbitControls makeDefault enableDamping dampingFactor={0.07} maxPolarAngle={Math.PI / 2.04} minDistance={8} maxDistance={145} />
          )}
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
