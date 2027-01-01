import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Box,
  Cpu,
  Layers,
  Radio,
  TerminalSquare,
} from 'lucide-react'
import { TwinScene3D } from '../components/TwinScene3D'
import { NAV_ITEMS } from '../data/site'

const FEATURED_CARDS = [
  {
    path: '/kien-truc',
    code: '01 / KIẾN TRÚC',
    title: 'Kiến trúc 6 Lớp và Dữ liệu',
    desc: 'Sơ đồ kiến trúc tương tác, ranh giới cấm điều khiển máy móc, 38+ thực thể PostgreSQL/PostGIS và cây kho mã nguồn.',
    icon: Layers,
    tone: 'c0',
  },
  {
    path: '/ban-sao-so-3d',
    code: '02 / BẢN SAO SỐ',
    title: 'Bản sao số 3D PBR và GIS',
    desc: 'Mô hình 31.728 tam giác, tách tầng L1–L6, phân tích tệp BIM IFC chuẩn ISO 10303-21 và bản đồ MapLibre 3D.',
    icon: Box,
    tone: 'c1',
  },
  {
    path: '/mang-5g',
    code: '03 / MẠNG 5G',
    title: 'Tối ưu 5G và Đo thực địa HTTP',
    desc: 'Bộ tính toán 6 chiến lược Lyapunov, kiểm định 20 hạt giống, 3GPP TR 38.901, TS 38.331 và quy trình đo thực địa.',
    icon: Radio,
    tone: 'c2',
  },
  {
    path: '/api',
    code: '04 / GIAO DIỆN API',
    title: 'Tra cứu 88 Điểm cuối API',
    desc: 'Trích xuất trực tiếp từ đặc tả OpenAPI của FastAPI kèm nhãn phương thức HTTP, tham số và ví dụ JSON.',
    icon: TerminalSquare,
    tone: 'c3',
  },
]

export default function Landing() {
  const chapters = NAV_ITEMS.filter((item) => item.path !== '/')

  return (
    <>
      <section className="hero-band">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <div className="kicker">
              <span className="kicker-line" aria-hidden />
              Cổng Tài liệu Kỹ thuật · REV Wireless Innovation Challenge 2026
            </div>
            <h1>
              Construct<span className="accent-cyan">Twin</span>
              <span className="accent-amber">AI-5G</span>
            </h1>
            <p className="hero-sub">
              Hệ thống <strong>Bản sao số thông minh</strong> phục vụ giám sát tiến độ thi công, cảnh báo an toàn lao
              động, chẩn đoán bất thường thiết bị cơ giới và tối ưu hóa truyền dẫn công trường xây dựng thời gian thực
              trên nền tảng Trí tuệ nhân tạo, Internet vạn vật và Công nghệ 5G.
            </p>

            <div className="hero-metrics">
              <div className="metric-chip">
                <strong>31.728 tris</strong>
                <span>6 mô hình 3D GLB PBR</span>
              </div>
              <div className="metric-chip">
                <strong>88 điểm cuối</strong>
                <span>REST API và WebSocket</span>
              </div>
              <div className="metric-chip">
                <strong>10 vai trò</strong>
                <span>Phân quyền RBAC cách ly</span>
              </div>
            </div>

            <div className="cta-row">
              <a className="btn primary" href="#/tong-quan">
                <BookOpen size={17} aria-hidden />
                Bắt đầu đọc tài liệu
                <ArrowRight size={16} aria-hidden />
              </a>
              <a className="btn amber" href="#/mang-5g">
                <Radio size={17} aria-hidden />
                Thử bộ mô phỏng 5G
              </a>
              <a className="btn" href="#/tri-tue-nhan-tao">
                <Cpu size={17} aria-hidden />
                8 mô-đun AI
              </a>
            </div>
          </div>

          <TwinScene3D compact />
        </div>
      </section>

      <section className="wrap" style={{ paddingBottom: 32 }}>
        <div className="section-line">
          <h2>Khám phá các trụ cột kỹ thuật</h2>
          <a href="#/tong-quan">
            Xem tổng quan đầy đủ <ArrowUpRight size={16} aria-hidden />
          </a>
        </div>

        <div className="folio-grid">
          {FEATURED_CARDS.map((card) => {
            const Icon = card.icon
            return (
              <a key={card.path} className={`folio ${card.tone}`} href={`#${card.path}`}>
                <div className="folio-top">
                  <span className="mono">{card.code}</span>
                  <ArrowUpRight size={17} aria-hidden />
                </div>
                <Icon size={34} style={{ color: 'var(--tone)', margin: '6px 0' }} aria-hidden />
                <h3>{card.title}</h3>
                <p>{card.desc}</p>
              </a>
            )
          })}
        </div>

        <div className="banner-showcase">
          <img
            src="./img/banner.jpg"
            alt="Ảnh bìa ConstructTwinAI-5G — Hệ thống Bản sao số thông minh phục vụ công trường xây dựng"
          />
        </div>

        <div className="section-line">
          <h2>Mục lục đầy đủ tài liệu kỹ thuật</h2>
          <span className="small dim">{chapters.length} chuyên đề kỹ thuật</span>
        </div>

        <div className="index-grid">
          {chapters.map((item, idx) => (
            <a key={item.path} href={`#${item.path}`}>
              <span className="idx-num">{String(idx + 1).padStart(2, '0')}</span>
              <span>
                {item.label}
                <span className="idx-blurb">{item.blurb}</span>
              </span>
              <ArrowRight size={16} aria-hidden />
            </a>
          ))}
        </div>
      </section>
    </>
  )
}
