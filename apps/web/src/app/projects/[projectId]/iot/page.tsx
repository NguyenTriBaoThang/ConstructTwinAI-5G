"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { RefreshCw, Send, ShieldCheck, Upload, Wifi, WifiOff } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api";
import { fmtDate } from "@/lib/utils";

const OFFLINE_KEY = "ctai_offline_queue_v1";

export default function ProjectIoTPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const qc = useQueryClient();
  const [selectedDev, setSelectedDev] = useState("DEV-EXC-01");
  const [msg, setMsg] = useState("");
  const [offlineMode, setOfflineMode] = useState(false);
  const [queue, setQueue] = useState<any[]>([]);
  const [fusionLog, setFusionLog] = useState<{ test: string; seq: number; applied: boolean; detail: string }[]>([]);
  const [lastIdemKey, setLastIdemKey] = useState<string>("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_KEY);
      if (raw) setQueue(JSON.parse(raw));
    } catch { /* ignore */ }
  }, []);

  const persistQueue = (next: any[]) => {
    setQueue(next);
    localStorage.setItem(OFFLINE_KEY, JSON.stringify(next));
  };

  const { data: devices = [], isLoading } = useQuery({ queryKey: ["devices", projectId], queryFn: () => apiFetch<any[]>(`/projects/${projectId}/devices`) });
  const { data: telemetry = [] } = useQuery({
    queryKey: ["telemetry", projectId, selectedDev],
    queryFn: () => apiFetch<any[]>(`/projects/${projectId}/telemetry?device_code=${encodeURIComponent(selectedDev)}&limit=40`),
  });

  const buildPayload = (spike: boolean) => ({
    device_code: selectedDev,
    sequence_num: Math.floor(Date.now() / 1000) % 100000,
    idempotency_key: `ui-sf:${selectedDev}:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`,
    temperature_c: spike ? 69.5 : 37.8,
    vibration_mms: spike ? 9.4 : 2.3,
    current_a: spike ? 31.2 : 18.5,
    voltage_v: 380.2,
    humidity_pct: 61.0,
    data_source: "SIMULATED",
    recorded_at: new Date().toISOString(),
  });

  const sendReading = async (spike: boolean) => {
    const p = buildPayload(spike);
    if (offlineMode) {
      persistQueue([...queue, p]);
      setMsg(`[OFFLINE BUFFER] Queued seq=${p.sequence_num} locally (${queue.length + 1} pending Store-and-Forward events).`);
      return;
    }
    try {
      const res = await apiFetch<any>(`/projects/${projectId}/telemetry`, { method: "POST", body: JSON.stringify(p) });
      setLastIdemKey(p.idempotency_key);
      setMsg(`Ingested reading -> Twin status fused as ${res.fused_status} (applied=${res.applied})`);
      qc.invalidateQueries({ queryKey: ["telemetry", projectId, selectedDev] });
      qc.invalidateQueries({ queryKey: ["devices", projectId] });
      qc.invalidateQueries({ queryKey: ["twin", projectId] });
    } catch (e: any) {
      persistQueue([...queue, p]);
      setMsg(`Link failed — auto-buffered to Offline Queue (${queue.length + 1} pending): ${e.message}`);
    }
  };

  const flushOfflineQueue = async () => {
    if (!queue.length) return;
    let applied = 0;
    let dedup = 0;
    const remaining: any[] = [];
    for (const item of queue) {
      try {
        const res = await apiFetch<any>(`/projects/${projectId}/telemetry`, { method: "POST", body: JSON.stringify(item) });
        if (res.applied) applied++;
        else dedup++;
      } catch {
        remaining.push(item);
      }
    }
    persistQueue(remaining);
    setOfflineMode(false);
    setMsg(`Store-and-Forward synced: ${applied} applied, ${dedup} duplicates suppressed, ${remaining.length} remaining.`);
    qc.invalidateQueries({ queryKey: ["telemetry", projectId, selectedDev] });
    qc.invalidateQueries({ queryKey: ["devices", projectId] });
    qc.invalidateQueries({ queryKey: ["twin", projectId] });
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.append("file", f);
    try {
      const res = await apiFetch<any>(`/projects/${projectId}/telemetry/import-csv`, { method: "POST", body: fd });
      setMsg(`REAL CSV imported: ${res.imported} applied, ${res.duplicates_suppressed} duplicates suppressed, ${res.skipped_unknown_device} skipped.`);
      qc.invalidateQueries({ queryKey: ["telemetry", projectId, selectedDev] });
      qc.invalidateQueries({ queryKey: ["devices", projectId] });
      qc.invalidateQueries({ queryKey: ["twin", projectId] });
    } catch (err: any) {
      setMsg(`CSV import error: ${err.message}`);
    }
  };

  const runFusionStressTest = async (kind: "duplicate" | "out_of_order" | "fresh") => {
    const seq = kind === "out_of_order" ? 1 : Math.floor(Date.now() / 1000) % 100000 + 50;
    const idem = kind === "duplicate" && lastIdemKey ? lastIdemKey : `aim7-stress:${selectedDev}:${Date.now()}`;
    try {
      const res = await apiFetch<any>(`/projects/${projectId}/telemetry`, {
        method: "POST",
        body: JSON.stringify({
          device_code: selectedDev,
          sequence_num: seq,
          idempotency_key: idem,
          temperature_c: kind === "out_of_order" ? 29.0 : 39.2,
          vibration_mms: kind === "out_of_order" ? 0.5 : 2.4,
          current_a: 18.8,
          voltage_v: 380.4,
          data_source: "SIMULATED",
        }),
      });
      if (kind === "fresh" || !lastIdemKey) setLastIdemKey(idem);
      setFusionLog((prev) => [
        {
          test: kind === "duplicate" ? "DUPLICATE_IDEMPOTENCY" : kind === "out_of_order" ? "OUT_OF_ORDER_SEQ" : "FRESH_ORDERED_PACKET",
          seq,
          applied: Boolean(res.applied),
          detail: res.applied ? `Accepted & fused -> ${res.fused_status}` : "Safely suppressed by AI-M7 guard (no twin corruption)",
        },
        ...prev.slice(0, 5),
      ]);
      qc.invalidateQueries({ queryKey: ["telemetry", projectId, selectedDev] });
    } catch (e: any) {
      setMsg(`AI-M7 stress test error: ${e.message}`);
    }
  };

  const chartData = telemetry.map((t: any, i: number) => ({
    idx: `#${t.sequence_num || i + 1}`,
    temp: t.temperature_c,
    vib: t.vibration_mms,
    curr: t.current_a,
  }));

  return (
    <AppShell projectId={projectId}>
      <PageHeader
        title="IoT Devices, Real CSV Import & Store-and-Forward Queue"
        subtitle="Import real SD-card CSV sensor logs, or disconnect to verify real client-side Store-and-Forward offline recovery with idempotency."
        badge={<Badge status={offlineMode ? "CRITICAL" : "ONLINE"}>{offlineMode ? `OFFLINE (${queue.length} QUEUED)` : "CONNECTED"}</Badge>}
        action={
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300 hover:bg-emerald-500/20">
              <Upload className="h-3.5 w-3.5" /> Import Real CSV
              <input type="file" accept=".csv" className="hidden" onChange={handleCsvUpload} />
            </label>
            <Button size="sm" variant={offlineMode ? "danger" : "outline"} onClick={() => setOfflineMode((v) => !v)}>
              {offlineMode ? <><WifiOff className="h-3.5 w-3.5" /> Disconnected</> : <><Wifi className="h-3.5 w-3.5" /> Simulate Disconnect</>}
            </Button>
            {queue.length > 0 && (
              <Button size="sm" onClick={flushOfflineQueue}><RefreshCw className="h-3.5 w-3.5" /> Reconnect & Sync ({queue.length})</Button>
            )}
          </div>
        }
      />

      {msg && <div className="mb-4 rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-2.5 text-xs text-cyan-200">{msg}</div>}

      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => sendReading(false)}><Send className="h-3.5 w-3.5" /> Send Normal (SIM)</Button>
        <Button size="sm" variant="secondary" onClick={() => sendReading(true)}>Trigger Vibration Spike (SIM)</Button>
      </div>

      {/* Real AI-M7 State Fusion Stress Lab */}
      <Card className="mb-5 border-cyan-500/25 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-sm font-semibold text-white">AI-M7 State Fusion Resilience Lab (Live Backend Proof)</h2>
            </div>
            <p className="text-[11px] text-slate-400">Verify real backend idempotency deduplication and out-of-order packet rejection on <code>{selectedDev}</code>.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={() => runFusionStressTest("fresh")}>1. Send Fresh Packet</Button>
            <Button size="sm" variant="outline" onClick={() => runFusionStressTest("duplicate")}>2. Replay Duplicate Key</Button>
            <Button size="sm" variant="outline" onClick={() => runFusionStressTest("out_of_order")}>3. Send Stale Out-of-Order (seq=1)</Button>
          </div>
        </div>
        {fusionLog.length > 0 && (
          <div className="space-y-1.5 text-xs">
            {fusionLog.map((row, idx) => (
              <div key={idx} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-navy-900 px-3 py-2">
                <span className="font-mono text-cyan-300">{row.test} (seq={row.seq})</span>
                <span className="text-slate-300">{row.detail}</span>
                <Badge status={row.applied ? "COMPLETED" : "WARNING"}>applied={String(row.applied)}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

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
                <div className="mt-1 text-[10px] text-slate-400">Src: <strong>{d.data_source}</strong> • Batt: {d.battery_pct ?? "—"}%</div>
                <div className="mt-0.5 text-[10px] text-slate-500">Seen: {fmtDate(d.last_seen_at)}</div>
              </button>
            ))}
          </div>

          <Card>
            <h2 className="mb-3 font-display text-sm font-semibold text-white">Telemetry Time-Series — {selectedDev}</h2>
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
