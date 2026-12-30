"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Box, Cpu, Globe, HardHat, Radio, ShieldCheck, Layers, FlaskConical } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { t } from "@/lib/i18n";
import { Badge } from "@/components/ui/Primitives";

const ConstructionTwinScene = dynamic(
  () => import("@/components/twin/ConstructionTwinScene").then((m) => m.ConstructionTwinScene),
  { ssr: false, loading: () => <div className="flex h-full w-full items-center justify-center bg-navy-950 text-xs text-cyan-300">Loading 3D Construction Twin...</div> }
);

export default function LandingPage() {
  const { locale, setLocale, reducedMotion } = useAppStore();

  const features = [
    { icon: Box, title: locale === "vi" ? "Bản sao số 3D PBR" : "Realistic PBR 3D Twin", desc: locale === "vi" ? "Mô hình GLB chi tiết: tòa nhà 6 tầng, lõi thang máy, giàn giáo, cẩu tháp TC-6015, máy xúc PC-200, xe ben, văn phòng công trường." : "Multi-part GLB assets: 6-story tower, RC core, scaffolding, TC-6015 tower crane, PC-200 excavator, dump truck & site office." },
    { icon: HardHat, title: locale === "vi" ? "Giám sát An toàn AI" : "AI Safety Monitoring", desc: locale === "vi" ? "Liên kết không gian người–PPE (mũ/áo), vùng cấm đa giác, quy trình Cán bộ an toàn xác minh bắt buộc (không nhận diện khuôn mặt)." : "Spatial person-PPE association, polygon hazard zones & mandatory human-in-the-loop review (no facial recognition)." },
    { icon: Radio, title: locale === "vi" ? "Tối ưu truyền dẫn 5G" : "5G Semantic Transmission", desc: locale === "vi" ? "Đóng góp nghiên cứu chính REV WIC 2026: thích ứng bitrate/FPS/ROI dựa trên rủi ro và chất lượng mạng, ưu tiên cảnh báo khẩn cấp." : "Core REV WIC 2026 contribution: risk-aware bitrate, FPS, ROI cropping & critical metadata prioritization under link degradation." },
    { icon: Cpu, title: locale === "vi" ? "IoT & Phát hiện bất thường" : "IoT & Anomaly Detection", desc: locale === "vi" ? "MQTT/REST + mô phỏng cảm biến ESP32 (gắn nhãn SIMULATED) kết hợp Isolation Forest phát hiện rung/nhiệt bất thường." : "MQTT/REST + ESP32 simulator (tagged SIMULATED) paired with scikit-learn Isolation Forest anomaly scoring." },
    { icon: Layers, title: locale === "vi" ? "Tiến độ & BIM/IFC" : "BIM & Weighted Progress", desc: locale === "vi" ? "Quản lý WBS, tính tiến độ theo trọng số cấu kiện đã xác minh và hỗ trợ tải tệp GLB/glTF/IFC/GeoJSON." : "WBS task tracking, component-weighted completion math & validated GLB/glTF/IFC/GeoJSON model uploads." },
    { icon: ShieldCheck, title: locale === "vi" ? "Bảo mật & Phân quyền RBAC" : "Security & Tenant RBAC", desc: locale === "vi" ? "Argon2id, JWT xoay vòng refresh token, 10 vai trò phân quyền, cách ly đa tổ chức (multi-tenant) và nhật ký audit." : "Argon2id, rotating JWT refresh sessions, 10 enforced backend roles, strict tenant isolation & audit trails." },
  ];

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100">
      {/* Top Navbar */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-navy-700/60 bg-navy-950/75 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-amber-500 font-display text-sm font-bold text-navy-950">CT</div>
            <span className="font-display text-base font-bold tracking-tight text-white">ConstructTwinAI<span className="text-cyan-400">-5G</span></span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
            <Link href="/demo" className="hover:text-cyan-300">Live 3D Demo</Link>
            <Link href="/research" className="hover:text-cyan-300">{t(locale, "research")}</Link>
            <Link href="/about" className="hover:text-cyan-300">{locale === "vi" ? "Giới thiệu" : "About"}</Link>
          </nav>
          <div className="flex items-center gap-2.5">
            <button onClick={() => setLocale(locale === "vi" ? "en" : "vi")} className="inline-flex items-center gap-1 rounded-lg border border-navy-700 px-2.5 py-1.5 text-xs text-slate-300 hover:border-cyan-500/60">
              <Globe className="h-3.5 w-3.5 text-cyan-400" /> {locale.toUpperCase()}
            </button>
            <Link href="/login" className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-navy-950 hover:bg-cyan-400">
              {t(locale, "signIn")}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section with REAL Interactive 3D Construction Site */}
      <section className="relative h-[92vh] min-h-[620px] w-full overflow-hidden pt-16">
        <div className="absolute inset-0">
          <ConstructionTwinScene
            mode="hero"
            timeOfDay="dusk"
            showZones
            showMarkers={false}
            reducedMotion={reducedMotion}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-navy-950/92 via-navy-950/55 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-navy-950 to-transparent" />
        </div>

        <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-center px-5">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="max-w-2xl">
            <Badge status="IMPLEMENTED" className="mb-4 border-cyan-500/40 bg-cyan-500/10 text-cyan-300">
              {t(locale, "heroBadge")}
            </Badge>
            <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-6xl">
              {t(locale, "heroTitle")}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
              {t(locale, "heroSubtitle")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/demo" className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-navy-950 shadow-lg shadow-cyan-500/25 hover:bg-cyan-400">
                {t(locale, "exploreDemo")} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-navy-950 hover:bg-amber-400">
                {t(locale, "launchCenter")}
              </Link>
              <Link href="/research" className="inline-flex items-center gap-2 rounded-xl border border-navy-700 bg-navy-900/80 px-5 py-3 text-sm text-slate-200 hover:border-cyan-500/50">
                <FlaskConical className="h-4 w-4 text-cyan-400" /> {t(locale, "viewResearch")}
              </Link>
            </div>
            <p className="mt-6 text-xs text-slate-400">
              {locale === "vi"
                ? "Minh bạch khoa học: Dữ liệu cảm biến/mạng mặc định được gắn nhãn SIMULATED rõ ràng. Không ngụy tạo số liệu."
                : "Scientific integrity: Default telemetry & network profiles are explicitly labeled SIMULATED. Zero fabricated metrics."}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="border-t border-navy-700/60 bg-navy-900/50 py-20 bg-industrial-grid">
        <div className="mx-auto max-w-7xl px-5">
          <div className="mb-12 max-w-2xl">
            <h2 className="font-display text-3xl font-bold text-white">
              {locale === "vi" ? "Đồng bộ Vật lý – Số thời gian thực trên nền tảng 5G" : "Physical-to-Digital Site Synchronization over 5G"}
            </h2>
            <p className="mt-2 text-slate-400">
              {locale === "vi"
                ? "Thiết kế theo kiến trúc mô-đun từ cảm biến hiện trường, edge processing, AI engine đến trung tâm điều hành 3D."
                : "Modular architecture spanning site sensors, wireless gateways, edge processing, AI fusion, and an interactive 3D command center."}
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="rounded-2xl border border-navy-700/80 bg-navy-850/85 p-6 transition hover:border-cyan-500/50">
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Dataflow Pipeline Section */}
      <section className="border-t border-navy-700/60 py-16">
        <div className="mx-auto max-w-7xl px-5">
          <h2 className="font-display text-2xl font-bold text-white mb-6">
            {locale === "vi" ? "Luồng đồng bộ kiến trúc hệ thống" : "End-to-End Architecture Pipeline"}
          </h2>
          <div className="grid gap-3 md:grid-cols-5">
            {[
              ["01", "Physical Site", "ESP32 Wi-Fi, cameras, BIM assets"],
              ["02", "5G / 4G / Wi-Fi", "Adaptive gateway & offline queue"],
              ["03", "Edge & AI Engine", "PPE rules, IsolationForest, ROI"],
              ["04", "Twin State Fusion", "Idempotency, staleness & RBAC"],
              ["05", "3D Command Center", "Live WebSocket GLB visualization"],
            ].map(([n, title, sub]) => (
              <div key={n} className="rounded-xl border border-navy-700 bg-navy-900 p-4">
                <div className="font-mono text-xs text-amber-400">{n}</div>
                <div className="mt-1 font-display text-sm font-semibold text-white">{title}</div>
                <div className="mt-1 text-xs text-slate-400">{sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-navy-700/80 bg-navy-950 py-10 text-xs text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5">
          <div>
            <span className="font-display font-semibold text-white">ConstructTwinAI-5G</span> • MIT License • Target: REV Wireless Innovation Challenge 2026
          </div>
          <div className="flex gap-4">
            <Link href="/research" className="hover:text-cyan-300">Research</Link>
            <Link href="/demo" className="hover:text-cyan-300">3D Demo</Link>
            <Link href="/about" className="hover:text-cyan-300">About</Link>
            <Link href="/login" className="hover:text-cyan-300">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
