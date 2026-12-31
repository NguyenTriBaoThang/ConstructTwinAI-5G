const BLOCK_BYTES = 512 * 1024;
const ROUNDS = 5;

export type LinkProfile = "LOOPBACK" | "LAN" | "5G" | "4G" | "WIFI" | "UNKNOWN";
export type ProbeSamples = {
  block_bytes: number;
  idle_ms: number[];
  concurrent_ms: number[];
  upload_ms: number[];
  download_ms: number;
};
export type ProbeRun = {
  id: string;
  profile: LinkProfile;
  measured_at: string;
  campaign: string;
  source: "BROWSER_HTTP_V1";
  samples: ProbeSamples;
  rtt_ms: number;
  jitter_ms: number;
  uplink_mbps: number;
  downlink_mbps: number;
};
export type ProbeHistory = {
  endpoint: string;
  scope: "LOOPBACK" | "LAN" | "UNVERIFIED";
  can_write: boolean;
  truncated: boolean;
  campaign: string;
  runs: ProbeRun[];
};
export type Workload = { cameras: number; mbps: number; deadline: number };

export const phases = ["warmup", "idle", "download", "upload", "save"] as const;
export type ProbePhase = (typeof phases)[number];

export async function collectProbe(
  url: string, token: string, signal: AbortSignal, progress: (phase: ProbePhase, step: number) => void,
): Promise<ProbeSamples> {
  // No camera data. Avoid compressible zero-filled payloads.
  const payload = new Uint8Array(BLOCK_BYTES);
  for (let offset = 0; offset < payload.length; offset += 65536) {
    crypto.getRandomValues(payload.subarray(offset, offset + 65536));
  }
  const stop = new AbortController();
  const timed = async (kind: "ping" | "upload" | "download", body?: Uint8Array<ArrayBuffer>) => {
    const timeout = setTimeout(() => stop.abort(new Error("timeout")), 30000);
    try {
      const headers = new Headers({ Authorization: `Bearer ${token}` });
      if (body) headers.set("Content-Type", "application/octet-stream");
      const path = body ? "probe-upload" : kind === "download" ? "probe-ping?size_kb=512" : "probe-ping";
      const start = performance.now();
      const response = await fetch(`${url}/${path}`, {
        method: body ? "POST" : "GET", headers, body, cache: "no-store", redirect: "error",
        signal: AbortSignal.any([signal, stop.signal]),
      });
      if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
      if (kind === "download") {
        if (!response.headers.get("content-type")?.includes("application/octet-stream")
            || (await response.arrayBuffer()).byteLength !== BLOCK_BYTES) throw new Error("download");
      } else {
        const ack = await response.json();
        if (typeof ack?.ts !== "string" || !Number.isFinite(Date.parse(ack.ts))) throw new Error("echo");
        if (body && ack.received_bytes !== body.byteLength) throw new Error("upload");
      }
      const elapsed = performance.now() - start;
      if (!(elapsed > 0 && elapsed <= 30000)) throw new Error("timing");
      return elapsed;
    } finally {
      clearTimeout(timeout);
    }
  };

  try {
    // Reuse the same URLs to avoid a fresh CORS preflight on every echo.
    progress("warmup", 0);
    await timed("ping");
    await timed("upload", payload.subarray(0, 1));
    const idle_ms: number[] = [], upload_ms: number[] = [], concurrent_ms: number[] = [];
    for (let i = 0; i < ROUNDS; i++) {
      progress("idle", i + 1);
      idle_ms.push(await timed("ping"));
    }
    progress("download", 0);
    const download_ms = await timed("download");
    for (let i = 0; i < ROUNDS; i++) {
      progress("upload", i + 1);
      const [upload, echo] = await Promise.all([timed("upload", payload), timed("ping")]);
      upload_ms.push(upload);
      concurrent_ms.push(echo);
    }
    return { block_bytes: BLOCK_BYTES, idle_ms, upload_ms, concurrent_ms, download_ms };
  } finally {
    stop.abort(); // Cancel the paired request on a partial failure.
  }
}

function percentile(values: number[], fraction: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(fraction * sorted.length) - 1];
}

export function summarizeProfiles(runs: ProbeRun[], workload: Workload) {
  const groups = new Map<LinkProfile, ProbeRun[]>();
  for (const run of runs) {
    const group = groups.get(run.profile) ?? [];
    group.push(run);
    groups.set(run.profile, group);
  }
  const needed = workload.cameras * workload.mbps;
  return Array.from(groups, ([profile, group]) => {
    const idle = group.flatMap(r => r.samples.idle_ms);
    const echoes = group.flatMap(r => r.samples.concurrent_ms);
    const rates = group.flatMap(({ samples }) => samples.upload_ms.map(ms => samples.block_bytes * 8 / (1000 * ms)));
    const matched = rates.filter((rate, i) => rate >= needed && echoes[i] <= workload.deadline).length;
    return {
      profile, runs: group.length, rounds: rates.length, matched,
      idle_p95_ms: percentile(idle, 0.95), concurrent_p95_ms: percentile(echoes, 0.95),
      uplink_p10_mbps: percentile(rates, 0.10),
      late: echoes.filter(ms => ms > workload.deadline).length,
      slow: rates.filter(rate => rate < needed).length,
    };
  });
}
