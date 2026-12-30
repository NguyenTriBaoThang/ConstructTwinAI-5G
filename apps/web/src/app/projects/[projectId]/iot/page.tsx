"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Send } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";
import { fmtDate } from "@/lib/utils";

export default function ProjectIoTPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const [selectedDev, setSelectedDev] = useState("DEV-EXC-01");
  const [msg, setMsg] = useState("");

  const { data: devices = [], isLoading } = useQuery({ queryKey: ["devices", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/devices`) });
  const { data: telemetry = [] } = useQuery({
    queryKey: ["telemetry", projectId, selectedDev],
    queryFn: () => apiFetch<any[]>(`/projects/${projectId}/telemetry?device_code=${encodeURIComponent(selectedDev)}&limit=40`),
  });

  const injectMut = useMutation({
    mutationFn: (spike: boolean) =>
      apiFetch(`/projects/${projectId}/telemetry`, {
        method: "POST",
        body: JSON.stringify({
          device_code: selectedDev,
          sequence_num: Math.floor(Date.now() / 1000) % 100000,
          idempotency_key: `ui-sim:${selectedDev}:${Date.now()}`,
          temperature_c: spike ? 69.5 : 37.8,
          vibration_mms: spike ? 9.4 : 2.3,
          current_a: spike ? 31.2 : 18.5,
          voltage_v: 380.2,
          humidity_pct: 61.0,
          data_source: "SIMULATED",
        }),
      }),
    onSuccess: (res: any) => {
      setMsg(`Ingested SIMULATED reading -> Digital Twin status fused as ${res.fused_status}`);
      qc.invalidateQueries({ queryKey: ["telemetry", projectId, selectedDev] });
      qc.invalidateQueries({ queryKey: ["devices", projectId] });
      qc.invalidateQueries({ queryKey: ["twin", projectId] });
    },
    onError: (e: any) => setMsg(e.message),
  });

  const chartData = telemetry.map((t: any, i: number) => ({
    idx: `#${t.sequence_num || i + 1}`,
    temp: t.temperature_c,
    vib: t.vibration_mms,
    curr: t.current_a,
  }));

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="IoT Devices & Telemetry"
        subtitle="ESP32 nodes connect via local Wi-Fi to a 5G CPE gateway/router (not native cellular modems)."
        badge={<Badge status="SIMULATED">SIMULATED DATA</Badge>}
        action={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => injectMut.mutate(false)}><Send className="h-3.5 w-3.5" /> Send Normal (SIM)</Button>
            <Button size="sm" variant="secondary" onClick={() => injectMut.mutate(true)}>Trigger Spike (SIM)</Button>
          </div>
        }
      />
      {msg && <div className="mb-4 rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-2.5 text-xs text-cyan-200">{msg}</div>}

      {isLoading ? <EmptyState message="Loading IoT devices..." /> : (
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-5">
            {devices.map((d) => (
              <button key={d.id} onClick={() => setSelectedDev(d.device_code)} className={`text-left rounded-xl border p-3.5 transition ${selectedDev === d.device_code ? "border-cyan-500 bg-cyan-500/10" : "border-navy-700 bg-navy-850 hover:border-navy-600"}`}>
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[11px] text-cyan-400">{d.device_code}</span>
                  <Badge status={d.status}>{d.status}</Badge>
                </div>
                <div className="mt-1 text-xs font-medium text-white truncate">{d.name}</div>
                <div className="mt-1 text-[10px] text-slate-400">Asset: {d.asset_code || "—"} • Batt: {d.battery_pct ?? "—"}%</div>
                <div className="mt-0.5 text-[10px] text-slate-500">Seen: {fmtDate(d.last_seen_at)}</div>
              </button>
            ))}
          </div>

          <Card>
            <h2 className="mb-3 font-display text-sm font-semibold text-white">Telemetry Time-Series — {selectedDev} (SIMULATED)</h2>
            {chartData.length === 0 ? (
              <EmptyState message="No telemetry recorded for this node yet." />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <XAxis dataKey="idx" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: "#0b1324", borderColor: "#192844", color: "#fff", fontSize: 12 }} />
                    <Legend />
                    <Line type="monotone" dataKey="temp" name="Temp (°C)" stroke="#F59E0B" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="vib" name="Vibration (mm/s)" stroke="#EF4444" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="curr" name="Current (A)" stroke="#06B6D4" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
