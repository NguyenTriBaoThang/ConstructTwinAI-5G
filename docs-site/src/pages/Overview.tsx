import { useState } from 'react'
import { Callout, Lightbox, PageHeader, Src, StatusBadge, type ScreenshotItem } from '../components/ui'
import { CORE_CAPABILITIES, SCREENSHOTS } from '../data/content'

export default function Overview() {
  const [activeShot, setActiveShot] = useState<ScreenshotItem | null>(null)

  return (
    <section>
      <PageHeader
        eyebrow="Tổng quan hệ thống"
        title="Bản sao số thông minh cho công trường xây dựng Việt Nam"
        lead="ConstructTwinAI-5G kết nối tài sản vật lý ngoài công trường với mô hình 3D chuẩn PBR, Trí tuệ nhân tạo an toàn lao động, cảm biến Internet vạn vật và tối ưu truyền dẫn mạng 5G trong một nền tảng thống nhất, minh bạch và kiểm chứng được."
      />

      <Callout title="Cam kết trung thực khoa học và giới hạn vận hành">
        Mọi số liệu và phân hệ trong tài liệu đều gắn rõ nguồn gốc <strong>Đo thực tế</strong> (
        <code>MEASURED</code>, <code>REAL_CV</code>, <code>CLIENT_SUMMARY</code>, <code>LOOPBACK</code>) hoặc{' '}
        <strong>Mô phỏng tái lập</strong> (<code>SIMULATED</code>, <code>3GPP_SIMULATED</code>,{' '}
        <code>ANALYTICAL_QUEUING_MODEL</code>). Hệ thống <strong>không</strong> nhận diện khuôn mặt người lao động mặc
        định, <strong>không</strong> tự bịa đặt khảo sát người dùng hay độ chính xác mô hình, và{' '}
        <strong>tuyệt đối không điều khiển tự động máy móc hạng nặng hay tủ điện công trường</strong>.
      </Callout>

      <h2>Bốn điểm nghẽn thực tiễn cần giải quyết</h2>
      <div className="grid-two">
        <div className="card">
          <h3>1. Thông tin công trường phân mảnh</h3>
          <p>
            Hồ sơ Mô hình thông tin công trình (BIM), bảng tiến độ thi công, luồng camera giám sát và nhật ký cảm biến
            nằm rải rác ở nhiều công cụ rời rạc, thiếu mã định danh duy nhất cho từng tài sản công trường.
          </p>
        </div>
        <div className="card">
          <h3>2. Độ trễ phát hiện rủi ro an toàn và sai lệch tiến độ</h3>
          <p>
            Vi phạm thiếu trang bị bảo hộ cá nhân, xâm nhập vùng quay cần trục tháp hoặc chênh lệch giữa khối lượng thực
            tế và thiết kế thường chỉ được phát hiện khi lập biên bản cuối ngày hoặc cuối tuần.
          </p>
        </div>
        <div className="card">
          <h3>3. Môi trường vô tuyến biến đổi liên tục</h3>
          <p>
            Kết cấu tầng nhà, lõi bê tông cốt thép và vị trí camera thay đổi liên tục khiến cáp cố định khó triển khai,
            đồng thời đường truyền không dây phải gánh đồng thời video độ phân giải cao, cảnh báo khẩn cấp và cảm biến.
          </p>
        </div>
        <div className="card">
          <h3>4. Mất gói cảnh báo và hiển thị dữ liệu cũ</h3>
          <p>
            Khi công nhân hoặc thiết bị đi sâu vào vùng khuất sóng trong lõi tòa nhà, hệ thống thông thường đánh rơi sự
            kiện cảnh báo và tiếp tục hiển thị trạng thái cũ như thể đang trực tuyến.
          </p>
        </div>
      </div>

      <h2>Chuỗi đồng bộ khép kín bốn tầng</h2>
      <div className="card">
        <p className="mono" style={{ color: 'var(--cyan)', marginBottom: 10 }}>
          1. Công trường Vật lý (Camera, Thiết bị IoT, Cơ giới) → 2. Mạng 5G / 4G LTE / Wi-Fi 6 + Lưu đệm ngoại tuyến →
          3. Tối ưu truyền dẫn AI-M6 &amp; Phân tích AI-M1/M2/M3/M5 → 4. Hợp nhất trạng thái AI-M7 → WebSocket → Bản sao
          số 3D PBR
        </p>
        <p>
          Mỗi tài sản trọng yếu (ví dụ <code>CT-CRANE-01</code>, <code>CT-EXC-01</code>, <code>CT-FL6</code>,{' '}
          <code>CT-SCAF-W</code>) đều có mã định danh duy nhất, tọa độ không gian, liên kết đối tượng BIM/IFC, nguồn
          gốc dữ liệu, dấu thời gian, tuổi dữ liệu và lịch sử thay đổi bất biến.
        </p>
      </div>

      <h2>Năng lực cốt lõi đã xây dựng</h2>
      <div className="grid-cards">
        {CORE_CAPABILITIES.map((cap) => (
          <div className="card" key={cap.title}>
            <div className="card-head">
              <h3>{cap.title}</h3>
              <StatusBadge status={cap.status} />
            </div>
            <p>{cap.body}</p>
            <Src path={cap.evidence} />
          </div>
        ))}
      </div>

      <h2>Bộ ảnh giao diện thực tế của hệ thống</h2>
      <p className="lead">
        Bấm vào từng ảnh chụp để phóng to toàn màn hình. Toàn bộ ảnh được chụp trực tiếp từ hệ thống Next.js kết nối
        máy chủ FastAPI đang hoạt động.
      </p>
      <div className="gallery">
        {SCREENSHOTS.map((shot) => (
          <button type="button" key={shot.id} className="shot-card" onClick={() => setActiveShot(shot)}>
            <img src={shot.src} alt={shot.title} loading="lazy" />
            <div className="shot-meta">
              <strong>{shot.title}</strong>
              <small>{shot.caption}</small>
            </div>
          </button>
        ))}
      </div>

      <Lightbox item={activeShot} onClose={() => setActiveShot(null)} />
    </section>
  )
}
