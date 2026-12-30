"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Box,
  Cpu,
  FlaskConical,
  Globe,
  HardHat,
  Layers,
  Radio,
  ShieldCheck,
  Wifi,
  Zap,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { t } from "@/lib/i18n";
import { Badge } from "@/components/ui/Primitives";

const ConstructionTwinScene = dynamic(
  () => import("@/components/twin/ConstructionTwinScene").then((m) => m.ConstructionTwinScene),
  { ssr: false, loading: () => <div className="flex h-full w-full items-center justify-center bg-navy-950 text-xs text-cyan-300">Initializing PBR 3D Construction Twin...</div> }
);

const CHAPTERS = [
  { id: "01", label: "SITE" },
  { id: "02", label: "DISSECT" },
  { id: "03", label: "SAFETY" },
  { id: "04", label: "5G CORE" },
];

export default function LandingPage() {
  const { locale, setLocale, reducedMotion } = useAppStore();
  const [scrollP, setScrollP] = useState(0);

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

  // Auto-scrub tower floor explosion cleanly during Chapter 02 (0.20 -> 0.58)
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
      desc: locale === "vi" ? "Video đa camera thích ứng bitrate/ROI, đồng bộ delta BIM/GLB qua băng thông uplink linh hoạt." : "Multi-camera adaptive video & ROI crops plus BIM/GLB delta sync over flexible 5G uplink.",
      kpi: "0.3–4 Mbps/cam (adaptive)",
    },
    {
      code: "URLLC*",
      color: "amber",
      title: "Critical Safety Lane (Experimental)",
      desc: locale === "vi" ? "Kênh ưu tiên + gửi lặp dự phòng cho cảnh báo thiếu PPE, xâm nhập vùng cẩu tháp và rung bất thường (*không cam kết SLA thương mại)." : "Priority lane with redundant copies for PPE breaches, crane-zone intrusions & vibration spikes (*not a commercial SLA claim).",
      kpi: "Target < 100 ms app E2E",
    },
    {
      code: "mMTC",
      color: "emerald",
      title: "Massive Sensor Grid",
      desc: locale === "vi" ? "Mạng cảm biến ESP32/NB-IoT mật độ cao nén delta (~72% tiết kiệm payload) kèm hàng đợi offline." : "High-density ESP32/NB-IoT curing, tilt & vibration nodes using delta encoding (~72% payload reduction) + offline queue.",
      kpi: "120+ nodes simulated",
    },
  ];

  const capabilities = [
    { icon: Zap, title: "Lyapunov AI-M6 Optimizer", desc: locale === "vi" ? "Tối ưu Drift-Plus-Penalty kết hợp Age of Information (AoI) — giảm 76.8% băng thông, giao 99.89% cảnh báo khẩn trong mô phỏng chuyển vùng." : "Drift-Plus-Penalty + Age of Information (AoI) engine — 76.8% BW savings & 99.89% critical delivery in handover simulation." },
    { icon: HardHat, title: "ByteTrack + SH17 Safety AI", desc: locale === "vi" ? "Bộ theo dõi 2 giai đoạn Kalman giữ đối tượng bị che khuất sau giàn giáo, debouncer chống báo giả và kiểm duyệt bắt buộc." : "2-stage Kalman ByteTrack recovering occluded workers behind scaffolding, hysteresis debouncing & mandatory human review." },
    { icon: Cpu, title: "IsolationForest + CUSUM", desc: locale === "vi" ? "Phát hiện đồng thời gai bất thường đột ngột và trôi mòn ổ trục dần theo thời gian kèm p-value thực nghiệm." : "Ensemble multivariate spikes + Page-CUSUM incipient bearing drift detection with empirical tail p-values." },
    { icon: Layers, title: "BIM/IFC & Weighted WBS", desc: locale === "vi" ? "Tiến độ tính theo trọng số cấu kiện đã xác minh; hỗ trợ tải lên `.ifc`, `.glb`, `.gltf`, `.geojson` có kiểm tra SHA-256." : "Verified component-weighted progress math plus checksum-verified `.ifc`, `.glb`, `.gltf`, and `.geojson` uploads." },
    { icon: ShieldCheck, title: "Argon2id + 10-Role RBAC", desc: locale === "vi" ? "Cô lập đa tổ chức (multi-tenant), xoay vòng refresh token, phát hiện replay, tùy chọn TOTP MFA và audit log bất biến." : "Strict multi-tenant isolation, rotating JWT refresh sessions with replay revocation, optional TOTP MFA & immutable audit logs." },
    { icon: Radio, title: "Bilingual VI/EN RAG Guard", desc: locale === "vi" ? "Trợ lý kỹ thuật trích xuất có nguồn dẫn theo phạm vi quyền dự án, chặn prompt-injection và không điều khiển máy móc." : "RBAC-scoped extractive RAG with source citations, prompt-injection refusal guard & zero autonomous machinery control." },
  ];

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      {/* Floating Architectural Navbar */}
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
      </header>

      {/* MotionSites-inspired Sticky Scrollytelling 3D Journey (4 Chapters) */}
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
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-navy-950/92 via-navy-950/42 to-navy-950/20" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-navy-950 to-transparent" />

          {/* Right Vertical Chapter Rail */}
          <div className="fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 md:flex">
            {CHAPTERS.map((ch, idx) => (
              <div key={ch.id} className="flex items-center justify-end gap-2">
                <span className={`font-mono text-[10px] tracking-widest transition ${activeChapter === idx ? "text-cyan-300" : "text-slate-600"}`}>{ch.label}</span>
                <span className={`h-6 w-[3px] rounded-full transition-all ${activeChapter === idx ? "bg-cyan-400 shadow-[0_0_12px_#22d3ee]" : "bg-white/15"}`} />
              </div>
            ))}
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
                  ↓ {locale === "vi" ? "Cuộn xuống để bóc tách tầng 3D & xem luồng gói tin 5G" : "Scroll to dissect the 3D tower & inspect 5G packet flows"}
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
                    ? "Cuộn để tách rời trực tiếp 6 tầng kết cấu (`CT-FL1` → `CT-FL6`) và hệ MEP mái (`CT-MEP-ROOF`). Mỗi node GLB liên kết 1-1 với trạng thái thời gian thực, độ tươi Age-of-Information và trọng số tiến độ WBS."
                    : "Watch `CT-FL1` through `CT-FL6` and `CT-MEP-ROOF` separate dynamically as you scroll. Every PBR GLB mesh binds directly to live backend state, Age-of-Information freshness, and WBS completion weights."}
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
                    ? "Phân tích vùng cấm quay cẩu tháp, hố đào và giàn giáo mặt Tây. Không nhận diện khuôn mặt — mọi cảnh báo AI đi qua hàng đợi xác minh của Cán bộ an toàn."
                    : "Live overlays highlight crane swing, excavation, and west scaffold corridors. Zero facial recognition — every safety alert routes through mandatory Safety Officer verification."}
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
            ["6 GLB", "Parametric PBR Assets"],
            ["31,728", "Verified Triangles (1.25 MB)"],
            ["10 Roles", "Backend-Enforced RBAC"],
            ["38+ Tables", "Normalized ORM Schema"],
            ["6 Strategies", "AI-M6 Lyapunov Benchmark"],
          ].map(([v, l]) => (
            <div key={l}>
              <div className="font-display text-2xl font-bold text-white">{v}</div>
              <div className="mt-0.5 text-[11px] uppercase tracking-wider text-slate-400">{l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* REV WIC 2026 #cong-nghe-5g Three-Pillar Section */}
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
              {locale === "vi" ? "Mở phòng thí nghiệm Lyapunov & Ablation →" : "Open Lyapunov & Ablation Lab →"}
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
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
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="border-t border-white/10 bg-navy-900/40 py-20">
        <div className="mx-auto max-w-7xl px-5">
          <h2 className="font-display text-3xl font-bold text-white mb-10">
            {locale === "vi" ? "Nền tảng nghiên cứu & công nghệ lõi" : "Research-Grade Core Engineering"}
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
            <span className="font-display font-semibold text-white">ConstructTwinAI-5G</span> • MIT License • Scientific Integrity: Simulated results explicitly labeled <code>SIMULATED</code>.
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
