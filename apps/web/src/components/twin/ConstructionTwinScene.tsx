"use client";

import React, { Component, ReactNode, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useAppStore } from "@/store/useAppStore";
import { ContactShadows, Environment, Grid, Lightformer, Line, OrbitControls, useGLTF } from "@react-three/drei";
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

export interface RfHeatmapCell {
  x: number;
  z: number;
  sinr_db: number;
  ul_mbps: number;
  cqi: number;
  nlos: boolean;
  quality: "EXCELLENT" | "GOOD" | "DEGRADED" | "SHADOW_FALLBACK" | string;
}

export interface WalkTestPoint {
  step: number;
  x: number;
  y: number;
  z: number;
  zone: string;
  active_band: string;
  sinr_db: number;
  ul_mbps: number;
  aoi_ms: number;
}

export interface CameraPreset {
  id: string;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPreset[] = [
  { id: "overview", label: "Overview", pos: [54, 28, 52], target: [0, 9, 0] },
  { id: "crane", label: "Tower Crane", pos: [-4, 34, 16], target: [-16, 18, -11] },
  { id: "excavator", label: "Excavator", pos: [48, 12, 22], target: [35, 2, 7] },
  { id: "scaffold", label: "West Scaffold", pos: [-28, 16, 16], target: [-13, 10, 0] },
  { id: "roof5g", label: "5G CPE Mast", pos: [16, 34, 18], target: [2, 25, 2] },
  { id: "office", label: "Site Office", pos: [-22, 12, 12], target: [-38, 3, -5] },
];

export const TIMELINE_PHASES: { month: number; label: string; desc: string }[] = [
  { month: 1, label: "M1 • Foundation & Core", desc: "Raft foundation + central RC shear core rise" },
  { month: 2, label: "M2 • Levels 1–2", desc: "Lobby & Level 2 office floor plate poured" },
  { month: 3, label: "M3 • Level 3 & Glazing", desc: "Level 3 structural slab & initial curtain wall" },
  { month: 4, label: "M4 • Level 4 & Scaffold", desc: "Level 4 facade + West scaffolding corridor" },
  { month: 5, label: "M5 • Level 5 Slab", desc: "Level 5 slab & MEP risers installed" },
  { month: 6, label: "M6 • Level 6 & 5G CPE", desc: "Active Level 6 deck pour + Rooftop 5G CPE Mast" },
];

export interface TwinSceneProps {
  mode?: "hero" | "interactive";
  assets?: TwinAssetInfo[];
  markers?: TwinMarker[];
  selectedAssetCode?: string | null;
  onSelectAsset?: (assetCode: string) => void;
  exploded?: number; // 0..1
  isolatedFloor?: number | null; // 1..6 or null
  timelineMonth?: number; // 1..6 (4D construction schedule phase)
  showZones?: boolean;
  showMarkers?: boolean;
  show5gLinks?: boolean;
  showRfHeatmap?: boolean;
  rfCells?: RfHeatmapCell[];
  rfElevation?: number;
  showWalkTest?: boolean;
  walkPoints?: WalkTestPoint[];
  heatmap?: boolean;
  timeOfDay?: "day" | "dusk" | "night";
  measureMode?: boolean;
  onMeasureResult?: (distMeters: number | null) => void;
  extraGlbUrl?: string | null;
  reducedMotion?: boolean;
  scrollProgress?: number; // 0..1 cinematic scrollytelling driver
  cameraPreset?: string | null;
  presetTrigger?: number;
  sectionCutY?: number | null; // Horizontal clipping plane height in meters (null = off)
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

/**
 * Pure WebGL Billboard Label Sprite (zero DOM portals -> completely eliminates React 19
 * `@react-three/drei` `<Html>` unmount `removeChild` exceptions!).
 */
function BillboardLabel({ text, color, position }: { text: string; color: string; position: [number, number, number] }) {
  const shortText = text.length > 22 ? `${text.slice(0, 20)}…` : text;
  const { texture, aspect } = useMemo(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const font = "600 18px Inter, system-ui, sans-serif";
    let w = 200;
    if (ctx) {
      ctx.font = font;
      w = Math.min(380, Math.max(124, Math.ceil(ctx.measureText(shortText).width) + 42));
    }
    const h = 36;
    canvas.width = w;
    canvas.height = h;
    if (ctx) {
      ctx.fillStyle = "rgba(7, 16, 31, 0.92)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(2, 2, w - 4, h - 4, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(16, h / 2, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = font;
      ctx.fillStyle = "#F1F5F9";
      ctx.textBaseline = "middle";
      ctx.fillText(shortText, 28, h / 2 + 1);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return { texture: tex, aspect: w / h };
  }, [shortText, color]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <sprite position={position} scale={[aspect * 0.92, 0.92, 1]}>
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  );
}

/**
 * 3D Spatial 3GPP TR 38.901 UMa Vietnam 5G SINR Coverage Overlay
 * Uses a SINGLE GPU `InstancedMesh` (1 draw call for all 285 cells vs 285 separate meshes!).
 */
function RfHeatmapOverlay({ cells, elevation = 1.8 }: { cells: RfHeatmapCell[]; elevation?: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const invalidate = useThree(s => s.invalidate);
  const yPlane = Math.max(0.32, elevation * 0.45);

  useEffect(() => {
    const inst = meshRef.current;
    if (!inst || !cells.length) return;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    cells.forEach((c, idx) => {
      dummy.position.set(c.x, yPlane, c.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      col.set(
        c.quality === "EXCELLENT"
          ? "#10B981"
          : c.quality === "GOOD"
            ? "#06B6D4"
            : c.quality === "DEGRADED"
              ? "#F59E0B"
              : "#EF4444"
      );
      inst.setColorAt(idx, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    invalidate();
  }, [cells, yPlane, invalidate]);

  if (!cells.length) return null;
  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, cells.length]}>
      <planeGeometry args={[4.6, 4.0]} />
      <meshBasicMaterial transparent opacity={0.34} depthWrite={false} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

/**
 * 3D 3GPP TS 38.331 Mobile Inspector Walk-Test Trajectory + Animated 5G UE Beacon
 * Uses ONE single `<Line>` with per-vertex band colors (1 draw call vs 79 separate lines!).
 */
function WalkTestTrajectory3D({ points, reducedMotion }: { points: WalkTestPoint[]; reducedMotion: boolean }) {
  const ueRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const { linePts, lineColors } = useMemo(() => {
    const pts: [number, number, number][] = [];
    const cols: [number, number, number][] = [];
    const tmp = new THREE.Color();
    for (const p of points) {
      pts.push([p.x, p.y + 0.6, p.z]);
      tmp.set(
        p.active_band === "VNPT_N78_3750"
          ? "#06B6D4"
          : p.active_band === "VIETTEL_N41_2550"
            ? "#F59E0B"
            : p.active_band === "VIETTEL_N28_700"
              ? "#10B981"
              : "#EF4444"
      );
      cols.push([tmp.r, tmp.g, tmp.b]);
    }
    return { linePts: pts, lineColors: cols };
  }, [points]);

  useFrame((state) => {
    if (!points.length || !ueRef.current) return;
    const idx = reducedMotion ? Math.floor(points.length * 0.45) : Math.floor((state.clock.elapsedTime * 6.5) % points.length);
    const p = points[idx];
    ueRef.current.position.set(p.x, p.y + 1.15, p.z);
    if (ringRef.current) {
      ringRef.current.position.set(p.x, p.y + 0.65, p.z);
      const s = 1 + (Math.sin(state.clock.elapsedTime * 4) * 0.5 + 0.5) * 0.7;
      ringRef.current.scale.set(s, s, 1);
    }
  });

  if (points.length < 2) return null;
  return (
    <group>
      <Line points={linePts} vertexColors={lineColors} lineWidth={3} transparent opacity={0.92} />
      <mesh ref={ueRef} position={[points[0].x, points[0].y + 1.15, points[0].z]}>
        <octahedronGeometry args={[0.75, 0]} />
        <meshStandardMaterial color="#22D3EE" emissive="#22D3EE" emissiveIntensity={1.9} />
      </mesh>
      <mesh ref={ringRef} position={[points[0].x, points[0].y + 0.65, points[0].z]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.85, 1.15, 24]} />
        <meshBasicMaterial color="#F59E0B" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function getAssetPhaseMonth(code: string | null): number {
  if (!code) return 1;
  if (code === "CT-FOUND" || code === "CT-CORE") return 1;
  if (code === "CT-FL1" || code === "CT-FL2") return 2;
  if (code === "CT-FL3") return 3;
  if (code === "CT-FL4" || code === "CT-SCAF-W") return 4;
  if (code === "CT-FL5") return 5;
  if (code === "CT-FL6" || code === "CT-MEP-ROOF") return 6;
  return 1;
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
  timelineMonth = 6,
  heatmap = false,
  animateCrane = false,
  reducedMotion = false,
  clipPlane = null,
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
  timelineMonth?: number;
  heatmap?: boolean;
  animateCrane?: boolean;
  reducedMotion?: boolean;
  clipPlane?: THREE.Plane | null;
  onPointClick?: (p: THREE.Vector3) => void;
}) {
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);
  const cloned = useMemo(() => scene.clone(true), [scene]);
  const invalidate = useThree(s => s.invalidate);
  const floors = useMemo(() => cloned.children.flatMap(node => {
    const match = /^CT-FL([1-6])$/.exec(node.name);
    const level = match ? Number(match[1]) - 1 : node.name === "CT-MEP-ROOF" ? 6 : 0;
    return level ? [{ node, level, base: node.position.y }] : [];
  }), [cloned]);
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
    const isTower = url.includes("construction_site_tower");
    cloned.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const orig = origMaterials.current.get(mesh.uuid);
      if (!mat || !orig) return;

      const code = resolveCanonicalCode(mesh);
      const info = code ? assetMap.get(code) : undefined;

      // 4D Construction Schedule Timeline Visibility
      if (isTower) {
        const phaseMonth = getAssetPhaseMonth(code);
        mesh.visible = phaseMonth <= timelineMonth;
      } else {
        mesh.visible = true;
      }

      mat.emissive.copy(orig.emissive);
      mat.emissiveIntensity = orig.emissiveIntensity;
      mat.color.copy(orig.color);
      mat.opacity = orig.opacity;
      mat.transparent = orig.transparent;

      if (isolatedFloor !== null && code && code.startsWith("CT-FL")) {
        const lv = parseInt(code.replace("CT-FL", ""), 10);
        if (!Number.isNaN(lv) && lv !== isolatedFloor) {
          mat.transparent = true;
          mat.opacity = 0.08;
        }
      }

      if (heatmap && info && typeof info.completion_pct === "number" && code?.startsWith("CT-FL")) {
        const pct = info.completion_pct;
        const heat = pct >= 90 ? "#10B981" : pct >= 65 ? "#06B6D4" : pct >= 45 ? "#F59E0B" : "#EF4444";
        mat.color.lerp(new THREE.Color(heat), 0.55);
        mat.emissive.set(heat);
        mat.emissiveIntensity = 0.18;
      } else if (info?.status && ["WARNING", "CRITICAL", "DELAYED"].includes(info.status)) {
        const c = STATUS_COLORS[info.status] || "#F59E0B";
        mat.emissive.set(c);
        mat.emissiveIntensity = info.status === "CRITICAL" ? 0.34 : 0.16;
      }

      if (selectedCode && code === selectedCode) {
        mat.emissive.set("#22D3EE");
        mat.emissiveIntensity = 0.42;
      }

      mat.clippingPlanes = clipPlane ? [clipPlane] : [];
      mat.clipShadows = Boolean(clipPlane);
      mat.needsUpdate = true;
    });
    invalidate();
  }, [cloned, url, assetMap, selectedCode, isolatedFloor, timelineMonth, heatmap, clipPlane, invalidate]);

