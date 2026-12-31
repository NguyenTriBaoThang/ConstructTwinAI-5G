"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Cable, Download, Loader2, Play, Radio, Server, Square } from "lucide-react";
import { apiFetch, getApiBase, getStoredTokens } from "@/lib/api";
import { collectProbe, summarizeProfiles, type LinkProfile, type ProbeHistory, type ProbePhase, type ProbeRun } from "@/lib/linkProbe";
import { useAppStore } from "@/store/useAppStore";
import { Button, Card } from "@/components/ui/Primitives";

const control = "mt-1.5 block w-full rounded-lg border border-slate-700 bg-navy-900 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400 disabled:text-slate-400";
const label = "text-xs font-medium text-slate-300";
const names = { WIFI: "Wi-Fi", "4G": "4G", "5G": "5G", LAN: "LAN", LOOPBACK: "Loopback" };

function LatencyChart({ run, vi }: { run: ProbeRun; vi: boolean }) {
  const { idle_ms: idle, concurrent_ms: busy } = run.samples;
  const high = Math.ceil(Math.max(...idle, ...busy));
  return (
    <figure data-testid="probe-chart">
      <figcaption className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
        <span className="font-semibold text-white">HTTP RTT · ms</span>
        <span><span className="text-cyan-400">●</span> {vi ? "Khi rảnh" : "Idle"}</span>
        <span><span className="text-amber-400">●</span> {vi ? "Khi tải lên" : "With upload"}</span>
      </figcaption>
      <div className="flex h-28 gap-2 border-b border-slate-700 bg-[linear-gradient(to_bottom,#94a3b820_1px,transparent_1px)] bg-[length:100%_25%]">
        {idle.map((ms, i) => (
          <div key={i} className="flex min-w-0 flex-1 items-end justify-center gap-1">
            {[ms, busy[i]].map((value, j) => (
              <div key={j} className={`relative w-1/3 max-w-8 rounded-t-sm transition-[height] duration-500 ${j ? "bg-amber-400" : "bg-cyan-400"}`}
                title={`${value.toFixed(2)} ms`} style={{ height: `${value * 78 / high}%` }}>
                <span className="absolute -top-4 left-1/2 hidden -translate-x-1/2 font-mono text-[10px] sm:block">{value.toFixed(0)}</span>
              </div>
            ))}
            <span className="sr-only">{ms.toFixed(2)} ms / {busy[i].toFixed(2)} ms</span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-around font-mono text-[10px] text-slate-500">{idle.map((_, i) => <span key={i}>0{i + 1}</span>)}</div>
    </figure>
  );
}

export function ProbePanel({ projectId, onApply }: { projectId: string; onApply: (run: ProbeRun) => void }) {
  const vi = useAppStore(s => s.locale === "vi");
  const t = (vn: string, en: string) => vi ? vn : en;
  const qc = useQueryClient();
  const [campaign, setCampaign] = useState("A01");
  const [draft, setDraft] = useState(campaign);
  const [profile, setProfile] = useState<LinkProfile>("UNKNOWN");
  const [phase, setPhase] = useState<ProbePhase | null>(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [cameras, setCameras] = useState(4);
  const [mbps, setMbps] = useState(2);
  const [deadline, setDeadline] = useState(150);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const path = `/projects/${projectId}/network`;
  const key = ["probe-runs", projectId, campaign];
  const history = useQuery({
    queryKey: key, queryFn: () => apiFetch<ProbeHistory>(`${path}/probe-runs?campaign=${campaign}`),
    refetchOnWindowFocus: false,
  });
  const data = history.data;
  const local = data && data.scope !== "UNVERIFIED";
  const network = data && data.scope !== "UNVERIFIED" ? data.scope : profile;
  const latest = data?.runs[0];
  const workload = { cameras, mbps, deadline };
  const summary = summarizeProfiles(data?.runs ?? [], workload);
  const name = (p: LinkProfile) => p === "UNKNOWN" ? t("Chưa rõ", "Unknown") : names[p];
  const status = {
    warmup: t("Khởi động", "Warming up"), idle: t("Đo RTT", "Testing RTT"),
    download: t("Tải xuống", "Downloading"), upload: t("Tải lên", "Uploading"), save: t("Lưu kết quả", "Saving"),
  };

  async function runTest() {
    const token = getStoredTokens().access;
    if (!token || !data?.can_write || controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    setError("");
    let saving = false;
    try {
      const samples = await collectProbe(getApiBase() + path, token, abort.signal, (p, n) => { setPhase(p); setStep(n); });
      abort.signal.throwIfAborted();
      saving = true;
      setPhase("save");
      const run = await apiFetch<ProbeRun>(`${path}/probe-runs`, {
        method: "POST", body: JSON.stringify({ campaign, profile: network, samples }),
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(30000)]),
      });
      qc.setQueryData<ProbeHistory>(key, { ...data, runs: [run, ...data.runs].slice(0, 100), truncated: data.truncated || data.runs.length >= 100 });
      void qc.invalidateQueries({ queryKey: ["network", projectId] });
    } catch (e) {
      if (!abort.signal.aborted) {
        if (saving) void history.refetch();
        const reason = e instanceof Error ? e.message : "";
        if (reason === "HTTP 401") void history.refetch();
        setError(reason === "HTTP 429" ? t("Đã đạt giới hạn yêu cầu. Thử lại sau một phút.", "Request limit reached. Retry in one minute.") :
          (saving ? t("Chưa xác nhận được việc lưu. Kiểm tra lịch sử.", "Save unconfirmed. Check history.")
          : t("Phép đo không hoàn tất. Không lưu mẫu thiếu.", "Incomplete test. No partial samples saved.")) + " " + reason);
      }
    } finally {
      controller.current = null;
      setPhase(null);
    }
  }

  function exportData() {
    if (!data) return;
    const report = {
      protocol: "BROWSER_HTTP_V1", project_id: projectId, exported_at: new Date().toISOString(),
      scope: data.scope, endpoint: data.endpoint, campaign, truncated: data.truncated,
      caveat: "Client timings. Access technology self-reported. Complete runs only. No packet loss or radio SLA measured.",
      workload: { cameras, mbps_per_camera: mbps, deadline_ms: deadline },
      method: "Nearest-rank percentiles. Matched = upload Mbps >= cameras * mbps_per_camera AND simultaneous HTTP echo <= deadline_ms.",
      summary, runs: data.runs,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `constructtwin-${campaign}-http.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section aria-label={t("Đo mạng", "Link test")} className="space-y-5">
      <div className="grid overflow-hidden rounded-2xl border border-cyan-900/80 bg-navy-850 lg:grid-cols-[minmax(300px,0.85fr)_1.35fr]">
        <div className="space-y-4 border-b border-cyan-900/60 bg-gradient-to-br from-cyan-900/25 to-transparent p-5 lg:border-b-0 lg:border-r lg:p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-cyan-300"><Radio size={16} /> HTTP · {t("Trình duyệt đến API", "Browser to API")}</div>
          <form className="grid grid-cols-2 gap-3" onSubmit={e => { e.preventDefault(); setCampaign(draft); setError(""); }}>
            <label className={label}>{t("Mã đợt đo", "Campaign")}
              <input data-testid="probe-campaign" className={control} value={draft} required maxLength={32} pattern="[A-Z0-9][A-Z0-9_\-]{0,31}" disabled={!!phase}
                onChange={e => setDraft(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))} />
            </label>
            <label className={label}>{t("Kết nối", "Connection")}
              <select className={control} disabled={!!phase || !!local || !data} value={network} onChange={e => setProfile(e.target.value as LinkProfile)}>
                {(local ? [network] : (["UNKNOWN", "5G", "4G", "WIFI"] as const)).map(p => <option value={p} key={p}>{name(p)}</option>)}
              </select>
            </label>
            {draft !== campaign && <Button type="submit" className="col-span-2" disabled={!draft}>{t("Mở đợt đo", "Open campaign")}</Button>}
          </form>
          <div className="space-y-1.5 text-xs leading-relaxed text-slate-400">
            <div className="flex items-center gap-2 font-mono text-slate-200"><Server size={14} /><span className="break-all">{data?.endpoint ?? "…"}</span></div>
            {data && (local
              ? <p className="text-amber-200">{t("Đích nội bộ. Kết quả chỉ phản ánh đường tới API này. Dùng API ngoài mạng nội bộ để thử 5G, 4G và Wi-Fi.", "Local target. Use an external API to compare 5G, 4G and Wi-Fi.")}</p>
              : <p>{t("Tự chọn nhãn mạng. Để đối chiếu, giữ nguyên thiết bị, vị trí và mã đợt đo khi đổi mạng.", "Network labels are self-reported. Keep the device, position and campaign fixed when switching networks.")}</p>)}
          </div>
          {history.isError ? <button className="text-sm text-rose-300" onClick={() => history.refetch()}>{t("Không tải được lịch sử. Thử lại", "History unavailable. Retry")}</button>
            : phase ? <Button className="w-full" variant="outline" disabled={phase === "save"} onClick={() => controller.current?.abort()}>
              <Loader2 size={15} className="animate-spin" /> {status[phase]} {phase === "idle" || phase === "upload" ? `${step}/5` : ""}
              {phase !== "save" && <><Square size={12} />{t("Dừng", "Stop")}</>}
            </Button> : <Button data-testid="probe-start" onClick={runTest} disabled={!data?.can_write || draft !== campaign || history.isFetching} className="w-full py-3">
              <Play size={15} fill="currentColor" />{data && !data.can_write ? t("Chỉ xem", "Read only") : t("Bắt đầu đo", "Run link test")}
            </Button>}
          <p className="text-[11px] text-slate-400">{t("Mỗi lần truyền khoảng 3 MiB dữ liệu ngẫu nhiên. Không truy cập camera.", "About 3 MiB of random data per run. No camera access.")}</p>
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
        </div>
        <div className="flex min-w-0 flex-col justify-center gap-5 p-5 lg:p-6" aria-live="polite">
          {latest ? <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-emerald-300">● MEASURED · {campaign} / {name(latest.profile)}</span>
              <time className="text-slate-400" dateTime={latest.measured_at}>{new Date(latest.measured_at).toLocaleString(vi ? "vi-VN" : "en-GB")}</time>
            </div>
            <LatencyChart run={latest} vi={vi} />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[[t("Tải lên", "Upload"), latest.uplink_mbps, "Mbps"], [t("Tải xuống", "Download"), latest.downlink_mbps, "Mbps"],
                [t("RTT rảnh TB", "Idle mean"), latest.rtt_ms, "ms"], ["Jitter", latest.jitter_ms, "ms"]].map(([title, value, unit]) =>
                <div key={title} className="text-xs text-slate-400">{title}<div className="mt-1"><strong className="font-mono text-lg font-medium text-white">{Number(value).toFixed(2)}</strong> {unit}</div></div>)}
            </div>
            <button className="flex items-center gap-1 self-start text-xs text-cyan-300 hover:underline disabled:opacity-50" disabled={!!phase} onClick={() => onApply(latest)}>
              {t("Dùng kết quả trong mô phỏng", "Use these results in simulation")}<ArrowUpRight size={14} />
            </button>
          </> : <div className="mx-auto max-w-sm py-6 text-center">
            <div className="mx-auto mb-5 flex w-40 items-center justify-center gap-2 text-cyan-400" aria-hidden="true">
              <Cable size={24} /><div className="flex-1 border-t border-dashed border-cyan-600" /><Server size={24} />
            </div>
            <h2 className="mb-2 font-display text-lg font-semibold text-white">{t("Độ trễ thay đổi thế nào khi tải lên?", "How does uploading affect latency?")}</h2>
            <p className="text-sm leading-relaxed text-slate-400">{t("Đo 5 lần khi rảnh và 5 lần đồng thời với tệp 512 KiB để xem mức trễ của yêu cầu nhỏ khi đường truyền bận.", "Compare five idle echoes with five echoes sent alongside 512 KiB uploads to see how small requests respond under load.")}</p>
          </div>}
        </div>
      </div>
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-white">{t("Đối chiếu theo tải camera", "Compare camera workloads")} <span className="ml-1 font-mono text-sm text-cyan-300">{cameras * mbps} Mbps</span></h2>
          <Button size="sm" variant="outline" disabled={!latest || !!phase} onClick={exportData} data-testid="probe-export"><Download size={14} />{t("Xuất mẫu gốc", "Export samples")} · JSON</Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { title: "Camera", value: cameras, set: setCameras, min: 1, max: 16, step: 1, unit: "" },
            { title: t("Bitrate mỗi camera", "Per camera"), value: mbps, set: setMbps, min: .5, max: 8, step: .5, unit: "Mbps" },
            { title: t("RTT tối đa", "RTT deadline"), value: deadline, set: setDeadline, min: 25, max: 500, step: 25, unit: "ms" },
          ].map(c => <label key={c.title} className={label}>
            <span className="flex justify-between">{c.title}<span className="font-mono text-cyan-300">{c.value} {c.unit}</span></span>
            <input type="range" className="mt-2 w-full accent-cyan-400" min={c.min} max={c.max} step={c.step} value={c.value} onChange={e => c.set(Number(e.target.value))} />
          </label>)}
        </div>
        <div className="mt-4 divide-y divide-navy-700 border-y border-navy-700">
          {summary.map(s => (
            <div key={s.profile} data-testid="profile-summary" className="grid grid-cols-2 items-center gap-3 py-4 text-xs text-slate-400 md:grid-cols-[1fr_1fr_1.5fr_1.5fr]">
              <div><strong className="text-sm text-white">{name(s.profile)}</strong> · {s.runs} {t("lần đo", "runs")}</div>
              <div>UL p10 <div className="font-mono text-sm text-white">{s.uplink_p10_mbps.toFixed(2)} Mbps</div></div>
              <div>RTT p95 · {t("rảnh / tải", "idle / busy")}<div className="font-mono text-sm text-white">{s.idle_p95_ms.toFixed(1)} / {s.concurrent_p95_ms.toFixed(1)} ms</div></div>
              <div>
                <div className="flex justify-between gap-1">{t("Đạt cả hai", "Matched")} <strong className="text-white">{s.matched}/{s.rounds}</strong></div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-700"><div className="h-full bg-emerald-400 transition-[width]" style={{ width: `${100 * s.matched / s.rounds}%` }} /></div>
              </div>
              {(s.slow > 0 || s.late > 0) && <p className="col-span-full text-amber-200">
                {s.slow > 0 && t(`${s.slow} lượt thiếu băng thông. Thử giảm bitrate. `, `${s.slow} slow uploads. Try a lower bitrate. `)}
                {s.late > 0 && t(`${s.late} lượt trễ. Ưu tiên xử lý tại biên và hoãn gửi video.`, `${s.late} late echoes. Prioritize edge processing and defer video.`)}
              </p>}
            </div>
          ))}
          {!latest && <p className="py-4 text-sm text-slate-400">{t("Chưa có dữ liệu trong đợt", "No readings in campaign")} {campaign}.</p>}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          {t("Một lượt đạt khi đủ tốc độ tải lên và RTT đồng thời không vượt ngưỡng. Chỉ tính lần đo hoàn tất. Đây là phép thử HTTP ngắn, không đo mất gói, QoS hay độ trễ vô tuyến.", "A match requires sufficient upload speed and a concurrent echo within the deadline. Complete runs only. This short HTTP test cannot establish packet loss, QoS or radio latency.")}
          {data?.truncated && t(" Hiển thị 100 lần đo mới nhất.", " Showing the latest 100 runs.")}
        </p>
      </Card>
    </section>
  );
}
