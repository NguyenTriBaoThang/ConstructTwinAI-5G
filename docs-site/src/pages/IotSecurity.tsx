import { Callout, PageHeader, Src, StatusBadge } from '../components/ui'
import { RBAC_ROLES, STRIDE_ROWS } from '../data/content'

export default function IotSecurity() {
  return (
    <section>
      <PageHeader
        eyebrow="Internet vạn vật và Bảo mật"
        title="Hạ tầng Cảm biến, Hợp nhất Trạng thái AI-M7, Phân quyền 10 Vai trò và STRIDE"
        lead="Hệ thống hỗ trợ đồng thời thiết bị thực tế (vi điều khiển ESP32, tệp nhật ký thẻ nhớ CSV) và trình mô phỏng có gắn nhãn nguồn rõ ràng, được bảo vệ bởi phân quyền RBAC trên máy chủ và mô hình phòng vệ mối đe dọa STRIDE."
      />

      <h2>1. Kiến trúc Internet vạn vật và Nguyên tắc Minh bạch Phần cứng</h2>
      <div className="grid-two">
        <div className="card">
          <div className="card-head">
            <h3 style={{ margin: 0 }}>Cầu nối MQTT và Vi điều khiển ESP32</h3>
            <StatusBadge status="implemented" />
          </div>
          <p>
            Sử dụng máy chủ môi giới <strong>Eclipse Mosquitto</strong> có cấu hình danh sách kiểm soát truy cập chủ đề
            (MQTT ACL) theo từng thiết bị. Mã nguồn mẫu cho vi điều khiển <code>ESP32</code> thu thập cảm biến nhiệt độ,
            độ ẩm, rung động và dòng điện điện áp thấp, kết nối qua mạng <strong>Wi-Fi cục bộ tới bộ định tuyến 5G
            CPE</strong>.
          </p>
          <p style={{ color: 'var(--amber-soft)', fontSize: '0.86rem' }}>
            Lưu ý kỹ thuật: Vi điều khiển ESP32 thông thường dùng Wi-Fi để đi qua cổng 5G CPE và{' '}
            <strong>không được mô tả là thiết bị di động 5G gốc</strong>.
          </p>
          <Src path="iot/esp32/ · iot/mqtt-config/" />
        </div>

        <div className="card">
          <div className="card-head">
            <h3 style={{ margin: 0 }}>Nhập tệp CSV thật và Hàng đợi Lưu đệm Ngoại tuyến</h3>
            <StatusBadge status="tested" />
          </div>
          <p>
            Điểm cuối <code>POST /api/v1/projects/&#123;project_id&#125;/telemetry/import-csv</code> cho phép kỹ sư tải
            trực tiếp nhật ký cảm biến xuất từ thẻ nhớ SD kèm bộ dữ liệu mẫu <code>sample_telemetry_import.csv</code>.
          </p>
          <p>
            Khi mất kết nối mạng, trình duyệt và nút biên lưu tạm sự kiện vào hàng đợi cục bộ có mã chống trùng lặp và tự
            động đồng bộ đầy đủ ngay khi đường truyền khôi phục.
          </p>
          <Src path="iot/sensor-simulator/sample_telemetry_import.csv" />
        </div>
      </div>

      <h2>2. Phòng kiểm chứng Hợp nhất Trạng thái AI-M7</h2>
      <Callout title="Chống trùng lặp, từ chối gói cũ và phát hiện dữ liệu quá hạn">
        Bộ hợp nhất <code>state_fusion.py</code> bảo vệ tính toàn vẹn của Bản sao số 3D bằng bốn cơ chế đã được kiểm
        chứng trực tiếp trên giao diện <code>/projects/[projectId]/iot</code> và trong bộ kiểm thử tích hợp:
        <br />• <strong>Khử trùng lặp khóa bất biến (Idempotency Key):</strong> Phát lại cùng khóa sự kiện không tạo bản
        ghi trùng hay kích hoạt cảnh báo lặp.
        <br />• <strong>Từ chối gói tin cũ sai thứ tự:</strong> Gói mang số thứ tự nhỏ hơn trạng thái mới nhất bị ghi
        nhận từ chối, ngăn dữ liệu trễ ghi đè hiện trạng mới.
        <br />• <strong>Trọng số độ tin cậy theo nguồn:</strong> Ưu tiên biên bản kiểm tra đã xác nhận của kỹ sư hơn
        suy luận cảm biến nhiễu.
        <br />• <strong>Cảnh báo dữ liệu cũ (STALE):</strong> Quá 120 giây không nhận quan sát mới, tài sản đổi cờ{' '}
        <code>STALE</code> kèm tuổi dữ liệu chính xác theo giây.
      </Callout>

      <h2>3. Xác thực An toàn và Ma trận Phân quyền 10 Vai trò (RBAC)</h2>
      <p className="lead">
        Mọi mật khẩu được băm bằng thuật toán <strong>Argon2id</strong> (tuyệt đối không lưu văn bản thuần), hỗ trợ mã
        phiên <code>JWT</code> ngắn hạn kèm xoay vòng mã làm mới, thu hồi phiên tức thì, xác thực hai lớp{' '}
        <code>TOTP MFA</code> tùy chọn và khóa tài khoản sau 5 lần đăng nhập sai trong 15 phút. Toàn bộ quyền được kiểm
        tra bắt buộc trên máy chủ FastAPI cùng cách ly dữ liệu chéo tổ chức.
      </p>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Vai trò nghiệp vụ</th>
              <th>Mã vai trò</th>
              <th>Phạm vi tài nguyên</th>
              <th>Quyền hạn và trách nhiệm chính</th>
            </tr>
          </thead>
          <tbody>
            {RBAC_ROLES.map((item) => (
              <tr key={item.code}>
                <td><strong>{item.role}</strong></td>
                <td className="mono">{item.code}</td>
                <td>{item.scope}</td>
                <td>{item.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small dim">
        Kiểm thử tự động tại <Src path="tests/security/test_rbac_isolation.py" /> xác nhận: từ chối truy cập chưa xác
        thực (<code>401</code>), từ chối truy cập dự án thuộc tổ chức khác (<code>403</code>), từ chối Quan sát viên gọi
        thao tác duyệt tiến độ/sự cố (<code>403</code>) và từ chối Công nhân đọc nhật ký kiểm toán quản trị (
        <code>403</code>).
      </p>

      <h2>4. Mô hình Phân tích Mối đe dọa STRIDE</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nhóm mối đe dọa STRIDE</th>
              <th>Kịch bản tấn công rủi ro</th>
              <th>Biện pháp phòng vệ đã triển khai trong mã nguồn</th>
            </tr>
          </thead>
          <tbody>
            {STRIDE_ROWS.map((row) => (
              <tr key={row.category}>
                <td><strong>{row.category}</strong></td>
                <td>{row.threat}</td>
                <td>{row.mitigation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