  useEffect(() => { invalidate(); }, [exploded, invalidate]);

  useFrame((state, delta) => {
    if (animateCrane && groupRef.current && !reducedMotion) {
      groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.16) * 0.28 + 0.42;
    }
    for (const { node, base, level } of floors) {
      const target = base + level * exploded * 3.8;
      node.position.y = reducedMotion || Math.abs(node.position.y - target) < 0.005
        ? target : THREE.MathUtils.lerp(node.position.y, target, Math.min(1, delta * 6));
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

/**
 * Animated IMT-2020 5G Packet Flow Arcs (topology visualization — NOT live RF ray tracing)
 */
function FiveGPacketFlowArcs({ reducedMotion }: { reducedMotion: boolean }) {
  const mast = useMemo(() => new THREE.Vector3(2.2, 27.2, 1.8), []);
  const office = useMemo(() => new THREE.Vector3(-34.0, 6.2, -5.0), []);

  const links = useMemo(
    () => [
      { id: "eMBB-cam", from: new THREE.Vector3(10.5, 22.8, 6.2), to: mast, color: "#06B6D4", speed: 0.72, arch: 7 },
      { id: "eMBB-gate", from: new THREE.Vector3(6.0, 7.5, 25.5), to: mast, color: "#06B6D4", speed: 0.62, arch: 14 },
      { id: "URLLC-crane", from: new THREE.Vector3(-16.5, 34.5, -11.5), to: mast, color: "#F59E0B", speed: 1.15, arch: 9 },
      { id: "URLLC-exc", from: new THREE.Vector3(35.5, 4.6, 7.5), to: mast, color: "#EF4444", speed: 1.25, arch: 18 },
      { id: "mMTC-scaf", from: new THREE.Vector3(-14.0, 11.5, 2.0), to: mast, color: "#10B981", speed: 0.42, arch: 10 },
      { id: "mMTC-elec", from: new THREE.Vector3(17.2, 2.6, -13.5), to: mast, color: "#10B981", speed: 0.48, arch: 13 },
      { id: "BACKHAUL-5G", from: mast, to: office, color: "#22D3EE", speed: 0.92, arch: 11 },
    ],
    [mast, office]
  );

  const curves = useMemo(
    () =>
      links.map((lk) => {
        const mid = lk.from.clone().lerp(lk.to, 0.5);
        mid.y += lk.arch;
        const curve = new THREE.QuadraticBezierCurve3(lk.from, mid, lk.to);
        return { ...lk, curve, pts: curve.getPoints(32) };
      }),
    [links]
  );

  const packetRefs = useRef<(THREE.Mesh | null)[]>([]);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (!reducedMotion) {
      curves.forEach((c, idx) => {
        const mesh = packetRefs.current[idx];
        if (!mesh) return;
        const u = (t * c.speed + idx * 0.17) % 1;
        mesh.position.copy(c.curve.getPoint(u));
      });
      if (ringRef.current) {
        const s = 1 + (Math.sin(t * 2.2) * 0.5 + 0.5) * 1.4;
        ringRef.current.scale.set(s, s, 1);
        const mat = ringRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.55 - (s - 1) * 0.3;
      }
    }
  });

  return (
    <group>
      <mesh ref={ringRef} position={[mast.x, mast.y, mast.z]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.1, 1.45, 32]} />
        <meshBasicMaterial color="#06B6D4" transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>
      {curves.map((c, idx) => (
        <group key={c.id}>
          <Line points={c.pts} color={c.color} lineWidth={c.id === "BACKHAUL-5G" ? 2.2 : 1.3} transparent opacity={0.45} dashed dashScale={2} dashSize={0.9} gapSize={0.5} />
          <mesh ref={(el) => { packetRefs.current[idx] = el; }} position={c.curve.getPoint(0.25)}>
            <sphereGeometry args={[c.id.startsWith("URLLC") ? 0.42 : 0.34, 12, 12]} />
            <meshBasicMaterial color={c.color} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Scroll-linked Cinematic Camera Choreography (MotionSites.ai style scrollytelling)
 */
function HeroCameraRig({ active, reducedMotion, scrollProgress = 0 }: { active: boolean; reducedMotion: boolean; scrollProgress?: number }) {
  const { camera } = useThree();
  const targetVec = useMemo(() => new THREE.Vector3(), []);
  const lookVec = useMemo(() => new THREE.Vector3(0, 10, 0), []);

  useFrame((state, delta) => {
    if (!active) return;
    if (reducedMotion) {
      camera.position.set(54, 28, 52);
      camera.lookAt(0, 10, 0);
      return;
    }
    const p = THREE.MathUtils.clamp(scrollProgress, 0, 1);
    const ambient = state.clock.elapsedTime * 0.08;
    const angle = ambient + p * Math.PI * 1.45;
    const radius = 58 - Math.sin(p * Math.PI) * 14;
    const height = 24 + Math.sin(p * Math.PI * 1.5) * 16 + p * 12;

    targetVec.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius + 4);
    camera.position.lerp(targetVec, Math.min(1, delta * 3.5));

    lookVec.set(
      THREE.MathUtils.lerp(0, -4, Math.sin(p * Math.PI)),
      THREE.MathUtils.lerp(10, 16, p),
      0
    );
    camera.lookAt(lookVec);
  });
  return null;
}

function PresetCameraController({ presetId, presetTrigger, reducedMotion }: { presetId?: string | null; presetTrigger?: number; reducedMotion: boolean }) {
  const { camera, controls, invalidate } = useThree() as any;
  const activeGoal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  useEffect(() => {
    if (!presetId) return;
    const found = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    activeGoal.current = {
      pos: new THREE.Vector3(...found.pos),
      target: new THREE.Vector3(...found.target),
    };
    invalidate();
  }, [presetId, presetTrigger, controls, invalidate]);

  useFrame((_state, delta) => {
    if (!activeGoal.current) return;
    const alpha = reducedMotion ? 1 : Math.min(1, delta * 4.5);
    camera.position.lerp(activeGoal.current.pos, alpha);
    if (controls?.target) {
      controls.target.lerp(activeGoal.current.target, alpha);
      controls.update();
    }
    if (camera.position.distanceTo(activeGoal.current.pos) < 0.35) {
      activeGoal.current = null;
    }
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
  timelineMonth = 6,
  showZones = false,
  showMarkers = true,
  show5gLinks = true,
  showRfHeatmap = false,
  rfCells = [],
  rfElevation = 1.8,
  showWalkTest = false,
  walkPoints = [],
  heatmap = false,
  timeOfDay = "dusk",
  measureMode = false,
  onMeasureResult,
  extraGlbUrl = null,
  reducedMotion: motionOverride,
  scrollProgress = 0,
  cameraPreset = null,
  presetTrigger = 0,
  sectionCutY = null,
  className = "h-full w-full",
}: TwinSceneProps) {
  const prefersReducedMotion = useAppStore(s => s.reducedMotion);
  const reducedMotion = motionOverride ?? prefersReducedMotion;
  const [measurePts, setMeasurePts] = useState<THREE.Vector3[]>([]);
  const clipPlane = useMemo(
    () => (typeof sectionCutY === "number" ? new THREE.Plane(new THREE.Vector3(0, -1, 0), sectionCutY) : null),
    [sectionCutY]
  );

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
  const sunInt = timeOfDay === "day" ? 2.6 : timeOfDay === "night" ? 0.55 : 1.85;
  const sunColor = timeOfDay === "day" ? "#fff5e0" : timeOfDay === "night" ? "#8ab4f8" : "#ffd2a6";

  return (
    <CanvasErrorBoundary>
      <div className={className}>
        <Canvas
          frameloop={reducedMotion ? "demand" : "always"}
          shadows={!reducedMotion}
          dpr={reducedMotion ? 1 : [1, 2]}
          camera={{ position: mode === "hero" ? [56, 28, 54] : [48, 28, 48], fov: 42, near: 0.5, far: 400 }}
          gl={{ antialias: !reducedMotion, localClippingEnabled: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
        >
          <color attach="background" args={[skyBg]} />
          <fog attach="fog" args={[skyBg, 95, 225]} />

          <ambientLight intensity={timeOfDay === "night" ? 0.25 : 0.45} />
          <hemisphereLight args={[timeOfDay === "day" ? "#bae6fd" : "#38bdf8", "#1e293b", timeOfDay === "night" ? 0.35 : 0.72]} />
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
          <directionalLight position={[-42, 24, -36]} intensity={0.7} color="#06b6d4" />

          {/* 100% Offline Procedural HDRI Lightformers — zero CDN suspense blocking local GLBs! */}
          <Environment resolution={reducedMotion ? 64 : 256} frames={1}>
            <Lightformer form="ring" intensity={timeOfDay === "night" ? 0.8 : 2.2} color={timeOfDay === "day" ? "#e0f2fe" : "#38bdf8"} scale={30} position={[0, 28, 0]} rotation={[Math.PI / 2, 0, 0]} />
            <Lightformer form="rect" intensity={timeOfDay === "night" ? 0.5 : 2.4} color={sunColor} scale={[40, 18, 1]} position={[35, 22, 30]} target={[0, 8, 0]} />
            <Lightformer form="rect" intensity={1.3} color="#06b6d4" scale={[36, 14, 1]} position={[-35, 14, -26]} target={[0, 8, 0]} />
            <Lightformer form="rect" intensity={0.9} color="#f59e0b" scale={[24, 10, 1]} position={[22, 8, -32]} target={[0, 6, 0]} />
          </Environment>

          <Suspense fallback={null}>
            <GlbModelGroup url="/models/site_environment.glb" assetMap={assetMap} selectedCode={selectedAssetCode} onSelect={onSelectAsset} onPointClick={handlePointClick} />
            <GlbModelGroup url="/models/construction_site_tower.glb" assetMap={assetMap} selectedCode={selectedAssetCode} onSelect={onSelectAsset} exploded={exploded} reducedMotion={reducedMotion} isolatedFloor={isolatedFloor} timelineMonth={timelineMonth} heatmap={heatmap} clipPlane={clipPlane} onPointClick={handlePointClick} />
            <GlbModelGroup url="/models/tower_crane_tc6015.glb" position={[-16.5, 0, -11.5]} assetMap={assetMap} selectedCode={selectedAssetCode} onSelect={onSelectAsset} animateCrane reducedMotion={reducedMotion} onPointClick={handlePointClick} />
            <GlbModelGroup url="/models/excavator_pc200.glb" position={[35.5, 0, 7.5]} rotationY={-1.15} assetMap={assetMap} selectedCode={selectedAssetCode} onSelect={onSelectAsset} onPointClick={handlePointClick} />
            <GlbModelGroup url="/models/dump_truck_hd.glb" position={[13.0, 0, 21.5]} assetMap={assetMap} selectedCode={selectedAssetCode} onSelect={onSelectAsset} onPointClick={handlePointClick} />
            <GlbModelGroup url="/models/worker_ppe.glb" position={[-13.2, 5.76, 2.2]} rotationY={1.4} assetMap={assetMap} onSelect={onSelectAsset} />
            <GlbModelGroup url="/models/worker_ppe.glb" position={[3.2, 22.0, -2.5]} rotationY={-0.6} assetMap={assetMap} onSelect={onSelectAsset} />
            <GlbModelGroup url="/models/worker_ppe.glb" position={[18.8, 0.12, 18.2]} rotationY={3.0} assetMap={assetMap} onSelect={onSelectAsset} />

            {extraGlbUrl && <GlbModelGroup url={extraGlbUrl} position={[0, 0, 0]} assetMap={assetMap} />}
            {!reducedMotion && <ContactShadows position={[0, 0.02, 0]} opacity={0.44} scale={110} blur={1.8} far={45} />}
          </Suspense>

          <Grid position={[0, -0.02, 0]} args={[180, 180]} cellSize={4} cellThickness={0.5} cellColor="#13233d" sectionSize={20} sectionThickness={1} sectionColor="#0e7490" fadeDistance={140} infiniteGrid />

          {showZones && <SafetyZones />}
          {show5gLinks && <FiveGPacketFlowArcs reducedMotion={reducedMotion} />}
          {showRfHeatmap && rfCells.length > 0 && <RfHeatmapOverlay cells={rfCells} elevation={rfElevation} />}
          {showWalkTest && walkPoints.length > 0 && <WalkTestTrajectory3D points={walkPoints} reducedMotion={reducedMotion} />}

          {showMarkers &&
            markers.map((m) => {
              const col = m.kind === "alert" ? "#EF4444" : m.kind === "camera" ? "#06B6D4" : STATUS_COLORS[m.status || "ONLINE"] || "#10B981";
              return (
                <group key={m.id} position={m.position}>
                  <mesh>
                    <sphereGeometry args={[0.55, 16, 16]} />
                    <meshStandardMaterial color={col} emissive={col} emissiveIntensity={1.6} />
                  </mesh>
                  {mode === "interactive" && <BillboardLabel text={m.label} color={col} position={[0, 1.8, 0]} />}
                </group>
              );
            })}

          {measurePts.length === 2 && <Line points={[measurePts[0], measurePts[1]]} color="#22D3EE" lineWidth={2.5} />}

          {mode === "hero" ? (
            <HeroCameraRig active reducedMotion={reducedMotion} scrollProgress={scrollProgress} />
          ) : (
            <>
              <OrbitControls makeDefault enableDamping={!reducedMotion} dampingFactor={0.07} maxPolarAngle={Math.PI / 2.04} minDistance={8} maxDistance={145} />
              <PresetCameraController presetId={cameraPreset} presetTrigger={presetTrigger} reducedMotion={reducedMotion} />
            </>
          )}
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
