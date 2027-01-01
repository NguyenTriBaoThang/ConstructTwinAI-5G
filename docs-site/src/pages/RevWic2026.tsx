import { Callout, PageHeader, Src, StatusBadge } from '../components/ui'
import { LITERATURE_REFS, REV_WIC_SCORING, REV_WIC_TRACEABILITY } from '../data/content'

const RESEARCH_QUESTIONS = [
  { id: 'RQ1', text: 'Trí tuệ nhân tạo có thể nhận diện các sự kiện an toàn công trường chính xác đến mức nào trong điều kiện thực tế?' },
  { id: 'RQ2', text: 'Dữ liệu đa nguồn (cảm biến IoT, camera, BIM, kiểm tra thủ công) đồng bộ tài sản vật lý với Bản sao số chính xác và tươi mới ra sao?' },
  { id: 'RQ3', text: 'Thuật toán truyền dẫn ngữ nghĩa nhận thức rủi ro có giảm tiêu thụ băng thông mà vẫn bảo toàn chất lượng phát hiện sự kiện khẩn cấp không?' },
  { id: 'RQ4', text: 'Hệ thống vận hành khác biệt ra sao giữa các điều kiện mạng 5G, 4G LTE, Wi-Fi và mạng suy giảm chất lượng?' },
  { id: 'RQ5', text: 'Hệ thống có duy trì độ tươi mới của Bản sao số và khôi phục đầy đủ sự kiện khẩn cấp khi xảy ra mất kết nối tạm thời không?' },
  { id: 'RQ6', text: 'Những lợi ích thực tiễn và hạn chế nào được ghi nhận từ người dùng quản lý công trường xây dựng?' },
]

export default function RevWic2026() {
  return (
    <section>
      <PageHeader
        eyebrow="Đối chiếu REV WIC 2026"
        title="Ma trận Truy vết Tiêu chí REV Wireless Innovation Challenge 2026 và Nền tảng Học thuật"
        lead="Đối chiếu minh bạch toàn bộ yêu cầu của Ban Tổ chức cuộc thi REV Wireless Innovation Challenge 2026 (Hội Vô tuyến - Điện tử Việt Nam và Bộ Khoa học và Công nghệ) sang từng tính năng đã triển khai, bằng chứng trong kho mã nguồn và các hạng mục còn chờ xác nhận thực địa."
      />

      <Callout title="Nguồn tham chiếu chính thức và điểm cần xác nhận thêm">
        Thông tin khung chấm điểm được đối chiếu từ cổng thông tin chính thức{' '}
        <a href="https://revwic.vn/#cong-nghe-5g" target="_blank" rel="noreferrer">
          revwic.vn/#cong-nghe-5g
        </a>
        . Điều kiện hợp lệ thành viên đội thi, đăng ký chính thức và khảo sát người dùng ngoài hiện trường được đánh dấu
        rõ là <strong>cần xác nhận độc lập</strong>, tuyệt đối không bịa đặt.
      </Callout>

      <h2>1. Cấu trúc điểm theo ba vòng thi (REV Wireless Innovation Challenge 2026)</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tiêu chí đánh giá chính thức</th>
              <th>Vòng Sơ loại</th>
              <th>Vòng Bán kết</th>
              <th>Vòng Chung kết</th>
            </tr>
          </thead>
          <tbody>
            {REV_WIC_SCORING.map((row) => (
              <tr key={row.criterion}>
                <td>{row.criterion}</td>
                <td className="mono">{row.pre}</td>
                <td className="mono">{row.semi}</td>
                <td className="mono">{row.final}</td>
              </tr>
            ))}
            <tr className="highlight-row">
              <td><strong>Tổng điểm</strong></td>
              <td className="mono"><strong>100</strong></td>
              <td className="mono"><strong>100</strong></td>
              <td className="mono"><strong>100</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>2. Liên kết với ba trụ cột Công nghệ 5G IMT-2020</h2>
      <div className="grid-cards">
        <div className="card">
          <div className="card-head">
            <h3 style={{ margin: 0 }}>eMBB — Băng rộng Di động Nâng cao</h3>
            <StatusBadge status="simulated" />
          </div>
          <p>
            Phục vụ truyền nhiều luồng hình ảnh camera giám sát PPE, đồng bộ tệp mô hình BIM/GLB và ảnh đối chiếu tiến
            độ (0,26 đến 4,0 Mbps mỗi camera với tối ưu cắt vùng quan tâm ROI).
          </p>
        </div>
        <div className="card">
          <div className="card-head">
            <h3 style={{ margin: 0 }}>URLLC-class — Độ trễ Thấp tin cậy cao*</h3>
            <StatusBadge status="experimental" />
          </div>
          <p>
            Ưu tiên gói cảnh báo thiếu bảo hộ, xâm nhập vùng cần trục và rung động đột biến bằng hàng đợi ưu tiên và
            nhân bản gói (không khẳng định cam kết URLLC của nhà mạng thương mại).
          </p>
        </div>
        <div className="card">
          <div className="card-head">
            <h3 style={{ margin: 0 }}>mMTC — Kết nối Máy mật độ lớn</h3>
            <StatusBadge status="simulated" />
          </div>
          <p>
            Thu thập dữ liệu hơn 100 nút cảm biến bảo dưỡng bê tông, độ nghiêng giàn giáo, bụi, dòng điện và rung động
            với mã hóa sai phân giảm 72% kích thước gói và ngủ sâu tiết kiệm pin.
          </p>
        </div>
      </div>

      <h2>3. Ma trận Truy vết Tiêu chí → Tính năng → Bằng chứng Mã nguồn</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tiêu chí cuộc thi</th>
              <th>Tính năng đáp ứng trong dự án</th>
              <th>Bằng chứng trong kho mã nguồn</th>
              <th>Trạng thái</th>
              <th>Ghi chú trung thực</th>
            </tr>
          </thead>
          <tbody>
            {REV_WIC_TRACEABILITY.map((item) => (
              <tr key={item.criterion}>
                <td><strong>{item.criterion}</strong></td>
                <td>{item.feature}</td>
                <td><Src path={item.evidence} /></td>
                <td><StatusBadge status={item.status} /></td>
                <td>{item.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>4. Sáu Câu hỏi Nghiên cứu (RQ1 đến RQ6)</h2>
      <div className="grid-two">
        {RESEARCH_QUESTIONS.map((q) => (
          <div className="card" key={q.id}>
            <span className="mono" style={{ color: 'var(--cyan)', fontWeight: 700 }}>{q.id}</span>
            <p style={{ marginTop: 6 }}>{q.text}</p>
          </div>
        ))}
      </div>

      <h2>5. Tổng quan 8 Công trình Khoa học Quốc tế Q1/Q2 và Hội nghị A/A* đã Kiểm chứng</h2>
      <p className="lead">
        Trích từ <Src path="research/literature-review/LITERATURE_REVIEW.md" /> — mọi công trình đều đã xác minh chính
        xác tác giả, hội nghị/tạp chí, năm xuất bản và định danh arXiv/DOI.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tác giả và Năm</th>
              <th>Tên công trình khoa học</th>
              <th>Tạp chí / Hội nghị</th>
              <th>Ứng dụng trực tiếp trong ConstructTwinAI-5G</th>
            </tr>
          </thead>
          <tbody>
            {LITERATURE_REFS.map((ref) => (
              <tr key={ref.title}>
                <td><strong>{ref.authors}</strong></td>
                <td><em>{ref.title}</em></td>
                <td>{ref.venue}</td>
                <td>{ref.link}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
