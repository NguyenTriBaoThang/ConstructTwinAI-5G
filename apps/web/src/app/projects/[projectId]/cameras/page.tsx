"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function ProjectCamerasPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: cameras = [], isLoading } = useQuery({ queryKey: ["cameras", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/cameras`) });

  return (
    <AppShell projectId={projectId}>
      <PageHeader title="Cameras & WebRTC Streaming" subtitle="MediaMTX-ready WebRTC endpoints, calibration status (required for distance estimation), and retention policies." />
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
              <div className="aspect-video flex items-center justify-center rounded-lg border border-dashed border-navy-700 bg-navy-950/90 p-4 text-center text-xs text-slate-400">
                <div>
                  <p className="font-mono text-slate-300">{c.stream?.endpoint_url || "No live stream attached"}</p>
                  <p className="mt-1 text-[11px]">Start MediaMTX profile (<code>docker compose --profile streaming up</code>) and publish RTSP/WebRTC feed.</p>
                </div>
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
