"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, ShieldAlert, Upload, Video, VideoOff } from "lucide-react";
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
  const { data: cameras = [], isLoading } = useQuery({ queryKey: ["cameras", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/cameras`) });

  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [camActive, setCamActive] = useState(false);
  const [autoIncident, setAutoIncident] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const startWebcam = async () => {
    setErr("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360 }, audio: false });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setPreviewUrl(null);
      setCamActive(true);
    } catch (e: any) {
      setErr(e?.message || "Could not access webcam. You can upload any real photo below instead.");
    }
  };

  const stopWebcam = () => {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamActive(false);
  };

  const drawOverlays = (detData: any) => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw restricted zone polygon
    ctx.strokeStyle = "#F59E0B";
    ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    DEFAULT_ZONE.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x * canvas.width, y * canvas.height);
      else ctx.lineTo(x * canvas.width, y * canvas.height);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Draw real detections
    for (const d of detData.detections || []) {
      const [x1, y1, x2, y2] = d.bbox_norm;
      const inZone = (detData.zone_intrusions || []).some((z: any) => z.track_id === d.track_id);
      ctx.strokeStyle = inZone ? "#EF4444" : "#22D3EE";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x1 * canvas.width, y1 * canvas.height, (x2 - x1) * canvas.width, (y2 - y1) * canvas.height);
      ctx.fillStyle = inZone ? "#EF4444" : "#06B6D4";
      ctx.font = "bold 12px monospace";
      ctx.fillText(`${d.cls} #${d.track_id ?? "-"} ${Math.round(d.conf * 100)}%`, x1 * canvas.width + 2, Math.max(14, y1 * canvas.height - 4));
    }
  };

  const runDetectionBlob = async (blob: Blob, filename = "frame.jpg") => {
    setDetecting(true);
    setErr("");
    try {
      const fd = new FormData();
      fd.append("file", blob, filename);
      fd.append("camera_key", "studio-real");
      fd.append("zone_polygon_json", JSON.stringify(DEFAULT_ZONE));
      fd.append("create_incident_on_intrusion", String(autoIncident));
      const res = await apiFetch<any>(`/projects/${projectId}/cv/detect`, { method: "POST", body: fd });
      setResult(res);
      drawOverlays(res);
      if (res.created_incident_id) {
        qc.invalidateQueries({ queryKey: ["safety", projectId] });
      }
    } catch (e: any) {
      setErr(e.message || "Detection failed.");
    } finally {
      setDetecting(false);
    }
  };

  const captureWebcamFrame = () => {
    const v = videoRef.current;
    if (!v || !camActive) return;
    const tmp = document.createElement("canvas");
    tmp.width = v.videoWidth || 640;
    tmp.height = v.videoHeight || 360;
    tmp.getContext("2d")?.drawImage(v, 0, 0);
    tmp.toBlob((blob) => {
      if (blob) runDetectionBlob(blob, "webcam.jpg");
    }, "image/jpeg", 0.9);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopWebcam();
    setPreviewUrl(URL.createObjectURL(file));
    runDetectionBlob(file, file.name);
  };

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="Real Computer Vision Safety Studio & Cameras"
        subtitle="Runs REAL pixel-level inference (YOLO11/RT-DETR if weights in ai/weights/, else OpenCV 4.x HOG People Detector) + ByteTrackLite + Polygon Zone Intrusion."
        badge={<Badge status="ONLINE">REAL_CV BACKEND</Badge>}
      />

      {err && <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">{err}</div>}

      {/* REAL Live Webcam & Upload Inference Studio */}
      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap gap-2">
            {!camActive ? (
              <Button size="sm" onClick={startWebcam}><Video className="h-3.5 w-3.5" /> Start Real Webcam</Button>
            ) : (
              <>
                <Button size="sm" variant="secondary" onClick={captureWebcamFrame} disabled={detecting}>
                  <Camera className="h-3.5 w-3.5" /> {detecting ? "Detecting..." : "Capture & Detect"}
                </Button>
                <Button size="sm" variant="outline" onClick={stopWebcam}><VideoOff className="h-3.5 w-3.5" /> Stop</Button>
              </>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-500/60">
              <Upload className="h-3.5 w-3.5 text-cyan-400" /> Upload Real Photo
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input type="checkbox" checked={autoIncident} onChange={(e) => setAutoIncident(e.target.checked)} className="accent-amber-400" />
            Auto-create PENDING_REVIEW incident on zone intrusion
          </label>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="relative lg:col-span-2 aspect-video overflow-hidden rounded-xl border border-navy-700 bg-navy-950 flex items-center justify-center">
            <video ref={videoRef} muted playsInline className={`h-full w-full object-contain ${camActive ? "block" : "hidden"}`} />
            {previewUrl && !camActive && <img src={previewUrl} alt="Uploaded frame" className="h-full w-full object-contain" />}
            {!camActive && !previewUrl && (
              <div className="p-6 text-center text-xs text-slate-400">
                Click <strong>Start Real Webcam</strong> or <strong>Upload Real Photo</strong> to execute real OpenCV/YOLO inference.<br />
                Amber polygon marks the restricted safety zone. Facial recognition is disabled.
              </div>
            )}
            <canvas ref={overlayRef} width={640} height={360} className="pointer-events-none absolute inset-0 h-full w-full" />
          </div>

          <div className="rounded-xl border border-navy-700 bg-navy-900/70 p-4 text-xs space-y-2.5">
            <div className="font-display font-semibold text-white flex items-center gap-1.5"><ShieldAlert className="h-4 w-4 text-amber-400" /> Inference Diagnostics</div>
            {!result ? (
              <p className="text-slate-400">No frame analyzed yet.</p>
            ) : (
              <>
                <div><span className="text-slate-400">Backend:</span> <strong className="font-mono text-cyan-300">{result.backend}</strong></div>
                <div><span className="text-slate-400">Real Latency:</span> <strong className="font-mono text-emerald-300">{result.inference_ms} ms</strong></div>
                <div><span className="text-slate-400">Detections:</span> <strong className="font-mono text-white">{result.detections?.length ?? 0}</strong></div>
                <div><span className="text-slate-400">Zone Intrusions:</span> <strong className={`font-mono ${result.zone_intrusions?.length ? "text-red-400" : "text-emerald-300"}`}>{result.zone_intrusions?.length ?? 0}</strong></div>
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
      </Card>

      {/* Registered RTSP/WebRTC Cameras */}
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
