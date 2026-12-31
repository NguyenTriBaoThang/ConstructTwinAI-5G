import { afterEach, describe, expect, it, vi } from "vitest";
import { collectProbe, summarizeProfiles, type ProbeRun, type ProbeSamples } from "./linkProbe";

const bytes = 512 * 1024;
const collect = (signal = new AbortController().signal) =>
  collectProbe("https://field.example/network", "test", signal, () => {});

function mockProbe(failure?: "http" | "short" | "ack" | "echo") {
  let tick = 0;
  vi.spyOn(performance, "now").mockImplementation(() => ++tick);
  const request = vi.fn(async (url: string, options: RequestInit) => {
    options.signal?.throwIfAborted();
    const ts = new Date().toISOString();
    if (url.includes("size_kb")) {
      if (failure === "http") return new Response("Busy", { status: 503 });
      return new Response(new Uint8Array(failure === "short" ? 100 : bytes),
        { headers: { "Content-Type": "application/octet-stream" } });
    }
    if (options.body) {
      const length = (options.body as Uint8Array).byteLength;
      return Response.json({ ts, received_bytes: failure === "ack" && length > 1 ? 0 : length });
    }
    return Response.json(failure === "echo" ? {} : { ts });
  });
  vi.stubGlobal("fetch", request);
  return request;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("HTTP probe", () => {
  it("times complete responses, discards warmup and pairs each upload with an echo", async () => {
    const fetch = mockProbe();
    const result = await collect();
    expect(fetch).toHaveBeenCalledTimes(18);
    expect(result.block_bytes).toBe(bytes);
    expect(result.idle_ms).toHaveLength(5);
    expect(result.upload_ms).toHaveLength(5);
    expect(result.concurrent_ms).toHaveLength(5);
    expect(fetch.mock.calls.every(([, options]) => options.cache === "no-store")).toBe(true);
  });

  it.each(["http", "short", "ack", "echo"] as const)("rejects an invalid %s before saving", async problem => {
    mockProbe(problem);
    await expect(collect()).rejects.toThrow();
  });

  it("supports cancellation", async () => {
    mockProbe();
    const controller = new AbortController();
    const run = collect(controller.signal);
    controller.abort();
    await expect(run).rejects.toThrow();
  });
});

const samples: ProbeSamples = {
  block_bytes: bytes, idle_ms: [10, 11, 10, 14, 12], download_ms: 45,
  concurrent_ms: [51, 125, 46, 125, 100], upload_ms: [200, 100, 1000, 1000, 500],
};
const run = (profile: ProbeRun["profile"], timings = samples): ProbeRun => ({
  profile, id: "1", samples: timings, measured_at: "2026-12-31", campaign: "A01",
  source: "BROWSER_HTTP_V1", rtt_ms: 11.4, jitter_ms: 2, uplink_mbps: 7.49, downlink_mbps: 93.2,
});

it("matches deadlines and upload rates on the same round, independent of the network name", () => {
  const load = { cameras: 4, mbps: 2, deadline: 100 };
  expect(summarizeProfiles([], load)).toEqual([]);
  const rows = summarizeProfiles([run("5G"), run("WIFI"), run("5G")], load);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatchObject({ runs: 2, rounds: 10, matched: 4, late: 4, slow: 4, idle_p95_ms: 14,
    concurrent_p95_ms: 125, uplink_p10_mbps: 4.194304 });
  expect(rows[1]).toMatchObject({ runs: 1, matched: 2 });
  expect(summarizeProfiles([run("WIFI")], { ...load, cameras: 1, deadline: 125 })[0].matched).toBe(5);
});

it("uses pooled nearest ranks across runs, including tails", () => {
  const runs = Array.from({ length: 4 }, (_, i) => run("4G", {
    ...samples, concurrent_ms: Array.from({ length: 5 }, (_, j) => i * 5 + j + 1),
  }));
  expect(summarizeProfiles(runs, { cameras: 1, mbps: 2, deadline: 25 })[0].concurrent_p95_ms).toBe(19);
});
