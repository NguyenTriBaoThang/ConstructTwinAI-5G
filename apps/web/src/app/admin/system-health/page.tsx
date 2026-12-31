"use client";

import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";

export default function AdminSystemHealthPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ["sys-health"], queryFn: () => apiFetch<any>("/admin/system-health") });

  return (
    <AppShell>
      <PageHeader title="System Health & Telemetry" subtitle="Live backend runtime diagnostics, database dialect, MQTT broker & WebSocket counts." />
      {isLoading ? <EmptyState message="Checking system health..." /> : error ? <EmptyState message={(error as Error).message} /> : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="API Status" value={data.api.toUpperCase()} sub="Production Prototype Runtime" accent="emerald" />
            <StatCard label="Database Dialect" value={data.database_dialect.toUpperCase()} accent="cyan" />
            <StatCard label="MQTT Bridge" value={data.mqtt_connected ? "CONNECTED" : "STANDBY"} sub={data.mqtt_enabled ? "Enabled" : "Disabled (REST mode)"} accent={data.mqtt_connected ? "emerald" : "amber"} />
            <StatCard label="Face Recognition" value={data.face_recognition_enabled ? "ENABLED" : "DISABLED"} sub="Privacy-by-design default" accent="emerald" />
          </div>
          <Card className="grid gap-3 sm:grid-cols-4 text-xs">
            <div><span className="text-slate-400">Users:</span> <strong className="font-mono text-white">{data.counts.users}</strong></div>
            <div><span className="text-slate-400">Organizations:</span> <strong className="font-mono text-white">{data.counts.organizations}</strong></div>
            <div><span className="text-slate-400">Projects:</span> <strong className="font-mono text-white">{data.counts.projects}</strong></div>
            <div><span className="text-slate-400">IoT Devices:</span> <strong className="font-mono text-white">{data.counts.devices}</strong></div>
          </Card>
          <Badge status="IMPLEMENTED">AI Detector Backend: {data.ai_detector_backend}</Badge>
        </div>
      )}
    </AppShell>
  );
}
