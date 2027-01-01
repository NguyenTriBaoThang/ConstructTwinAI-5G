import { useState } from 'react'
import { TwinScene3D } from '../components/TwinScene3D'
import { Callout, PageHeader, Src, StatusBadge } from '../components/ui'

const ASSET_RELATIONS = [
  { from: 'CT-FOUND (Móng cọc)', relation: 'NÂNG ĐỠ', to: 'CT-CORE (Lõi bê tông cốt thép)' },
  { from: 'CT-ELEC-01 (Tủ điện tổng)', relation: 'CẤP NGUỒN', to: 'CT-CRANE-01 (Cần trục tháp TC-6015)' },
  { from: 'CT-ELEC-01 (Tủ điện tổng)', relation: 'CẤP NGUỒN', to: 'CT-OFFICE-01 (Văn phòng hiện trường)' },
  { from: 'CT-SCAF-W (Giàn giáo Tây)', relation: 'LIỀN KỀ', to: 'CT-FL4 (Sàn thi công tầng 4)' },
]

export default function DigitalTwin3D() {
  const [explode, setExplode] = useState(0)
  const [isolatedFloor, setIsolatedFloor] = useState<number | null>(null)
  const [showZones, setShowZones] = useState(true)
  const [show5GArcs, setShow5GArcs] = useState(true)

  return (
    <section>
      <PageHeader
        eyebrow="Bản sao số 3D và GIS"
        title="Công cụ Bản sao số 3D PBR, Mô hình BIM/IFC và Bản đồ Địa lý 3D"
        lead="Thay vì mô phỏng công trường bằng các khối hộp đơn giản, ConstructTwinAI-5G sử dụng 6 tài sản 3D chuẩn Physically Based Rendering (PBR) tổng cộng 31.728 tam giác liên kết trực tiếp với mã định danh tài sản trên máy chủ."
      />

      <div className="control-grid">
        <aside className="card">
          <div className="card-head">
            <h3 style={{ margin: 0 }}>Bảng điều khiển 3D tương tác</h3>
            <StatusBadge status="tested" />
          </div>
          <p className="small dim">
            Thử bóc tách tầng, cô lập tầng L1–L6, bật tắt vùng nguy hiểm an toàn và cung sóng 5G trực tiếp ngay trên
            mô hình GLB thật bên cạnh.
          </p>

          <div className="slider-field">
            <div className="slider-head">
              <label htmlFor="explode-range">Bóc tách các tầng công trình</label>
              <strong>{explode}%</strong>
            </div>
            <input
              id="explode-range"
              type="range"
              min={0}
              max={100}
              value={explode}
              onChange={(e) => setExplode(Number(e.target.value))}
            />
          </div>

          <div className="slider-field">
            <div className="slider-head">
              <span>Cô lập tầng thi công</span>
              <strong>{isolatedFloor === null ? 'Tất cả 6 tầng' : `Từ tầng 1 đến tầng ${isolatedFloor}`}</strong>
            </div>
            <div className="chips">
              <button
                type="button"
                className={`chip${isolatedFloor === null ? ' on' : ''}`}
                onClick={() => setIsolatedFloor(null)}
              >
                Tất cả
              </button>
              {[1, 2, 3, 4, 5, 6].map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`chip${isolatedFloor === level ? ' on' : ''}`}
                  onClick={() => setIsolatedFloor(level)}
                >
                  Tầng {level}
                </button>
              ))}
            </div>
          </div>

          <div className="chips" style={{ marginTop: 14 }}>
            <button
              type="button"
              className={`chip${showZones ? ' on' : ''}`}
              onClick={() => setShowZones((v) => !v)}
            >
              Vùng nguy hiểm: {showZones ? 'Đang bật' : 'Đang tắt'}
            </button>
            <button
              type="button"
              className={`chip${show5GArcs ? ' on' : ''}`}
              onClick={() => setShow5GArcs((v) => !v)}
            >
              Luồng gói tin 5G: {show5GArcs ? 'Đang bật' : 'Đang tắt'}
            </button>
          </div>

          <div className="small dim" style={{ marginTop: 16 }}>
            Trong ứng dụng đầy đủ (<code>/projects/[projectId]/digital-twin</code>), công cụ bổ sung thêm dòng thời
            gian tiến độ 4D (M1–M6), mặt cắt không gian, lớp phủ bản đồ nhiệt SINR 5G 3GPP (<code>InstancedMesh</code>),
            tuyến đi bộ kiểm thử chuyển giao 5G và đo khoảng cách 3D hai điểm.
          </div>
        </aside>

        <TwinScene3D
          explode={explode}
          isolatedFloor={isolatedFloor}
          showZones={showZones}
          show5GArcs={show5GArcs}
        />
      </div>

      <h2>Bộ 6 tệp tài sản 3D PBR đã tạo tái lập</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tệp mô hình GLB</th>
              <th>Dung lượng</th>
              <th>Thành phần và Vật liệu PBR</th>
              <th>Mã tài sản liên kết</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code>construction_site_tower.glb</code></td>
              <td>491 KB</td>
              <td>Tòa nhà 6 tầng, cột dầm thép, sàn bê tông cốt thép, vách kính tầng thấp, lõi thang máy</td>
              <td><code>CT-FOUND</code>, <code>CT-CORE</code>, <code>CT-FL1</code>..<code>CT-FL6</code></td>
            </tr>
            <tr>
              <td><code>site_environment.glb</code></td>
              <td>395 KB</td>
              <td>Mặt bằng địa hình, đường công vụ nhựa asphalt, hàng rào ranh giới, văn phòng tạm, giàn giáo Tây</td>
              <td><code>CT-OFFICE-01</code>, <code>CT-SCAF-W</code>, <code>CT-ELEC-01</code></td>
            </tr>
            <tr>
              <td><code>tower_crane_tc6015.glb</code></td>
              <td>223 KB</td>
              <td>Cần trục tháp TC-6015 thân giàn thép không gian, đối trọng, cabin điều khiển và cần vươn</td>
              <td><code>CT-CRANE-01</code></td>
            </tr>
            <tr>
              <td><code>dump_truck_hd.glb</code></td>
              <td>108 KB</td>
              <td>Xe ben vận chuyển vật liệu hạng nặng tại tuyến cổng phía Nam công trường</td>
              <td><code>CT-TRUCK-01</code></td>
            </tr>
            <tr>
              <td><code>excavator_pc200.glb</code></td>
              <td>43 KB</td>
              <td>Máy xúc bánh xích PC-200 gắn cảm biến rung động và nhiệt độ thủy lực</td>
              <td><code>CT-EXC-01</code></td>
            </tr>
            <tr>
              <td><code>worker_ppe.glb</code></td>
              <td>23 KB</td>
              <td>Nhân sự công trường mặc áo phản quang và mũ bảo hộ chuẩn màu an toàn</td>
              <td>Vùng giám sát an toàn lao động</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Đồ thị Quan hệ Tài sản và Liên kết Mô hình thông tin công trình (BIM/IFC)</h2>
      <div className="grid-two">
        <div className="card">
          <h3>Đồ thị Quan hệ Tài sản trực tuyến</h3>
          <p>
            Giúp kỹ sư lần ngược dây chuyền ảnh hưởng khi một tài sản phát sinh sự cố (ví dụ tủ điện tổng mất pha sẽ
            ảnh hưởng tới cần trục tháp và văn phòng tạm).
          </p>
          <ul style={{ paddingLeft: '1.2rem', margin: '10px 0 0' }}>
            {ASSET_RELATIONS.map((rel) => (
              <li key={`${rel.from}-${rel.to}`} style={{ marginBottom: 6 }}>
                <code>{rel.from}</code> → <strong style={{ color: 'var(--amber)' }}>{rel.relation}</strong> →{' '}
                <code>{rel.to}</code>
              </li>
            ))}
          </ul>
          <Src path="apps/web/src/app/projects/[projectId]/digital-twin/page.tsx" />
        </div>

        <div className="card">
          <h3>Nhập tệp BIM IFC và Bản đồ GIS 3D ngoại tuyến</h3>
          <p>
            <strong>Phân tích tệp IFC chuẩn ISO 10303-21:</strong> Kiểm tra mã băm <code>SHA-256</code>, trích xuất
            danh sách <code>IFC GUID</code> và tầng công trình bằng trình phân tích tích hợp (tự động chuyển sang{' '}
            <code>IfcOpenShell</code> nếu đã cài đặt), kèm tệp mẫu <code>sample_saigon_tower.ifc</code>.
          </p>
          <p>
            <strong>Bản đồ GIS 3D MapLibre GL JS:</strong> Vẽ hoàn toàn ngoại tuyến tại tọa độ{' '}
            <code>10.8505° Bắc, 106.7717° Đông</code> với khối nhà 3D, 3 vùng phát sóng trạm gốc 5G băng tần{' '}
            <code>n78</code>, đa giác vùng nguy hiểm và xuất tệp chuẩn <code>GeoJSON (RFC 7946)</code>.
          </p>
          <Src path="services/api/app/services/ifc_parser.py · apps/web/src/components/gis/SiteGeoMap.tsx" />
        </div>
      </div>

      <Callout title="Phân biệt rõ trạng thái đo từ cảm biến và chuyển động minh họa">
        Mọi chuyển động trang trí (như hiệu ứng gói tin bay trên cung 5G) được tách biệt hoàn toàn với trạng thái nghiệp
        vụ tài sản (<code>NORMAL</code>, <code>WARNING</code>, <code>CRITICAL</code>, <code>STALE</code>). Khi một thiết
        bị ngưng gửi dữ liệu quá <strong>120 giây</strong>, giao diện Bản sao số 3D hiển thị rõ nhãn{' '}
        <code>STALE</code> kèm số giây trôi qua thay vì đánh lừa người vận hành bằng dữ liệu cũ.
      </Callout>
    </section>
  )
}
