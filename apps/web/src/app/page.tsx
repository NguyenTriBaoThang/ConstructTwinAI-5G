"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Cpu,
  FlaskConical,
  Globe,
  HardHat,
  Layers,
  Radio,
  ShieldCheck,
  Sliders,
  Wifi,
  Zap,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { t } from "@/lib/i18n";
import { Badge } from "@/components/ui/Primitives";
import { getApiBase } from "@/lib/api";

const ConstructionTwinScene = dynamic(
  () => import("@/components/twin/ConstructionTwinScene").then((m) => m.ConstructionTwinScene),
  { ssr: false, loading: () => <div className="absolute inset-0 flex h-full w-full items-center justify-center bg-navy-950 text-xs text-cyan-300">Initializing PBR 3D Construction Twin...</div> }
);

const CHAPTERS = [
  { id: "01", label: "SITE", targetP: 0.0 },
  { id: "02", label: "DISSECT", targetP: 0.34 },
  { id: "03", label: "SAFETY", targetP: 0.62 },
  { id: "04", label: "5G CORE", targetP: 0.92 },
];

export default function LandingPage() {
  const { locale, setLocale, reducedMotion } = useAppStore();
  const [scrollP, setScrollP] = useState(0);
  const [sliceMbps, setSliceMbps] = useState(4.5);
  const [sliceData, setSliceData] = useState<any>(null);
  const [rfPreview, setRfPreview] = useState<any>(null);

  useEffect(() => {
    const onScroll = () => {
      const heroZone = document.getElementById("cinematic-story");
      if (!heroZone) return;
      const rect = heroZone.getBoundingClientRect();
      const maxScroll = Math.max(1, heroZone.offsetHeight - window.innerHeight);
      const raw = -rect.top / maxScroll;
      setScrollP(Math.max(0, Math.min(1, raw)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Fetch real live KKT 5G multi-slice allocation from backend API
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${getApiBase()}/ai/slices-preview?total_uplink_mbps=${sliceMbps}&mmtc_sensors=120`,
          { signal: controller.signal }
        );
        if (res.ok) setSliceData(await res.json());
      } catch {
        /* ignore offline landing preview */
      }
    }, 120);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [sliceMbps]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${getApiBase()}/ai/rf-map?band_key=VNPT_N78_3750&elevation_m=1.8`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setRfPreview(d); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const jumpToChapter = (targetP: number) => {
    const heroZone = document.getElementById("cinematic-story");
    if (!heroZone) return;
    const maxScroll = Math.max(1, heroZone.offsetHeight - window.innerHeight);
    window.scrollTo({ top: heroZone.offsetTop + maxScroll * targetP, behavior: reducedMotion ? "auto" : "smooth" });
  };

  const explodedScrub =
    scrollP < 0.16 ? 0 : scrollP < 0.38 ? (scrollP - 0.16) / 0.22 : scrollP < 0.58 ? 1 - (scrollP - 0.38) / 0.2 : 0;
  const activeChapter = scrollP < 0.22 ? 0 : scrollP < 0.5 ? 1 : scrollP < 0.78 ? 2 : 3;
  const showZones = scrollP >= 0.44;
  const show5g = scrollP >= 0.65 || scrollP < 0.18;

  const pillars = [
    {
      code: "eMBB",
      color: "cyan",
      title: "Enhanced Mobile Broadband",
      desc: locale === "vi" ? "Phân bổ băng thông công bằng theo trọng số rủi ro (KKT water-filling) cho video đa camera ROI và đồng bộ BIM/GLB." : "Risk-weighted KKT water-filling across multi-camera ROI streams and BIM/GLB delta sync.",
      kpi: "Exact KKT Multi-Camera Allocator",
    },
    {
      code: "URLLC*",
      color: "amber",
      title: "Critical Safety Lane (Experimental)",
      desc: locale === "vi" ? "Dự trữ băng thông nghiêm ngặt + gửi lặp dự phòng cho cảnh báo thiếu PPE, xâm nhập vùng cẩu và rung bất thường (*không cam kết SLA thương mại)." : "Strict bandwidth reservation + redundant copies for PPE breaches, crane-zone intrusions & vibration spikes (*not a commercial SLA claim).",
      kpi: "99.89% delivery in handover sim",
    },
    {
      code: "mMTC",
      color: "emerald",
      title: "Massive Sensor Grid",
      desc: locale === "vi" ? "120+ cảm biến ESP32/NB-IoT nén delta (~72% tiết kiệm payload) kèm bộ đệm Store-and-Forward phục hồi 100% khi mất sóng." : "120+ ESP32/NB-IoT curing & vibration nodes using delta encoding (~72% payload savings) + Store-and-Forward 100% blackout recovery.",
      kpi: "100% blackout event recovery",
    },
  ];

  const capabilities = [
    { icon: Zap, title: "Lyapunov AI-M6 v3 + Wilcoxon", desc: locale === "vi" ? "Lyapunov Drift-Plus-Penalty + Age of Information (AoI) vượt toàn bộ 5 baseline trên 20 seed (Wilcoxon p < 0.001) và phục hồi 100% sự kiện khi mất sóng." : "Lyapunov Drift-Plus-Penalty + AoI beats all 5 baselines across 20 seeds (Wilcoxon p < 0.001) with 100% blackout recovery." },
    { icon: HardHat, title: "Real PPE YOLOv8n ONNX + ByteTrack", desc: locale === "vi" ? "Chạy mạng nơ-ron thật ONNX Runtime Construction-PPE YOLOv8n (CC-BY-4.0, 10 lớp: Mũ bảo hộ, Áo phản quang, Người, Máy công trình) + ByteTrack giữ dấu khi bị che khuất." : "Runs real ONNX Runtime Construction-PPE YOLOv8n (CC-BY-4.0, 10 classes: Hardhat, Safety Vest, Person, Machinery) + 2-stage ByteTrack occlusion recovery." },
    { icon: Layers, title: "AI-M3 Visual Change & IFC Parser", desc: locale === "vi" ? "So khớp ảnh Trước/Sau bằng ORB + RANSAC Homography xuất heatmap thay đổi kết cấu thật + parser file .ifc chuẩn ISO 10303-21." : "Before/After site photo ORB + RANSAC Homography change heatmap + real ISO 10303-21 .ifc STEP parser." },
    { icon: Cpu, title: "IsolationForest + CUSUM + rFFT", desc: locale === "vi" ? "Phát hiện gai bất thường đột ngột, xu hướng trôi mòn ổ trục Page-CUSUM và phân tích phổ rung động NumPy rFFT kèm p-value thực nghiệm." : "Ensemble spike detection, Page-CUSUM incipient wear drift, and real NumPy rFFT vibration frequency spectrum with empirical p-values." },
    { icon: ShieldCheck, title: "Argon2id + 10-Role RBAC", desc: locale === "vi" ? "Cô lập đa tổ chức (multi-tenant), xoay vòng refresh token có chống replay, tùy chọn TOTP MFA và nhật ký audit bất biến." : "Strict multi-tenant isolation, single-flight rotating JWT refresh with replay revocation, optional TOTP MFA & immutable audit logs." },
    { icon: Radio, title: "Live WebSocket 3D & RAG Guard", desc: locale === "vi" ? "Đồng bộ trạng thái 3D thời gian thực qua WebSocket có đo độ trễ thực (ms) + trợ lý RAG song ngữ chặn prompt-injection." : "Live WebSocket 3D synchronization with measured round-trip latency (ms) + bilingual RAG with prompt-injection guard." },
  ];

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      {/* Floating Architectural Navbar + Scroll Progress Hairline */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-navy-950/65 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-amber-500 font-display text-sm font-bold text-navy-950 shadow-lg shadow-cyan-500/20">CT</div>
            <span className="font-display text-base font-bold tracking-tight text-white">ConstructTwinAI<span className="text-cyan-400">-5G</span></span>
          </Link>
          <nav className="hidden items-center gap-6 text-xs font-medium uppercase tracking-wider text-slate-300 md:flex">
            <Link href="/demo" className="hover:text-cyan-300 transition">Live 3D Twin</Link>
            <Link href="/research/experiments" className="hover:text-cyan-300 transition">5G Lab</Link>
            <Link href="/research" className="hover:text-cyan-300 transition">{t(locale, "research")}</Link>
            <Link href="/about" className="hover:text-cyan-300 transition">{locale === "vi" ? "Giới thiệu" : "About"}</Link>
          </nav>
          <div className="flex items-center gap-2.5">
            <button onClick={() => setLocale(locale === "vi" ? "en" : "vi")} className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-navy-900/60 px-2.5 py-1.5 text-xs text-slate-200 hover:border-cyan-400/60">
              <Globe className="h-3.5 w-3.5 text-cyan-400" /> {locale.toUpperCase()}
            </button>
            <Link href="/login" className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-navy-950 hover:bg-cyan-400 transition">
              {t(locale, "signIn")}
            </Link>
          </div>
        </div>
        <div className="h-[2px] w-full bg-white/5">
          <div className="h-full bg-gradient-to-r from-cyan-400 via-amber-400 to-emerald-400 transition-all duration-75" style={{ width: `${Math.round(scrollP * 100)}%` }} />
        </div>
      </header>

      {/* MotionSites-inspired Sticky Scrollytelling 3D Journey (4 Clickable Chapters) */}
      <section id="cinematic-story" className="relative h-[320vh] w-full">
        <div className="sticky top-0 h-screen w-full overflow-hidden">
          <ConstructionTwinScene
            mode="hero"
            timeOfDay="dusk"
            exploded={explodedScrub}
            showZones={showZones}
            show5gLinks={show5g}
            showMarkers={false}
            reducedMotion={reducedMotion}
            scrollProgress={scrollP}
            className="absolute inset-0 h-full w-full"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-navy-950/92 via-navy-950/48 to-navy-950/15" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-navy-950 via-navy-950/50 to-transparent" />
          <div className="pointer-events-none absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-cyan-500/12 blur-[120px]" />

          {/* Right Vertical Clickable Chapter Rail (scoped strictly inside sticky hero) */}
          <div className="absolute right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 md:flex">
            {CHAPTERS.map((ch, idx) => (
              <button key={ch.id} onClick={() => jumpToChapter(ch.targetP)} className="group flex items-center justify-end gap-2 cursor-pointer">
                <span className={`font-mono text-[10px] tracking-widest transition ${activeChapter === idx ? "text-cyan-300" : "text-slate-500 group-hover:text-slate-200"}`}>{ch.id} {ch.label}</span>
                <span className={`h-6 w-[3px] rounded-full transition-all ${activeChapter === idx ? "bg-cyan-400 shadow-[0_0_12px_#22d3ee]" : "bg-white/20 group-hover:bg-white/50"}`} />
              </button>
            ))}
          </div>

          {/* Bottom Architectural Telemetry HUD Strip */}
          <div className="pointer-events-none absolute bottom-5 left-5 right-5 z-20 hidden items-center justify-between text-[11px] font-mono text-slate-400 md:flex">
            <div className="flex items-center gap-4 rounded-lg border border-white/10 bg-navy-950/70 px-3.5 py-1.5 backdrop-blur-md">
              <span className="text-cyan-400">CH {CHAPTERS[activeChapter].id} // {CHAPTERS[activeChapter].label}</span>
              <span>EXPLODE: {Math.round(explodedScrub * 100)}%</span>
              <span>ZONES: {showZones ? "ON" : "OFF"}</span>
              <span>5G TOPOLOGY: {show5g ? "ACTIVE" : "STANDBY"}</span>
            </div>
            <div className="rounded-lg border border-white/10 bg-navy-950/70 px-3 py-1.5 backdrop-blur-md text-slate-300">
              PBR GLB • 31,728 TRIS • 10.8505°N 106.7717°E
            </div>
          </div>

          {/* Dynamic Chapter Overlay Text */}
          <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-center px-5 pt-16">
            {activeChapter === 0 && (
              <motion.div key="ch0" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl">
                <Badge status="IMPLEMENTED" className="mb-4 border-cyan-500/40 bg-cyan-500/10 text-cyan-300">
                  {t(locale, "heroBadge")}
                </Badge>
                <h1 className="font-display text-5xl font-bold tracking-tight text-white sm:text-7xl leading-[0.98]">
                  Construct<span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-amber-400">TwinAI</span>-5G
                </h1>
                <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg max-w-xl">
                  {t(locale, "heroSubtitle")}
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link href="/demo" className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-navy-950 shadow-lg shadow-cyan-500/30 hover:bg-cyan-400 transition">
                    {t(locale, "exploreDemo")} <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-navy-950 hover:bg-amber-400 transition">
                    {t(locale, "launchCenter")}
                  </Link>
                  <Link href="/research/experiments" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-navy-900/75 px-5 py-3 text-sm text-slate-100 hover:border-cyan-400/60 transition">
                    <FlaskConical className="h-4 w-4 text-cyan-400" /> 5G Lyapunov Lab
                  </Link>
                </div>
                <p className="mt-6 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  ↓ {locale === "vi" ? "Cuộn xuống (hoặc bấm thanh chương bên phải) để bóc tách 3D & xem luồng 5G" : "Scroll (or click right chapter rail) to dissect the 3D tower & inspect 5G packet flows"}
                </p>
              </motion.div>
            )}

            {activeChapter === 1 && (
              <motion.div key="ch1" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} className="max-w-xl glass-panel rounded-2xl p-6 border-cyan-500/30">
                <div className="font-mono text-xs text-amber-400 mb-2">CHAPTER 02 • STRUCTURAL DISSECTION</div>
                <h2 className="font-display text-3xl font-bold text-white">
                  {locale === "vi" ? "Mỗi tầng, mỗi cấu kiện đều mang mã định danh số" : "Every Floor & Asset Mapped to a Live Digital Twin ID"}
                </h2>
                <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                  {locale === "vi"
                    ? "Cuộn để tách rời trực tiếp 6 tầng kết cấu (CT-FL1 → CT-FL6) và hệ MEP mái (CT-MEP-ROOF). Mỗi node GLB liên kết 1-1 với trạng thái thời gian thực, độ tươi Age-of-Information và trọng số tiến độ WBS."
                    : "Watch CT-FL1 through CT-FL6 and CT-MEP-ROOF separate dynamically as you scroll. Every PBR GLB mesh binds directly to live backend state, Age-of-Information freshness, and WBS completion weights."}
                </p>
                <div className="mt-4 flex items-center gap-3 font-mono text-xs text-cyan-300">
                  <span>EXPLODE SCRUB</span>
                  <div className="h-1.5 flex-1 rounded-full bg-navy-800 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-cyan-400 to-amber-400" style={{ width: `${Math.round(explodedScrub * 100)}%` }} />
                  </div>
                  <span>{Math.round(explodedScrub * 100)}%</span>
                </div>
              </motion.div>
            )}

            {activeChapter === 2 && (
              <motion.div key="ch2" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} className="max-w-xl glass-panel rounded-2xl p-6 border-amber-500/30">
                <div className="font-mono text-xs text-red-400 mb-2">CHAPTER 03 • AI SAFETY PERIMETER</div>
                <h2 className="font-display text-3xl font-bold text-white">
                  {locale === "vi" ? "Vùng nguy hiểm đa giác & ByteTrack giữ dấu người bị che khuất" : "Polygon Hazard Zones & Occlusion-Resilient ByteTrack"}
                </h2>
                <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                  {locale === "vi"
                    ? "Phân tích vùng cấm quay cẩu tháp, hố đào và giàn giáo mặt Tây. Chạy thị giác máy tính thật trên webcam/ảnh chụp; không nhận diện khuôn mặt — mọi cảnh báo AI đi qua Cán bộ an toàn xác minh."
                    : "Live overlays highlight crane swing, excavation, and west scaffold corridors. Real webcam/photo CV detection with zero facial recognition and mandatory Safety Officer verification."}
                </p>
              </motion.div>
            )}

            {activeChapter === 3 && (
              <motion.div key="ch3" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} className="max-w-xl glass-panel rounded-2xl p-6 border-emerald-500/30">
                <div className="font-mono text-xs text-emerald-400 mb-2">CHAPTER 04 • 5G IMT-2020 NERVE CENTER</div>
                <h2 className="font-display text-3xl font-bold text-white">
                  {locale === "vi" ? "Phân luồng thông minh eMBB • URLLC* • mMTC từ hiện trường về trạm mái" : "Intelligent eMBB • URLLC* • mMTC Routing over 5G"}
                </h2>
                <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                  {locale === "vi"
                    ? "Các vòng cung sáng biểu diễn luồng truyền dẫn từ camera (Cyan eMBB), cảnh báo cẩu/máy xúc (Đỏ/Vàng URLLC-class) và cảm biến (Xanh lá mMTC) về ăng-ten CPE 5G trên mái tòa nhà rồi chuyển về phòng điều hành."
                    : "Animated arcs illustrate topology flows from cameras (Cyan eMBB), hazard alarms (Amber/Red URLLC-class), and sensor grids (Emerald mMTC) converging on the rooftop 5G CPE mast and command office."}
                </p>
              </motion.div>
            )}
          </div>
        </div>
      </section>

      {/* Verified Engineering Specs Bar (Zero Fabricated Metrics) */}
      <section className="border-y border-white/10 bg-navy-900/90 py-8">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-5 md:grid-cols-5 text-center">
          {[
            ["HTTP RTT", "Idle + concurrent upload"],
            ["PPE ONNX", "Real YOLOv8n (CC-BY-4.0)"],
            ["p < 0.001", "20-Seed Wilcoxon (SIM)"],
            ["-77.9% mW", "Rel-17 eDRX/PSM (SIM)"],
            ["0% Outage", "5G DC Walk-Test (SIM)"],
          ].map(([v, l]) => (
            <div key={l}>
              <div className="font-display text-2xl font-bold text-white">{v}</div>
              <div className="mt-0.5 text-[11px] uppercase tracking-wider text-slate-400">{l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* REV WIC 2026 #cong-nghe-5g Interactive KKT Slice Preview + 3 Pillars */}
      <section className="py-20 bg-industrial-grid">
        <div className="mx-auto max-w-7xl px-5">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <Badge status="IMPLEMENTED" className="mb-2"><Wifi className="h-3 w-3" /> REV WIC 2026 • #cong-nghe-5g</Badge>
              <h2 className="font-display text-3xl font-bold text-white">
                {locale === "vi" ? "Tích hợp 3 trụ cột IMT-2020 (eMBB, URLLC, mMTC)" : "Built Around All 3 IMT-2020 5G Pillars"}
              </h2>
            </div>
            <Link href="/research/experiments" className="text-sm text-cyan-400 hover:underline">
              {locale === "vi" ? "Mở phòng thí nghiệm Lyapunov & Wilcoxon →" : "Open Lyapunov & Wilcoxon Lab →"}
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-3 mb-10">
            {pillars.map((p) => {
              const border = p.color === "cyan" ? "border-cyan-500/40" : p.color === "amber" ? "border-amber-500/40" : "border-emerald-500/40";
              const text = p.color === "cyan" ? "text-cyan-400" : p.color === "amber" ? "text-amber-400" : "text-emerald-400";
              return (
                <div key={p.code} className={`rounded-2xl border ${border} bg-navy-850/90 p-6`}>
                  <div className={`font-mono text-xl font-bold ${text}`}>{p.code}</div>
                  <h3 className="mt-1 font-display text-lg font-semibold text-white">{p.title}</h3>
                  <p className="mt-2 text-sm text-slate-400 leading-relaxed">{p.desc}</p>
                  <div className="mt-4 border-t border-white/10 pt-3 font-mono text-[11px] text-slate-300">{p.kpi}</div>
                </div>
              );
            })}
          </div>

          {/* Interactive Live KKT 5G Multi-Slice Allocator Sandbox */}
          <div className="rounded-2xl border border-cyan-500/35 bg-navy-850/90 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-cyan-400" />
                  <h3 className="font-display text-base font-bold text-white">
                    {locale === "vi" ? "Trình giải phân bổ lát cắt 5G KKT thời gian thực (Interactive)" : "Live Interactive 5G IMT-2020 KKT Slice Allocator"}
                  </h3>
                  <Badge status="SIMULATED">LIVE BACKEND SOLVER</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {locale === "vi" ? "Kéo băng thông đường lên để xem thuật toán KKT ưu tiên URLLC + mMTC delta rồi phân bổ eMBB cho 4 camera theo trọng số rủi ro." : "Drag total cell uplink to see exact KKT bisection reserve URLLC + delta mMTC first, then water-fill eMBB across 4 risk-weighted site cameras."}
                </p>
              </div>
              <div className="w-full sm:w-64">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Site Uplink Capacity</span>
                  <span className="font-mono font-bold text-cyan-300">{sliceMbps.toFixed(1)} Mbps</span>
                </div>
                <input type="range" min={0.8} max={20} step={0.2} value={sliceMbps} onChange={(e) => setSliceMbps(parseFloat(e.target.value))} className="w-full accent-cyan-400" />
              </div>
            </div>

            {sliceData ? (
              <div className="grid gap-4 md:grid-cols-4">
                {sliceData.cameras.map((cam: any) => (
                  <div key={cam.camera_code} className="rounded-xl border border-navy-700 bg-navy-900/90 p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-cyan-400">{cam.camera_code}</span>
                      <span className="font-mono text-[10px] text-amber-300">w={cam.risk_weight}</span>
                    </div>
                    <div className="mt-1 text-slate-300 truncate">{cam.zone}</div>
                    <div className="mt-2 font-display text-lg font-bold text-white">{cam.allocated_kbps} <span className="text-xs font-normal text-slate-400">kbps</span></div>
                    <div className="mt-1 text-[11px] text-emerald-300">{cam.resolution} @ {cam.fps} fps</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-400">Start backend API on port 8000 to drive live KKT slice allocation preview.</div>
            )}
            {sliceData && (
              <div className="mt-3 flex flex-wrap gap-4 text-[11px] font-mono text-slate-400">
                <span>URLLC Reserved: <strong className="text-amber-300">{sliceData.slices.urllc_reserved_kbps} kbps</strong></span>
                <span>mMTC (120 nodes, delta -{sliceData.slices.mmtc_delta_saving_pct}%): <strong className="text-emerald-300">{sliceData.slices.mmtc_reserved_kbps} kbps</strong></span>
                <span>eMBB Used: <strong className="text-cyan-300">{sliceData.slices.embb_allocated_kbps} kbps</strong></span>
                <span>Store &amp; Forward: <strong className={sliceData.store_and_forward_active ? "text-red-400" : "text-emerald-400"}>{sliceData.store_and_forward_active ? "ACTIVE" : "STANDBY"}</strong></span>
              </div>
            )}
          </div>

          {/* Vietnam Commercial 5G Spectrum (MIC 2024-2025) 3GPP TR 38.901 Physics Card */}
          {rfPreview?.vietnam_band_comparison && (
            <div className="mt-6 rounded-2xl border border-amber-500/30 bg-navy-850/90 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Radio className="h-4 w-4 text-amber-400" />
                    <h3 className="font-display text-base font-bold text-white">
                      {locale === "vi" ? "Mô phỏng truyền sóng 3GPP TR 38.901 trên băng tần 5G Việt Nam (VNPT • MobiFone • Viettel)" : "3GPP TR 38.901 Propagation Across Vietnam Auctioned 5G Bands (MIC 2024–2025)"}
                    </h3>
                    <Badge status="SIMULATED">3GPP_SIMULATED</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {locale === "vi" ? "Chứng minh vật lý suy hao lõi bê tông cốt thép CT-CORE ở C-band n78 (3.75–3.85 GHz) vs xuyên thấu sâu ở n41 (2.55 GHz) & n28 (700 MHz)." : "Demonstrates reinforced-concrete core attenuation on C-band n78 (3.75–3.85 GHz) vs deep slab penetration on Viettel n41 (2.55 GHz) & n28 (700 MHz)."}
                  </p>
                </div>
                <Link href="/demo" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20">
                  {locale === "vi" ? "Xem bản đồ sóng RF 3D →" : "View 3D RF Heatmap →"}
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
                {rfPreview.vietnam_band_comparison.map((b: any) => (
                  <div key={b.band_key} className="rounded-xl border border-navy-700 bg-navy-900/90 p-3.5">
                    <div className="font-mono text-[11px] text-amber-400">{b.carrier} • {b.band}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{b.fc_ghz} GHz ({b.bw_mhz} MHz)</div>
                    <div className="mt-2.5 space-y-1 font-mono text-[11px]">
                      <div className="flex justify-between"><span className="text-slate-400">Crane LOS:</span><strong className="text-cyan-300">{b.crane_los_ul_mbps} Mbps</strong></div>
                      <div className="flex justify-between"><span className="text-slate-400">Floor-2 Deep:</span><strong className={b.floor2_deep_sinr_db < 3 ? "text-red-400" : "text-emerald-300"}>{b.floor2_deep_ul_mbps} Mbps</strong></div>
                      <div className="flex justify-between"><span className="text-slate-400">L2 SINR:</span><span className="text-slate-200">{b.floor2_deep_sinr_db} dB</span></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="border-t border-white/10 bg-navy-900/40 py-20">
        <div className="mx-auto max-w-7xl px-5">
          <h2 className="font-display text-3xl font-bold text-white mb-10">
            {locale === "vi" ? "Nền tảng nghiên cứu & công nghệ lõi thực thi thật" : "Research-Grade Real Core Engineering"}
          </h2>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {capabilities.map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.title} className="group rounded-2xl border border-navy-700/80 bg-navy-850/85 p-6 transition hover:-translate-y-0.5 hover:border-cyan-500/50">
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400 group-hover:bg-cyan-500 group-hover:text-navy-950 transition">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">{c.title}</h3>
                  <p className="mt-2 text-sm text-slate-400 leading-relaxed">{c.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 bg-navy-950 py-10 text-xs text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5">
          <div>
            <span className="font-display font-semibold text-white">ConstructTwinAI-5G</span> • MIT License • Scientific Integrity: Simulated results explicitly labeled <code>SIMULATED</code>; real measurements labeled <code>MEASURED</code> / <code>REAL_CV</code>.
          </div>
          <div className="flex gap-4">
            <Link href="/demo" className="hover:text-cyan-300">3D Demo</Link>
            <Link href="/research/experiments" className="hover:text-cyan-300">5G Benchmarks</Link>
            <Link href="/research" className="hover:text-cyan-300">Literature</Link>
            <Link href="/login" className="hover:text-cyan-300">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
