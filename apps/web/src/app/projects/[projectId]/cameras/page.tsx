"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Cpu, Play, ShieldAlert, Sparkles, Square, Upload, Video, VideoOff } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

const DEFAULT_ZONE: [number, number][] = [
  [0.25, 0.25],
  [0.75, 0.25],
  [0.75, 0.92],
  [0.25, 0.92],
];

export default function ProjectCamerasPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const { data: cameras = [], isLoading, error } = useQuery({ queryKey: ["cameras", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/cameras`) });
  const { data: cvStatus } = useQuery({ queryKey: ["cv-status", projectId], queryFn: () => apiFetch<any>(`/projects/${projectId}/cv/status`) });

  const videoRef = useRef<HTMLVideoElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const lastBlobRef = useRef<Blob | null>(null);
  const inFlightRef = useRef(false);

  const [camActive, setCamActive] = useState(false);
  const [continuousLoop, setContinuousLoop] = useState(false);
  const [autoIncident, setAutoIncident] = useState(false);
  const [preferredBackend, setPreferredBackend] = useState<"auto" | "ppe_onnx" | "yolox_onnx" | "hog">("auto");
  const [confThresh, setConfThresh] = useState(0.25);
  const [detecting, setDetecting] = useState(false);
  const [benchmarking, setBenchmarking] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [benchResult, setBenchResult] = useState<any>(null);
  const [err, setErr] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const clearOverlay = () => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
  };

  useEffect(() => {
    return () => {
      const stream = videoRef.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const startWebcam = async () => {
    setErr("");
    clearOverlay();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360 }, audio: false });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      setPreviewUrl(null);
      setCamActive(true);
    } catch (e: any) {
      setErr(e?.message || "Could not access webcam. Use Test Sample PPE Photo or Upload Real Photo below.");
    }
  };

  const stopWebcam = () => {
    setContinuousLoop(false);
    const stream = videoRef.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamActive(false);
    clearOverlay();
  };

  const drawOverlays = (detData: any) => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cw = canvas.clientWidth || 640;
    const ch = canvas.clientHeight || 360;
    canvas.width = cw;
    canvas.height = ch;
    ctx.clearRect(0, 0, cw, ch);

    const srcW = detData?.image_size?.width || (camActive ? videoRef.current?.videoWidth : imgRef.current?.naturalWidth) || 640;
    const srcH = detData?.image_size?.height || (camActive ? videoRef.current?.videoHeight : imgRef.current?.naturalHeight) || 360;
    const scale = Math.min(cw / Math.max(1, srcW), ch / Math.max(1, srcH));
    const rw = srcW * scale;
    const rh = srcH * scale;
    const ox = (cw - rw) * 0.5;
    const oy = (ch - rh) * 0.5;

    ctx.strokeStyle = "#F59E0B";
    ctx.fillStyle = "rgba(245, 158, 11, 0.12)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    DEFAULT_ZONE.forEach(([x, y], i) => {
      const px = ox + x * rw;
      const py = oy + y * rh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    for (const d of detData.detections || []) {
      const [x1, y1, x2, y2] = d.bbox_norm;
      const inZone = (detData.zone_intrusions || []).some((z: any) => z.track_id === d.track_id);
      const bx = ox + x1 * rw;
      const by = oy + y1 * rh;
      const bw = (x2 - x1) * rw;
      const bh = (y2 - y1) * rh;
      const boxCol = inZone || d.cls.startsWith("no_")
        ? "#EF4444"
        : d.cls === "helmet" || d.cls === "safety_vest"
          ? "#10B981"
          : d.cls === "machinery" || d.cls === "vehicle" || d.cls === "safety_cone"
            ? "#F59E0B"
            : "#22D3EE";
      ctx.strokeStyle = boxCol;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = boxCol;
      ctx.font = "bold 12px monospace";
      ctx.fillText(`${d.cls}${d.track_id ? ` #${d.track_id}` : ""} ${Math.round(d.conf * 100)}%`, bx + 2, Math.max(14, by - 4));
    }
  };

  const runDetectionBlob = async (blob: Blob, filename = "frame.jpg") => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    lastBlobRef.current = blob;
    setDetecting(true);
    setErr("");
    try {
      const fd = new FormData();
      fd.append("file", blob, filename);
      fd.append("camera_key", "studio-real");
      fd.append("zone_polygon_json", JSON.stringify(DEFAULT_ZONE));
      fd.append("create_incident_on_intrusion", String(autoIncident));
      fd.append("preferred_backend", preferredBackend);
      fd.append("conf_threshold", String(confThresh));
      const res = await apiFetch<any>(`/projects/${projectId}/cv/detect`, { method: "POST", body: fd });
      setResult(res);
      drawOverlays(res);
      if (res.created_incident_id) {
        qc.invalidateQueries({ queryKey: ["safety", projectId] });
      }
    } catch (e: any) {
      setErr(e.message || "Detection failed.");
    } finally {
      inFlightRef.current = false;
      setDetecting(false);
    }
  };

  const runSamplePpeTest = async () => {
    stopWebcam();
    clearOverlay();
    setErr("");
    try {
      const resp = await fetch("/samples/ppe_demo_sample.jpg");
      if (!resp.ok) throw new Error("Sample photo not found.");
      const blob = await resp.blob();
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const nextUrl = URL.createObjectURL(blob);
      previewUrlRef.current = nextUrl;
      setPreviewUrl(nextUrl);
      await runDetectionBlob(blob, "ppe_demo_sample.jpg");
    } catch (e: any) {
      setErr(e.message || "Could not load sample PPE photo.");
    }
  };

  const runThreeEngineBenchmark = async () => {
    setBenchmarking(true);
    setErr("");
    try {
      let blob = lastBlobRef.current;
      if (!blob) {
        const resp = await fetch("/samples/ppe_demo_sample.jpg");
        blob = await resp.blob();
      }
      const fd = new FormData();
      fd.append("file", blob, "bench.jpg");
      fd.append("conf_threshold", String(confThresh));
      const res = await apiFetch<any>(`/projects/${projectId}/cv/benchmark`, { method: "POST", body: fd });
      setBenchResult(res);
    } catch (e: any) {
      setErr(e.message || "Real CV benchmark failed.");
    } finally {
      setBenchmarking(false);
    }
  };

  const captureWebcamFrame = () => {
    const v = videoRef.current;
    if (!v || !camActive || !v.videoWidth) return;
    const tmp = document.createElement("canvas");
    tmp.width = v.videoWidth;
    tmp.height = v.videoHeight;
    tmp.getContext("2d")?.drawImage(v, 0, 0);
    tmp.toBlob((blob) => {
      if (blob) runDetectionBlob(blob, "webcam.jpg");
    }, "image/jpeg", 0.85);
  };

  useEffect(() => {
    if (!camActive || !continuousLoop) return;
    const timer = setInterval(captureWebcamFrame, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camActive, continuousLoop, autoIncident, preferredBackend, confThresh]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopWebcam();
    clearOverlay();
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const nextUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
    runDetectionBlob(file, file.name);
  };

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="Real Neural PPE Safety Studio & Cameras"
        subtitle="Runs real ONNX Runtime Construction-PPE YOLOv8n (CC-BY-4.0), Megvii YOLOX-Nano (Apache-2.0), or OpenCV HOG + ByteTrackLite."
        badge={<Badge status="ONLINE">{cvStatus?.active_tier || "REAL_CV"}</Badge>}
      />

      {err && <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">{err}</div>}
      {error && <EmptyState message={(error as Error).message} />}

      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            {!camActive ? (
              <Button size="sm" onClick={startWebcam}><Video className="h-3.5 w-3.5" /> Start Real Webcam</Button>
            ) : (
              <>
                <Button size="sm" variant="secondary" onClick={captureWebcamFrame} disabled={detecting}>
                  <Camera className="h-3.5 w-3.5" /> {detecting ? "Detecting..." : "Capture Once"}
                </Button>
                <Button size="sm" variant={continuousLoop ? "danger" : "primary"} onClick={() => setContinuousLoop((v) => !v)}>
                  {continuousLoop ? <><Square className="h-3 w-3" /> Stop Live 1fps</> : <><Play className="h-3 w-3" /> Live 1fps Loop</>}
                </Button>
                <Button size="sm" variant="outline" onClick={stopWebcam}><VideoOff className="h-3.5 w-3.5" /> Stop</Button>
              </>
            )}
            <Button size="sm" variant="secondary" onClick={runSamplePpeTest} disabled={detecting}>
              <Sparkles className="h-3.5 w-3.5" /> Test Real PPE Sample
            </Button>
            <Button size="sm" variant="outline" onClick={runThreeEngineBenchmark} disabled={benchmarking}>
              <Cpu className="h-3.5 w-3.5" /> {benchmarking ? "Benchmarking 3 Models..." : "Benchmark 3 Real Engines"}
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500/60">
              <Upload className="h-3.5 w-3.5 text-cyan-400" /> Upload Real Photo
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select value={preferredBackend} onChange={(e) => setPreferredBackend(e.target.value as any)} className="rounded-lg border border-navy-700 bg-navy-900 px-2 py-1 text-xs">
              <option value="auto">Auto (PPE YOLOv8n)</option>
              <option value="ppe_onnx">PPE YOLOv8n ONNX (CC-BY-4.0)</option>
              <option value="yolox_onnx">YOLOX-Nano ONNX (Apache-2.0)</option>
              <option value="hog">OpenCV 4.14 HOG (CPU)</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-slate-300">
              <span>Conf:</span>
              <input type="range" min={0.15} max={0.75} step={0.05} value={confThresh} onChange={(e) => setConfThresh(parseFloat(e.target.value))} className="w-20 accent-cyan-400" />
              <span className="font-mono text-cyan-300">{confThresh.toFixed(2)}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input type="checkbox" checked={autoIncident} onChange={(e) => setAutoIncident(e.target.checked)} className="accent-amber-400" />
              Auto-incident
            </label>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="relative lg:col-span-2 aspect-video overflow-hidden rounded-xl border border-navy-700 bg-navy-950 flex items-center justify-center">
            <video ref={videoRef} muted playsInline className={`h-full w-full object-contain ${camActive ? "block" : "hidden"}`} />
            {previewUrl && !camActive && <img ref={imgRef} src={previewUrl} alt="Uploaded frame" className="h-full w-full object-contain" />}
            {!camActive && !previewUrl && (
              <div className="p-6 text-center text-xs text-slate-400">
                Click <strong>Test Real PPE Sample</strong> (CC-BY-4.0), <strong>Start Real Webcam</strong>, or <strong>Upload Real Photo</strong>.<br />
                Aspect-ratio aligned overlay draws exact bounding boxes &amp; restricted safety zone. Facial recognition is disabled.
              </div>
            )}
            <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" />
          </div>

          <div className="rounded-xl border border-navy-700 bg-navy-900/70 p-4 text-xs space-y-2.5">
            <div className="font-display font-semibold text-white flex items-center gap-1.5"><ShieldAlert className="h-4 w-4 text-amber-400" /> Inference Diagnostics</div>
            {!result ? (
              <p className="text-slate-400">Active tier: <code className="text-cyan-300">{cvStatus?.active_tier || "checking..."}</code>. Click <strong>Test Real PPE Sample</strong> or capture a frame.</p>
            ) : (
              <>
                <div><span className="text-slate-400">Backend:</span> <strong className="font-mono text-cyan-300">{result.backend}</strong></div>
                <div><span className="text-slate-400">Real Latency:</span> <strong className="font-mono text-emerald-300">{result.inference_ms} ms</strong></div>
                <div><span className="text-slate-400">Detections:</span> <strong className="font-mono text-white">{result.detections?.length ?? 0}</strong></div>
                <div><span className="text-slate-400">Zone Intrusions:</span> <strong className={`font-mono ${result.zone_intrusions?.length ? "text-red-400" : "text-emerald-300"}`}>{result.zone_intrusions?.length ?? 0}</strong></div>
                {result.detections?.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {result.detections.slice(0, 8).map((d: any, i: number) => (
                      <Badge key={i} status={d.cls === "helmet" || d.cls === "safety_vest" ? "COMPLETED" : d.cls.startsWith("no_") ? "CRITICAL" : "ONLINE"}>
                        {d.cls} {Math.round(d.conf * 100)}%
                      </Badge>
                    ))}
                  </div>
                )}
                {result.ppe_evaluations?.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[10px] font-mono uppercase text-cyan-300">Spatial PPE Compliance</div>
                    {result.ppe_evaluations.map((ev: any, idx: number) => (
                      <div key={idx} className="rounded border border-navy-700 bg-navy-950/70 p-2 text-[11px] flex flex-wrap items-center justify-between gap-1">
                        <span className="font-mono text-white">Worker #{ev.track_id ?? idx + 1}</span>
                        <div className="flex gap-1">
                          <Badge status={ev.has_helmet ? "COMPLETED" : "CRITICAL"}>{ev.has_helmet ? "Helmet OK" : "No Helmet"}</Badge>
                          <Badge status={ev.has_vest ? "COMPLETED" : "WARNING"}>{ev.has_vest ? "Vest OK" : "No Vest"}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="rounded border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">{result.ppe_note}</div>
                {result.created_incident_id && (
                  <div className="rounded border border-red-500/40 bg-red-500/10 p-2 text-[11px] text-red-200">
                    Created real SafetyIncident: <code>{result.created_incident_id.slice(0, 8)}</code> (PENDING_REVIEW)
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Real 3-Engine Head-to-Head CPU Benchmark Table */}
        {benchResult?.results && (
          <div className="mt-5 rounded-xl border border-cyan-500/30 bg-navy-900/80 p-4 overflow-x-auto">
            <div className="mb-2 flex items-center justify-between">
              <div className="font-display text-xs font-semibold text-white">Real Measured 3-Engine CPU Benchmark (Same Image Frame)</div>
              <Badge status="COMPLETED">REAL_CV_BENCHMARK</Badge>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-navy-700 text-[10px] uppercase text-slate-400">
                <tr><th className="py-1.5 pr-3">Model / Engine</th><th className="py-1.5 pr-3">PPE Support</th><th className="py-1.5 pr-3">Measured Latency</th><th className="py-1.5 pr-3">CPU FPS</th><th className="py-1.5">Detected Classes</th></tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {benchResult.results.map((r: any) => (
                  <tr key={r.key}>
                    <td className="py-1.5 pr-3 font-medium text-cyan-300">{r.label}</td>
                    <td className="py-1.5 pr-3"><Badge status={r.ppe_capable ? "COMPLETED" : "UNVERIFIED"}>{r.ppe_capable ? "10-CLASS PPE" : "GENERAL"}</Badge></td>
                    <td className="py-1.5 pr-3 font-mono text-emerald-300">{r.inference_ms} ms</td>
                    <td className="py-1.5 pr-3 font-mono">{r.fps} fps</td>
                    <td className="py-1.5 font-mono text-slate-300">{r.detected_classes?.join(", ") || "none"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {isLoading ? <EmptyState message="Loading cameras..." /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {cameras.map((c) => (
            <Card key={c.id} className="space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400"><Camera className="h-4 w-4" /></div>
                  <div>
                    <div className="font-mono text-xs text-cyan-400">{c.camera_code}</div>
                    <div className="font-display text-sm font-semibold text-white">{c.name}</div>
                  </div>
                </div>
                <Badge status={c.status}>{c.status}</Badge>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] text-slate-400">
                <Badge>{c.stream?.protocol || "WEBRTC"}</Badge>
                <Badge>{c.stream?.resolution || "1280x720"} @ {c.stream?.target_fps || 15}fps</Badge>
                <Badge status={c.is_calibrated ? "COMPLETED" : "UNVERIFIED"}>{c.is_calibrated ? "CALIBRATED" : "UNCALIBRATED"}</Badge>
                <Badge>Retention: {c.retention_days}d</Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
