import { CodeBlock } from '../components/CodeBlock'
import { Callout, PageHeader, StatusBadge } from '../components/ui'
import { DEMO_SCENARIOS } from '../data/content'

export default function Deployment() {
  return (
    <section>
      <PageHeader
        eyebrow="Cài đặt, Kiểm thử và Trình diễn"
        title="Hướng dẫn Triển khai Cục bộ, Kiểm thử Tự động và Kịch bản Trình diễn"
        lead="Hệ thống được thiết kế để khởi chạy trọn vẹn ngay trên máy tính cá nhân không cần card đồ họa rời hay dịch vụ trả phí bên ngoài, đồng thời sẵn sàng mở rộng bằng Docker Compose đa hồ sơ."
      />

      <h2>1. Khởi chạy nhanh trên máy cục bộ (Windows PowerShell)</h2>
      <CodeBlock
        label="Bước 1 — Tải kho mã nguồn và tải trọng số ONNX hợp pháp (tùy chọn)"
        code={`git clone https://github.com/NguyenTriBaoThang/ConstructTwinAI-5G.git
Set-Location ConstructTwinAI-5G
if (-not (Test-Path .env)) { Copy-Item .env.example .env }

# Tải Construction-PPE YOLOv8n (CC-BY-4.0) và YOLOX-Nano (Apache-2.0)
python ai/weights/download_models.py`}
      />

      <div className="grid-two">
        <div>
          <CodeBlock
            label="Bước 2A — Máy chủ FastAPI (Cổng 8000)"
            code={`python -m pip install -r services/api/requirements.txt
$env:PYTHONPATH = "services/api;."
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload`}
          />
        </div>
        <div>
          <CodeBlock
            label="Bước 2B — Ứng dụng Web Next.js (Cổng 3000)"
            code={`Set-Location apps/web
npm ci
npm run dev`}
          />
        </div>
      </div>

      <h2>2. Triển khai trọn gói bằng Docker Compose</h2>
      <CodeBlock
        label="Docker Compose cơ bản và các hồ sơ tùy chọn"
        code={`cp .env.example .env
docker compose up -d --build

# Hồ sơ tùy chọn phát luồng hình ảnh WebRTC (MediaMTX)
docker compose --profile streaming up -d

# Hồ sơ tùy chọn giám sát vận hành (Prometheus và Grafana)
docker compose --profile monitoring up -d`}
      />

      <h2>3. Tài khoản đánh giá mẫu trên môi trường cục bộ</h2>
      <Callout tone="warn" title="Lưu ý bảo mật khi đưa lên máy chủ công khai">
        Chỉ sử dụng các tài khoản mẫu dưới đây để kiểm thử hoặc trình diễn cục bộ. Khi triển khai trên Internet để thực
        hiện đo đường truyền 5G thực địa, cần thay đổi toàn bộ mật khẩu, sinh khóa bí mật JWT riêng và bật HTTPS.
      </Callout>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Vai trò</th>
              <th>Địa chỉ thư điện tử</th>
              <th>Mật khẩu mẫu</th>
              <th>Mục đích kiểm chứng</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Quản trị viên cấp cao</strong></td>
              <td className="mono">superadmin@constructtwin.local</td>
              <td className="mono">Admin@2026!</td>
              <td>Quản trị người dùng, tổ chức, sức khỏe hệ thống và nhật ký kiểm toán</td>
            </tr>
            <tr>
              <td><strong>Quản lý dự án</strong></td>
              <td className="mono">pm@constructtwin.local</td>
              <td className="mono">Manager@2026!</td>
              <td>Toàn bộ dự án, duyệt tiến độ WBS, duyệt sự cố, đo mạng HTTP và xuất báo cáo</td>
            </tr>
            <tr>
              <td><strong>Cán bộ an toàn lao động</strong></td>
              <td className="mono">safety@constructtwin.local</td>
              <td className="mono">Safety@2026!</td>
              <td>Suy luận PPE, xem ảnh bằng chứng và xác nhận/đóng sự cố an toàn</td>
            </tr>
            <tr>
              <td><strong>Kỹ sư hiện trường</strong></td>
              <td className="mono">engineer@constructtwin.local</td>
              <td className="mono">Engineer@2026!</td>
              <td>Cập nhật tiến độ thi công, đối chiếu ảnh trước - sau và kiểm tra thiết bị</td>
            </tr>
            <tr>
              <td><strong>Khách hàng / Quan sát viên</strong></td>
              <td className="mono">observer@constructtwin.local</td>
              <td className="mono">Observer@2026!</td>
              <td>Kiểm chứng quyền chỉ đọc và xác nhận máy chủ trả mã lỗi 403 khi cố ghi dữ liệu</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>4. Kết quả các bộ Kiểm thử Tự động đã Xác minh</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Bộ kiểm thử</th>
              <th>Lệnh tái lập</th>
              <th>Kết quả xác minh</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Kiểm thử máy chủ FastAPI (đơn vị, tích hợp, bảo mật)</td>
              <td><code>python -m pytest -q</code></td>
              <td className="mono">9/9 bài đạt</td>
              <td><StatusBadge status="tested" /></td>
            </tr>
            <tr>
              <td>Kiểm tra kiểu TypeScript nghiêm ngặt</td>
              <td><code>npx tsc --noEmit</code> (trong <code>apps/web</code>)</td>
              <td className="mono">0 lỗi kiểu</td>
              <td><StatusBadge status="tested" /></td>
            </tr>
            <tr>
              <td>Kiểm thử đơn vị giao thức đo HTTP phía trình duyệt</td>
              <td><code>npm test</code> (trong <code>apps/web</code>)</td>
              <td className="mono">2/2 bài đạt</td>
              <td><StatusBadge status="tested" /></td>
            </tr>
            <tr>
              <td>Biên dịch sản xuất toàn bộ tuyến Next.js</td>
              <td><code>npm run build</code> (trong <code>apps/web</code>)</td>
              <td className="mono">34/34 tuyến sạch</td>
              <td><StatusBadge status="tested" /></td>
            </tr>
            <tr>
              <td>Kiểm chứng trực tuyến REST API và WebSocket 3D</td>
              <td><code>python tests/e2e/verify_live_demo.py</code></td>
              <td className="mono">26/26 bài đạt</td>
              <td><StatusBadge status="tested" /></td>
            </tr>
            <tr>
              <td>Kiểm thử trình duyệt Google Chrome thật (Playwright)</td>
              <td><code>python tests/e2e/browser_audit.py</code></td>
              <td className="mono">45/45 đạt · 0 lỗi Console</td>
              <td><StatusBadge status="tested" /></td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>5. Bảy tình huống Trình diễn Toàn diện</h2>
      <div className="grid-cards">
        {DEMO_SCENARIOS.map((sc) => (
          <div className="card" key={sc.step}>
            <span className="mono" style={{ color: 'var(--cyan)', fontWeight: 700 }}>
              TÌNH HUỐNG {sc.step}
            </span>
            <h3 style={{ marginTop: 6 }}>{sc.title}</h3>
            <p>{sc.desc}</p>
          </div>
        ))}
      </div>

      <h2>6. Cấu hình xuất bản GitHub Pages</h2>
      <p>
        Cổng tài liệu kỹ thuật này được tự động biên dịch và xuất bản qua quy trình{' '}
        <code>.github/workflows/deploy-pages.yml</code> mỗi khi có thay đổi mới trên nhánh <code>main</code>. Trong cài
        đặt kho lưu trữ GitHub, chỉ cần chọn một lần duy nhất:
      </p>
      <div className="card mono small">
        GitHub Repository → Settings → Pages → Build and deployment → Source: GitHub Actions
      </div>
    </section>
  )
}
