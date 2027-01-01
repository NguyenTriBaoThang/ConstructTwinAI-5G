import type { ScreenshotItem } from '../components/ui'
import type { StatusKind } from './site'

export interface ArchNode {
  id: string
  label: string
  sub: string
  x: number
  y: number
  w: number
  h: number
  tone: 'site' | 'net' | 'ai' | 'data'
  responsibility: string
  technology: string
  input: string
  output: string
  location: string
}

export interface EntityDoc {
  name: string
  table: string
  note: string
  fields: string[]
}

export interface DecisionDoc {
  component: string
  owns: string
  detail: string
  never: string
  where: string
}

export interface TreeNode {
  name: string
  note: string
  children?: TreeNode[]
}

export const SCREENSHOTS: ScreenshotItem[] = [
  {
    id: 'landing',
    src: './img/landing-hero.jpg',
    title: '1. Trang chủ Kể chuyện 3D Tương tác',
    caption:
      'Mô hình công trường 3D PBR 31.728 tam giác tải trực tiếp trên trình duyệt kèm luồng gói tin 5G đa lớp và bóc tách tầng theo cuộn trang.',
    route: '/',
  },
  {
    id: 'digital-twin',
    src: './img/digital-twin-3d.jpg',
    title: '2. Trung tâm Điều hành Bản sao số 3D và Đồ thị Quan hệ Tài sản',
    caption:
      'Đồng bộ WebSocket thời gian thực, tách tầng L1–L6, mặt cắt không gian, dòng thời gian 4D, lớp phủ sóng 5G theo chuẩn 3GPP và đồ thị quan hệ tài sản tương tác.',
    route: '/projects/[projectId]/digital-twin',
  },
  {
    id: 'safety-ppe',
    src: './img/safety-ppe-camera.jpg',
    title: '3. Trung tâm An toàn Lao động Trí tuệ nhân tạo và Camera',
    caption:
      'Suy luận thật trên CPU bằng ONNX Runtime 1.32.0 với Construction-PPE YOLOv8n (CC-BY-4.0), so sánh 3 bộ máy thị giác máy tính và tắt nhận diện khuôn mặt.',
    route: '/projects/[projectId]/cameras',
  },
  {
    id: 'iot-fusion',
    src: './img/iot-fusion-lab.jpg',
    title: '4. Thiết bị Internet vạn vật và Phòng kiểm chứng Hợp nhất Trạng thái AI-M7',
    caption:
      'Nhập nhật ký cảm biến thật dạng CSV, hàng đợi lưu đệm ngoại tuyến phía máy khách và kiểm chứng khử trùng lặp khóa bất biến cùng từ chối gói cũ sai thứ tự.',
    route: '/projects/[projectId]/iot',
  },
  {
    id: 'network-field',
    src: './img/network-field-test.jpg',
    title: '5. Mạng Công trường — Đo kiểm Đường truyền Thực tế (HTTP)',
    caption:
      'Giao thức BROWSER_HTTP_V1 đo độ trễ khứ hồi khi rảnh và khi tải lên đồng thời tệp 512 KiB, tính phân vị p10/p95, đối chiếu tải camera và xuất mẫu gốc JSON.',
    route: '/projects/[projectId]/network',
  },
  {
    id: 'network-sim',
    src: './img/network-5g-simulation.jpg',
    title: '6. Mạng Công trường — Mô phỏng 5G và So sánh 6 Chiến lược Truyền dẫn',
    caption:
      'Bộ tính toán tương tác đối chiếu 6 chiến lược truyền dẫn từ cố định tốc độ bit đến tối ưu ngữ nghĩa Lyapunov trên kịch bản mất sóng hoàn toàn OUTAGE_BLACKOUT.',
    route: '/projects/[projectId]/network',
  },
]

export const CORE_CAPABILITIES: Array<{
  title: string
  status: StatusKind
  body: string
  evidence: string
}> = [
  {
    title: 'Bản sao số 3D PBR và Bản đồ Địa lý 3D ngoại tuyến',
    status: 'tested',
    body: 'Tích hợp 6 tệp GLB PBR (31.728 tam giác, 1,28 MB) tách từng tầng L1–L6, bóc tách công trình, mặt cắt, dòng thời gian 4D, đo khoảng cách 3D, lớp phủ cường độ sóng 5G theo chuẩn 3GPP và bản đồ MapLibre GL JS hoàn toàn ngoại tuyến.',
    evidence: 'apps/web/src/components/twin/ConstructionTwinScene.tsx',
  },
  {
    title: 'Quản lý Mô hình thông tin công trình (BIM/IFC)',
    status: 'tested',
    body: 'Trình phân tích tệp chuẩn ISO 10303-21 (.ifc) trích xuất mã IFC GUID, đối tượng kết cấu, kiểm tra mã băm SHA-256, đối chiếu phiên bản và tự động chuyển tiếp sang IfcOpenShell nếu máy chủ đã cài đặt.',
    evidence: 'services/api/app/services/ifc_parser.py',
  },
  {
    title: 'An toàn lao động Trí tuệ nhân tạo bằng ONNX Runtime',
    status: 'experimental',
    body: 'Chạy suy luận thật trên CPU với Construction-PPE YOLOv8n (CC-BY-4.0, 10 lớp đối tượng công trường), dự phòng YOLOX-Nano (Apache-2.0) và OpenCV HOG, kết hợp theo dõi ByteTrackLite và duyệt sự cố bắt buộc có con người.',
    evidence: 'services/api/app/services/cv_detector.py',
  },
  {
    title: 'Tiến độ thi công theo Cấu trúc phân rã công việc và Ảnh Trước - Sau',
    status: 'tested',
    body: 'Tính tiến độ thi công bằng tổng trọng số hạng mục kết cấu đã được Kỹ sư hiện trường xác nhận; tích hợp phát hiện thay đổi hình ảnh thật bằng thuật toán OpenCV ORB kết hợp RANSAC Homography.',
    evidence: 'services/api/app/services/visual_change.py',
  },
  {
    title: 'Chẩn đoán bất thường và Phổ rung động thiết bị (AI-M5)',
    status: 'tested',
    body: 'Tổ hợp Isolation Forest, độ lệch tuyệt đối trung vị bền vững (Robust MAD), phát hiện trôi dữ liệu Page-CUSUM và phổ tần số rung động thực bằng NumPy rFFT cho máy xúc và cần trục.',
    evidence: 'services/api/app/services/anomaly.py',
  },
  {
    title: 'Tối ưu truyền dẫn 5G Lyapunov và Đo thực địa HTTP (AI-M6)',
    status: 'simulated',
    body: 'Kết hợp giao thức đo thực tế BROWSER_HTTP_V1 (đo cục bộ có xuất JSON kiểm toán) với mô hình tối ưu Lyapunov đa hàng đợi, bộ giải KKT, truyền sóng 3GPP TR 38.901 và chuyển giao TS 38.331.',
    evidence: 'services/api/app/services/network_optimizer.py',
  },
  {
    title: 'Hợp nhất trạng thái AI-M7 và Lưu đệm ngoại tuyến',
    status: 'tested',
    body: 'Khử trùng lặp theo khóa bất biến, từ chối gói tin cũ đến sai thứ tự, gắn nhãn Dữ liệu cũ (STALE) sau 120 giây không cập nhật mới và lưu đệm hàng đợi phía máy khách khi mất kết nối.',
    evidence: 'services/api/app/services/state_fusion.py',
  },
  {
    title: 'Trợ lý kỹ thuật song ngữ truy xuất tài liệu (AI-M8 RAG)',
    status: 'tested',
    body: 'Tìm kiếm lai BM25 kết hợp n-gram ký tự bằng hợp nhất thứ hạng đối nghịch (RRF) hỗ trợ Tiếng Việt không dấu, gắn dữ liệu thời gian thực từ cơ sở dữ liệu, kiểm soát quyền theo dự án và chặn 100% tiêm câu lệnh.',
    evidence: 'services/api/app/services/rag_assistant.py',
  },
]

export const ARCH_NODES: ArchNode[] = [
  {
    id: 'site',
    label: 'Công trường Vật lý',
    sub: 'Camera · ESP32 · Cơ giới',
    x: 24,
    y: 28,
    w: 215,
    h: 66,
    tone: 'site',
    responsibility:
      'Thu nhận hình ảnh giám sát, chuỗi thời gian nhiệt độ, độ rung, dòng điện và vị trí thi công từ thiết bị tại hiện trường.',
    technology: 'Camera an ninh / Điện thoại, vi điều khiển ESP32 kết nối Wi-Fi, bộ mô phỏng cảm biến CSV/Python',
    input: 'Hiện trạng công trường, chuyển động người lao động và thiết bị cơ giới',
    output: 'Khung hình nén, gói tin cảm biến kèm mã thiết bị, số thứ tự và mốc thời gian',
    location: 'iot/esp32/ và iot/sensor-simulator/',
  },
  {
    id: 'gateway',
    label: 'Cổng Không dây 5G / 4G',
    sub: '5G CPE · Lưu đệm ngoại tuyến',
    x: 274,
    y: 28,
    w: 220,
    h: 66,
    tone: 'net',
    responsibility:
      'Truyền dữ liệu từ công trường về lớp biên qua 5G, 4G LTE hoặc Wi-Fi 6; kích hoạt hàng đợi lưu đệm khi mất kết nối.',
    technology: 'Bộ định tuyến 5G CPE, dự phòng 4G LTE / Wi-Fi 6, hàng đợi lưu trữ cục bộ',
    input: 'Luồng hình ảnh camera và gói tin cảm biến từ công trường',
    output: 'Gói tin ưu tiên cảnh báo khẩn cấp và luồng hình ảnh thích ứng',
    location: 'apps/web/src/lib/linkProbe.ts và network/',
  },
  {
    id: 'ingest',
    label: 'Tiếp nhận Biên và AI-M6',
    sub: 'MQTT · WebRTC · Lyapunov',
    x: 528,
    y: 28,
    w: 215,
    h: 66,
    tone: 'net',
    responsibility:
      'Môi giới thông điệp MQTT, thu nhận luồng WebRTC và tính toán chính sách điều chỉnh tốc độ bit, vùng quan tâm ROI và tần suất đồng bộ.',
    technology: 'Eclipse Mosquitto, MediaMTX, Bộ tối ưu truyền dẫn ngữ nghĩa AI-M6',
    input: 'Thông số mạng (băng thông, độ trễ, mất gói), mức độ rủi ro và luồng dữ liệu',
    output: 'Chính sách truyền dẫn thích ứng và gói dữ liệu đã phân loại ưu tiên',
    location: 'services/api/app/services/network_optimizer.py',
  },
  {
    id: 'ai',
    label: 'Động cơ Trí tuệ nhân tạo',
    sub: 'PPE · ORB · rFFT · RAG',
    x: 24,
    y: 162,
    w: 225,
    h: 68,
    tone: 'ai',
    responsibility:
      'Phát hiện thiếu trang bị bảo hộ cá nhân, theo dõi vùng cấm, đối chiếu ảnh tiến độ, phát hiện rung động bất thường và trả lời truy vấn kỹ thuật có trích dẫn.',
    technology: 'ONNX Runtime YOLOv8n, OpenCV ORB-RANSAC, Isolation Forest + Page-CUSUM + rFFT, BM25-RRF',
    input: 'Khung hình camera, ảnh trước - sau, chuỗi thời gian cảm biến và tài liệu quy trình',
    output: 'Sự cố an toàn chờ duyệt, bản đồ thay đổi tiến độ, điểm bất thường và câu trả lời kèm nguồn',
    location: 'services/api/app/services/cv_detector.py và ai/',
  },
  {
    id: 'fusion',
    label: 'Hợp nhất Trạng thái AI-M7',
    sub: 'Chống trùng lặp · Thứ tự',
    x: 284,
    y: 162,
    w: 225,
    h: 68,
    tone: 'ai',
    responsibility:
      'Tổng hợp trạng thái từ cảm biến, camera, kiểm tra thủ công và tiến độ; loại gói trùng lặp khóa bất biến, từ chối gói cũ sai thứ tự và gắn cờ dữ liệu cũ.',
    technology: 'Python, SQLAlchemy 2.0, Thuật toán hợp nhất trọng số độ tin cậy',
    input: 'Quan sát từ IoT, sự kiện AI, cập nhật tiến độ và kiểm định thiết bị',
    output: 'Trạng thái mới nhất của tài sản CT-* và nhật ký lịch sử bất biến asset_events',
    location: 'services/api/app/services/state_fusion.py',
  },
  {
    id: 'api',
    label: 'Lõi FastAPI và RBAC',
    sub: '88 API · WebSocket · Argon2id',
    x: 544,
    y: 162,
    w: 220,
    h: 68,
    tone: 'net',
    responsibility:
      'Cung cấp 88 điểm cuối REST API, kênh WebSocket đẩy trạng thái 3D theo từng dự án, thực thi phân quyền 10 vai trò, cách ly tổ chức và xuất báo cáo PDF/CSV.',
    technology: 'FastAPI, Pydantic v2, Argon2id, JWT xoay vòng, TOTP MFA, ReportLab',
    input: 'Yêu cầu xác thực từ ứng dụng web, thiết bị hiện trường và bộ kiểm thử',
    output: 'Phản hồi JSON có cấu trúc, luồng cập nhật WebSocket và nhật ký kiểm toán',
    location: 'services/api/app/main.py và routers/',
  },
  {
    id: 'data',
    label: 'Nền tảng Dữ liệu',
    sub: 'PostgreSQL · PostGIS · Redis',
    x: 130,
    y: 304,
    w: 255,
    h: 68,
    tone: 'data',
    responsibility:
      'Lưu trữ bền vững 38+ thực thể nghiệp vụ, dữ liệu không gian địa lý, chuỗi thời gian cảm biến, tệp BIM IFC, ảnh bằng chứng và bộ nhớ đệm phiên.',
    technology: 'PostgreSQL 16 (PostGIS, TimescaleDB, pgvector), SQLite cục bộ, Redis, MinIO',
    input: 'Bản ghi giao dịch, chuỗi thời gian telemetry và tệp tải lên có kiểm tra SHA-256',
    output: 'Truy vấn phân trang theo tổ chức, lịch sử chuỗi thời gian và tệp lưu trữ an toàn',
    location: 'services/api/app/models/entities.py và infrastructure/docker/',
  },
  {
    id: 'web',
    label: 'Trung tâm Điều hành 3D',
    sub: 'Next.js · Three.js · MapLibre',
    x: 425,
    y: 304,
    w: 265,
    h: 68,
    tone: 'site',
    responsibility:
      'Hiển thị 31 tuyến giao diện song ngữ Tiếng Việt - Tiếng Anh, Bản sao số 3D PBR, Bản đồ GIS 3D ngoại tuyến, phòng đo mạng HTTP và bảng điều khiển quản trị.',
    technology: 'Next.js App Router, React Three Fiber, Three.js, MapLibre GL JS, Zustand, TanStack Query',
    input: 'Dữ liệu REST API, sự kiện WebSocket trực tuyến và thao tác của người dùng',
    output: 'Hiển thị trực quan trạng thái công trường, xác minh sự cố, tiến độ và báo cáo',
    location: 'apps/web/src/',
  },
]

export const ARCH_EDGES: Array<[string, string]> = [
  ['site', 'gateway'],
  ['gateway', 'ingest'],
  ['ingest', 'ai'],
  ['ingest', 'fusion'],
  ['ai', 'fusion'],
  ['fusion', 'api'],
  ['fusion', 'data'],
  ['api', 'data'],
  ['api', 'web'],
]

export const CORE_ENTITIES: EntityDoc[] = [
  {
    name: 'Tổ chức và Dự án Xây dựng',
    table: 'organizations · projects · project_zones · buildings · floors',
    note: 'Tạo ranh giới cách ly dữ liệu đa tổ chức; mọi tài nguyên nghiệp vụ đều gắn khóa organization_id và project_id.',
    fields: ['id (UUID)', 'organization_id', 'project_id', 'boundary_geojson', 'elevation_m', 'status'],
  },
  {
    name: 'Tài sản Vật lý và Trạng thái Bản sao số',
    table: 'assets · asset_relationships · asset_states · asset_events',
    note: 'Mỗi tài sản có mã duy nhất (CT-CRANE-01, CT-EXC-01, CT-FL6), trạng thái hợp nhất mới nhất, nguồn gốc dữ liệu, độ tươi mới và chuỗi sự kiện bất biến.',
    fields: ['asset_code', 'state', 'source', 'quality_flag', 'sequence_number', 'idempotency_key', 'freshness_seconds'],
  },
  {
    name: 'Mô hình Thông tin Công trình và Ánh xạ',
    table: 'bim_models · bim_objects · asset_mappings',
    note: 'Lưu trữ phiên bản tệp IFC có mã băm SHA-256, danh sách IFC GUID trích xuất thật và liên kết 1-nhiều với tài sản 3D.',
    fields: ['filename', 'sha256_checksum', 'ifc_guid', 'ifc_class', 'storey_name', 'asset_id'],
  },
  {
    name: 'Thiết bị Internet vạn vật và Chuỗi thời gian',
    table: 'devices · sensors · telemetry · maintenance_orders',
    note: 'Quản lý xác thực thiết bị, mức pin, trạng thái trực tuyến/ngoại tuyến, chuỗi thời gian nhiệt độ - rung động - dòng điện và phiếu bảo trì.',
    fields: ['device_code', 'data_source', 'temperature_c', 'vibration_mm_s', 'current_a', 'anomaly_score'],
  },
  {
    name: 'An toàn Lao động, Tiến độ và Đo kiểm Mạng',
    table: 'cameras · safety_incidents · construction_tasks · progress_records · network_measurements',
    note: 'Hỗ trợ quy trình con người duyệt sự cố an toàn, tiến độ theo trọng số WBS và lưu trữ mẫu đo đường truyền HTTP cùng kết quả mô phỏng 5G.',
    fields: ['review_status', 'confidence', 'planned_weight', 'verified_by', 'campaign_code', 'rtt_p95_ms', 'ul_p10_mbps'],
  },
  {
    name: 'Tài liệu RAG, Phân quyền và Nhật ký Kiểm toán',
    table: 'users · roles · permissions · documents · sessions · audit_logs',
    note: 'Bảo vệ xác thực Argon2id, xoay vòng phiên JWT, khóa tài khoản khi đăng nhập sai, tìm kiếm tài liệu có giới hạn quyền và ghi vết kiểm toán.',
    fields: ['role_name', 'actor_user_id', 'action', 'resource_type', 'outcome', 'ip_address', 'created_at'],
  },
]

export const TECH_DECISIONS: DecisionDoc[] = [
  {
    component: 'Ranh giới Điều khiển An toàn',
    owns: 'Chỉ cho phép giao tiếp hai chiều ở thao tác phi an toàn trọng yếu (cấu hình luồng, duyệt sự cố, cập nhật kiểm tra).',
    detail: 'Giảm nguy cơ tai nạn vật lý nếu mạng bị trễ hoặc thiết bị bị xâm nhập.',
    never: 'Tuyệt đối không điều khiển tự động cần trục tháp, máy xúc, cầu dao điện hay cơ cấu nâng hạ.',
    where: 'docs/architecture/SYSTEM_ARCHITECTURE.md',
  },
  {
    component: 'Thực thi Phân quyền RBAC trên Máy chủ',
    owns: 'Kiểm tra tổ chức, dự án và danh sách quyền ở mọi điểm cuối FastAPI và kết nối WebSocket.',
    detail: 'Ẩn nút trên giao diện chỉ phục vụ trải nghiệm người dùng, không phải hàng rào bảo mật.',
    never: 'Không tin cậy vai trò gửi từ trình duyệt và không trả tài liệu chéo tổ chức.',
    where: 'services/api/app/core/rbac.py',
  },
  {
    component: 'Tách biệt Dữ liệu Thực tế và Mô phỏng',
    owns: 'Mọi bản ghi đo mạng, cảm biến và AI đều mang trường nguồn dữ liệu rõ ràng (MEASURED / SIMULATED / LOOPBACK).',
    detail: 'Giúp hội đồng đánh giá phân biệt ngay đâu là đo thực tế, đâu là mô phỏng tái lập.',
    never: 'Không trộn kết quả mô phỏng 3GPP vào bảng đo thực địa HTTP và không hiển thị dữ liệu cũ như trực tuyến.',
    where: 'services/api/app/services/http_probe.py',
  },
  {
    component: 'Con người trong Vòng lặp An toàn',
    owns: 'Trí tuệ nhân tạo chỉ đề xuất sự cố kèm độ tin cậy và ảnh cắt; Cán bộ an toàn lao động xác nhận hoặc đánh dấu báo động giả.',
    detail: 'Giảm rủi ro báo động nhầm do điều kiện ánh sáng, góc quay hoặc che khuất.',
    never: 'Không nhận diện khuôn mặt người lao động mặc định và không dùng phát hiện AI làm căn cứ kỷ luật tự động.',
    where: 'services/api/app/routers/operations.py',
  },
]

export const REPO_TREE: TreeNode[] = [
  {
    name: 'apps',
    note: 'Các ứng dụng phía người dùng',
    children: [
      { name: 'web', note: 'Ứng dụng Next.js 15 App Router với 31 tuyến trang, Bản sao số 3D PBR và Bản đồ GIS 3D' },
      { name: 'mobile', note: 'Khung mở rộng ứng dụng di động hiện trường' },
      { name: 'admin', note: 'Khung cấu hình cổng quản trị mở rộng' },
    ],
  },
  {
    name: 'services/api',
    note: 'Máy chủ nghiệp vụ FastAPI (88 điểm cuối REST + WebSocket)',
    children: [
      { name: 'app/core', note: 'Cấu hình môi trường, bảo mật Argon2id/JWT/TOTP, RBAC 10 vai trò và WebSocket' },
      { name: 'app/models', note: 'Mô hình SQLAlchemy 2.0 gồm 38+ bảng tương thích PostgreSQL và SQLite' },
      { name: 'app/routers', note: 'Nhóm định tuyến auth, projects, operations và platform' },
      { name: 'app/services', note: 'Thị giác ONNX PPE, ORB-RANSAC, IFC parser, rFFT/CUSUM, AI-M6 5G, AI-M7 Fusion, AI-M8 RAG, HTTP probe' },
    ],
  },
  {
    name: 'ai',
    note: 'Trí tuệ nhân tạo, suy luận thị giác máy tính và thẻ mô hình',
    children: [
      { name: 'inference', note: 'Bộ theo dõi ByteTrackLite 2 giai đoạn và quy tắc an toàn PPE' },
      { name: 'weights', note: 'Trình tải trọng số ONNX nguồn mở hợp pháp (CC-BY-4.0 / Apache-2.0)' },
      { name: 'model-cards', note: 'Thẻ mô hình minh bạch giới hạn và giấy phép sử dụng' },
    ],
  },
  {
    name: 'digital-twin',
    note: 'Công cụ sinh 6 mô hình 3D GLB PBR và tệp mẫu BIM IFC (sample_saigon_tower.ifc)',
  },
  {
    name: 'iot',
    note: 'Cấu hình Eclipse Mosquitto MQTT, mã nguồn tham chiếu ESP32 và bộ mô phỏng cảm biến CSV',
  },
  {
    name: 'network',
    note: 'Thí nghiệm mô phỏng 5G, trình kiểm toán verify_http_probe.py, cấu hình tham chiếu Open5GS / UERANSIM / ns-3',
  },
  {
    name: 'research',
    note: 'Tổng quan 8 bài báo quốc tế Q1/Q2/A*, 6 câu hỏi nghiên cứu và tệp kết quả JSON/CSV tái lập',
  },
  {
    name: 'docs',
    note: 'Đặc tả kiến trúc, lược đồ ERD, RBAC, mô hình STRIDE, đối chiếu REV WIC 2026 và OpenAPI JSON',
  },
  {
    name: 'docs-site',
    note: 'Cổng Tài liệu Kỹ thuật trực tuyến hiện tại (Vite + React + Three.js) xuất bản lên GitHub Pages',
  },
  {
    name: 'tests',
    note: 'Kiểm thử đơn vị, tích hợp, bảo mật RBAC/chéo tổ chức và kiểm thử trình duyệt Google Chrome thật',
  },
]

export const AI_MODULES: Array<{
  code: string
  name: string
  status: StatusKind
  method: string
  inputs: string
  outputs: string
  honesty: string
  source: string
}> = [
  {
    code: 'AI-M1',
    name: 'Phát hiện Trang bị bảo hộ cá nhân (PPE)',
    status: 'experimental',
    method: 'ONNX Runtime 1.32.0 chạy Construction-PPE YOLOv8n (CC-BY-4.0, 10 lớp); dự phòng Megvii YOLOX-Nano (Apache-2.0) và OpenCV HOG.',
    inputs: 'Khung hình webcam trực tiếp, ảnh công trường tải lên hoặc mẫu kiểm thử.',
    outputs: 'Hộp bao đối tượng, độ tin cậy, kiểm tra tương quan không gian người - mũ - áo phản quang.',
    honesty: 'Trọng số nguồn mở chưa có chỉ số mAP trên tập dữ liệu công trường Việt Nam độc lập; yêu cầu Cán bộ an toàn xác minh. Tắt nhận diện khuôn mặt.',
    source: 'services/api/app/services/cv_detector.py',
  },
  {
    code: 'AI-M2',
    name: 'Theo dõi Đa đối tượng và Vùng cấm An toàn',
    status: 'tested',
    method: 'ByteTrackLite (Kalman hai giai đoạn khôi phục hộp điểm thấp khi bị che khuất) + Chống rung cảnh báo theo thời gian + Thuật toán bắn tia đa giác.',
    inputs: 'Danh sách hộp bao phát hiện liên tiếp theo khung hình và tọa độ đa giác vùng cấm.',
    outputs: 'Mã định danh quỹ đạo (Track ID), sự kiện xâm nhập vùng cấm và cảnh báo đã khử nhiễu.',
    honesty: 'Không tuyên bố đo khoảng cách mét chính xác từ camera đơn chưa hiệu chuẩn mặt phẳng đồng nhất.',
    source: 'ai/inference/safety_ppe_pipeline.py',
  },
  {
    code: 'AI-M3',
    name: 'Nhận diện Biến đổi Tiến độ Thi công',
    status: 'tested',
    method: 'Thuật toán OpenCV ORB kết hợp RANSAC Homography căn chỉnh hai ảnh Trước - Sau, tạo bản đồ nhiệt thay đổi + công thức trọng số WBS có xác nhận kỹ sư.',
    inputs: 'Cặp ảnh chụp hiện trường theo mốc thời gian và danh sách hạng mục WBS gắn BIM.',
    outputs: 'Tỉ lệ vùng thay đổi hình học, ảnh chồng lớp nhiệt và tiến độ phần trăm có đối chiếu kế hoạch.',
    honesty: 'Không tự suy diễn tiến độ tổng công trình từ phân loại ảnh đơn lẻ; mọi thay đổi phần trăm chính thức cần Kỹ sư hiện trường xác nhận.',
    source: 'services/api/app/services/visual_change.py',
  },
  {
    code: 'AI-M4',
    name: 'Tái tạo 3D và Phát hiện Biến đổi Hình học',
    status: 'planned',
    method: 'Quy trình nghiên cứu kết hợp COLMAP (Structure-from-Motion), Open3D (đăng ký đám mây điểm ICP) và 3D Gaussian Splatting phục vụ trực quan hóa.',
    inputs: 'Bộ ảnh đa góc chụp, tham số camera, điểm khống chế tỉ lệ và mô hình BIM tham chiếu.',
    outputs: 'Đám mây điểm căn chỉnh, sai số hình học RMSE và vùng sai lệch so với thiết kế.',
    honesty: 'Thuộc lộ trình nghiên cứu mở rộng; không khẳng định cảnh Gaussian Splatting tự động cho ra phép đo kỹ thuật chuẩn BIM khi chưa hiệu chuẩn tỉ lệ.',
    source: 'research/research-questions/',
  },
  {
    code: 'AI-M5',
    name: 'Chẩn đoán Bất thường và Phổ Rung Thiết bị',
    status: 'tested',
    method: 'Tổ hợp Isolation Forest + Độ lệch tuyệt đối trung vị bền vững (Robust MAD) + Page-CUSUM phát hiện trôi dữ liệu + Phân tích phổ tần số rung thực NumPy rFFT.',
    inputs: 'Chuỗi thời gian nhiệt độ, rung động (mm/s), dòng điện, điện áp và giờ vận hành.',
    outputs: 'Điểm bất thường tổng hợp, giá trị p thực nghiệm, đỉnh tần số rung nổi bật và gợi ý tạo phiếu bảo trì.',
    honesty: 'Không tuyên bố dự báo tuổi thọ còn lại (RUL) vì chưa có tập dữ liệu vận hành đến hỏng hóc thực tế.',
    source: 'services/api/app/services/anomaly.py',
  },
  {
    code: 'AI-M6',
    name: 'Tối ưu Truyền dẫn Ngữ nghĩa Thích ứng 5G',
    status: 'simulated',
    method: 'Tối ưu độ trôi và phạt Lyapunov đa hàng đợi (Q_buf, Q_aoi, Q_safety) + Bộ giải đối ngẫu KKT + Truyền sóng 3GPP TR 38.901 + Chuyển giao TS 38.331 + Pareto M/G/1.',
    inputs: 'Băng thông đường lên, độ trễ khứ hồi, mất gói, dao động trễ, mức độ rủi ro sự kiện và tuổi thông tin.',
    outputs: 'Tốc độ bit, khung hình mỗi giây, cắt vùng quan tâm ROI, chuyển xử lý biên và kích hoạt lưu đệm.',
    honesty: 'Đạt ưu thế thống kê p < 0,001 qua 20 hạt giống trong mô phỏng tái lập; tách biệt hoàn toàn với đo thực địa HTTP và không khẳng định cam kết nhà mạng.',
    source: 'services/api/app/services/network_optimizer.py',
  },
  {
    code: 'AI-M7',
    name: 'Hợp nhất Trạng thái Bản sao số Đa nguồn',
    status: 'tested',
    method: 'Khử trùng lặp theo khóa bất biến (idempotency_key), từ chối gói cũ sai thứ tự số thứ tự, tổng hợp trọng số theo độ tin cậy nguồn và kiểm tra độ tươi mới.',
    inputs: 'Sự kiện cảm biến IoT, phát hiện camera AI, biên bản kiểm tra thủ công và cập nhật WBS.',
    outputs: 'Trạng thái chuẩn hóa mới nhất của tài sản CT-*, nhãn dữ liệu cũ STALE sau 120 giây và sự kiện WebSocket.',
    honesty: 'Chưa hiển thị dữ liệu cũ như trực tuyến; người vận hành nhìn thấy chính xác tuổi dữ liệu theo giây.',
    source: 'services/api/app/services/state_fusion.py',
  },
  {
    code: 'AI-M8',
    name: 'Trợ lý Kỹ thuật Song ngữ Truy xuất Tài liệu (RAG)',
    status: 'tested',
    method: 'Tìm kiếm lai BM25Okapi kết hợp Char-NGram bằng hợp nhất thứ hạng đối nghịch (RRF) có chuẩn hóa bỏ dấu Tiếng Việt + gắn trạng thái cơ sở dữ liệu dự án.',
    inputs: 'Câu hỏi Tiếng Việt có dấu, không dấu hoặc Tiếng Anh của người dùng đã xác thực.',
    outputs: 'Câu trả lời có trích dẫn nguồn tài liệu cụ thể và lọc chặt theo quyền dự án trước khi truy xuất.',
    honesty: 'Đạt MRR = 0,9375, Recall@3 = 1,0, chặn 100% mẫu tiêm câu lệnh và 0% rò rỉ chéo tổ chức trên tập kiểm chuẩn nội bộ; chỉ đọc, không có công cụ thực thi lệnh.',
    source: 'services/api/app/services/rag_assistant.py',
  },
]

export const CV_BENCHMARK_REAL = [
  {
    label: 'Construction-PPE YOLOv8n ONNX (CC-BY-4.0)',
    backend: 'ONNX Runtime 1.32.0 CPU',
    ppeCapable: 'Có (10 lớp công trường)',
    latencyMs: '1.303,3 ms',
    fps: '0,8 khung hình/giây',
    note: 'Thời gian đo thực trên CPU cục bộ không có card đồ họa rời.',
  },
  {
    label: 'OpenCV 4.14 HOG People Detector',
    backend: 'OpenCV 4.14.0 CPU',
    ppeCapable: 'Không (chỉ phát hiện người)',
    latencyMs: '2.234,5 ms',
    fps: '0,4 khung hình/giây',
    note: 'Bộ dự phòng tự động khi chưa tải trọng số ONNX.',
  },
  {
    label: 'Megvii YOLOX-Nano ONNX (Apache-2.0)',
    backend: 'ONNX Runtime 1.32.0 CPU',
    ppeCapable: 'Không (80 lớp COCO tổng quát)',
    latencyMs: '3.235,5 ms',
    fps: '0,3 khung hình/giây',
    note: 'Mô hình đối chứng mã nguồn mở trên CPU cùng khung hình.',
  },
]

export const WILCOXON_20_SEEDS = [
  {
    strategy: 'FIXED_BITRATE',
    viName: 'Cố định tốc độ bit',
    objMean: '0,3672 ± 0,0236',
    bwSave: '0,86%',
    delivery: '69,12%',
    aoi: '836,7 ms',
    recovery: '91,58%',
    pVal: '2×10⁻⁶ (***)',
    highlight: false,
  },
  {
    strategy: 'BANDWIDTH_ONLY',
    viName: 'Chỉ thích ứng băng thông',
    objMean: '0,5544 ± 0,0024',
    bwSave: '45,04%',
    delivery: '97,22%',
    aoi: '790,1 ms',
    recovery: '91,58%',
    pVal: '8,8×10⁻⁵ (***)',
    highlight: false,
  },
  {
    strategy: 'PRIORITY_ONLY',
    viName: 'Chỉ ưu tiên sự kiện',
    objMean: '0,5470 ± 0,0072',
    bwSave: '53,50%',
    delivery: '92,51%',
    aoi: '595,6 ms',
    recovery: '91,58%',
    pVal: '2×10⁻⁶ (***)',
    highlight: false,
  },
  {
    strategy: 'CONVENTIONAL_ABR',
    viName: 'Thích ứng tốc độ bit cổ điển',
    objMean: '0,5974 ± 0,0018',
    bwSave: '52,84%',
    delivery: '97,12%',
    aoi: '409,8 ms',
    recovery: '91,58%',
    pVal: '8,8×10⁻⁵ (***)',
    highlight: false,
  },
  {
    strategy: 'RISK_AWARE_SEMANTIC',
    viName: 'Ngữ nghĩa theo rủi ro (cơ sở)',
    objMean: '0,6087 ± 0,0036',
    bwSave: '72,65%',
    delivery: '98,36%',
    aoi: '652,5 ms',
    recovery: '99,79%',
    pVal: '8,8×10⁻⁵ (***)',
    highlight: false,
  },
  {
    strategy: 'LYAPUNOV_SEMANTIC',
    viName: 'Ngữ nghĩa Lyapunov (Đề xuất chính)',
    objMean: '0,6507 ± 0,0028',
    bwSave: '76,80%',
    delivery: '99,87%',
    aoi: '422,5 ms',
    recovery: '100,00%',
    pVal: 'Chuẩn tham chiếu',
    highlight: true,
  },
]

export const OUTAGE_BLACKOUT_ROWS = [
  { strategy: 'FIXED_BITRATE', obj: '0,3442', bwSave: '0,86%', recovery: '56,82%', dropped: '19', aoi: '1.290,4 ms', highlight: false },
  { strategy: 'CONVENTIONAL_ABR', obj: '0,4899', bwSave: '52,88%', recovery: '56,82%', dropped: '19', aoi: '975,2 ms', highlight: false },
  { strategy: 'BANDWIDTH_ONLY', obj: '0,4548', bwSave: '46,19%', recovery: '56,82%', dropped: '19', aoi: '1.835,6 ms', highlight: false },
  { strategy: 'PRIORITY_ONLY', obj: '0,4844', bwSave: '55,14%', recovery: '56,82%', dropped: '19', aoi: '1.144,9 ms', highlight: false },
  { strategy: 'RISK_AWARE_SEMANTIC', obj: '0,5041', bwSave: '74,03%', recovery: '100,00%', dropped: '0', aoi: '1.349,4 ms', highlight: false },
  { strategy: 'LYAPUNOV_SEMANTIC', obj: '0,5506', bwSave: '79,74%', recovery: '100,00%', dropped: '0', aoi: '1.636,8 ms', highlight: true },
]

export const VIETNAM_SPECTRUM_3GPP = [
  { band: 'n78 (Khối C2)', carrier: 'VNPT VinaPhone', freq: '3,75 GHz / 100 MHz', meanSinr: '24,41 dB', coreMinSinr: '-5,84 dB', ulMbps: '17,40 Mbps', degraded: '5,6%' },
  { band: 'n78 (Khối C3)', carrier: 'MobiFone', freq: '3,85 GHz / 100 MHz', meanSinr: '24,18 dB', coreMinSinr: '-6,56 dB', ulMbps: '17,27 Mbps', degraded: '5,6%' },
  { band: 'n41 (Khối B1)', carrier: 'Viettel', freq: '2,55 GHz / 100 MHz', meanSinr: '26,29 dB', coreMinSinr: '+0,51 dB', ulMbps: '18,64 Mbps', degraded: '4,2%' },
  { band: 'n28 (Khối B2–B2\')', carrier: 'Viettel Băng thấp', freq: '0,75 GHz / 10 MHz FDD', meanSinr: '29,91 dB', coreMinSinr: '+28,51 dB', ulMbps: '7,96 Mbps', degraded: '0,0%' },
  { band: 'LTE B3 (Đối chứng 4G)', carrier: '4G LTE Tham chiếu', freq: '1,80 GHz / 20 MHz FDD', meanSinr: '28,43 dB', coreMinSinr: '+11,47 dB', ulMbps: '15,61 Mbps', degraded: '0,0%' },
]

export const WALK_TEST_5G = [
  { strategy: 'SINGLE_N78_ONLY', ul: '15,61 Mbps', meanAoi: '89,6 ms', p95Aoi: '91,4 ms', handovers: '0', pingPong: '0', outage: '2,50%', continuity: '97,50%', highlight: false },
  { strategy: 'NAIVE_BEST_RSRP', ul: '13,95 Mbps', meanAoi: '73,2 ms', p95Aoi: '139,5 ms', handovers: '15', pingPong: '6', outage: '0,00%', continuity: '100,00%', highlight: false },
  { strategy: 'EVENT_A3_HYSTERESIS', ul: '15,57 Mbps', meanAoi: '59,6 ms', p95Aoi: '79,6 ms', handovers: '2', pingPong: '0', outage: '0,00%', continuity: '100,00%', highlight: false },
  { strategy: 'PROPOSED_5G_DC_LYAPUNOV', ul: '19,83 Mbps', meanAoi: '48,9 ms', p95Aoi: '60,2 ms', handovers: '2', pingPong: '0', outage: '0,00%', continuity: '100,00%', highlight: true },
]

export const MEC_PARETO_PROFILES = [
  { profile: '4G LTE Trung bình', ul: '4,5 Mbps', rtt: '58 ms', edgeMs: '220,3 ms', cloudMs: '1.200,0 ms (Bão hòa)', roiMecMs: '208,2 ms', roiSaving: '87,9%', policy: 'ROI_SPLIT_5G_MEC' },
  { profile: 'Wi-Fi 6 Công trường', ul: '18,0 Mbps', rtt: '24 ms', edgeMs: '201,6 ms', cloudMs: '1.200,0 ms (Bão hòa)', roiMecMs: '82,5 ms', roiSaving: '87,9%', policy: 'ROI_SPLIT_5G_MEC' },
  { profile: 'VNPT 5G n78 Đường lên', ul: '28,0 Mbps', rtt: '16 ms', edgeMs: '197,4 ms', cloudMs: '1.200,0 ms (Bão hòa)', roiMecMs: '70,4 ms', roiSaving: '87,9%', policy: 'ROI_SPLIT_5G_MEC' },
  { profile: 'Viettel 5G n41 Đường lên', ul: '32,0 Mbps', rtt: '15 ms', edgeMs: '196,8 ms', cloudMs: '256,4 ms', roiMecMs: '68,5 ms', roiSaving: '87,9%', policy: 'ROI_SPLIT_5G_MEC' },
]

export const RBAC_ROLES = [
  { role: 'Quản trị viên cấp cao', code: 'super_admin', scope: 'Toàn hệ thống', summary: 'Quản lý cấu hình nền tảng, mọi tổ chức, vai trò, người dùng và nhật ký kiểm toán.' },
  { role: 'Quản trị viên tổ chức', code: 'org_admin', scope: 'Theo tổ chức', summary: 'Quản lý thành viên, dự án, báo cáo và nhật ký kiểm toán trong phạm vi tổ chức.' },
  { role: 'Quản lý dự án', code: 'project_manager', scope: 'Theo dự án', summary: 'Quản lý tài sản, tiến độ WBS, duyệt hoàn thành, duyệt sự cố, đo mạng và xuất báo cáo.' },
  { role: 'Kỹ sư hiện trường', code: 'site_engineer', scope: 'Theo dự án', summary: 'Cập nhật tiến độ thi công, tải ảnh đối chiếu trước - sau, báo sự cố và theo dõi thiết bị.' },
  { role: 'Cán bộ an toàn lao động', code: 'safety_officer', scope: 'Theo dự án', summary: 'Giám sát camera AI, duyệt xác nhận/đóng sự cố an toàn lao động và xử lý cảnh báo.' },
  { role: 'Kỹ sư Mô hình thông tin công trình (BIM)', code: 'bim_engineer', scope: 'Theo dự án', summary: 'Tải lên tệp IFC, trích xuất đối tượng BIM và quản lý ánh xạ đối tượng 3D.' },
  { role: 'Kỹ thuật viên Internet vạn vật (IoT)', code: 'iot_technician', scope: 'Theo dự án', summary: 'Đăng ký thiết bị cảm biến, nạp dữ liệu telemetry, cấu hình camera và kiểm tra mạng.' },
  { role: 'Nhà nghiên cứu Trí tuệ nhân tạo', code: 'ai_researcher', scope: 'Theo dự án', summary: 'Quản lý bộ dữ liệu, thẻ mô hình, cấu hình thí nghiệm và đánh giá mô hình mạng/AI.' },
  { role: 'Công nhân hiện trường', code: 'worker', scope: 'Hạn chế theo dự án', summary: 'Xem nhiệm vụ được giao, báo cáo hiện trạng tiến độ và ghi nhận sự cố an toàn.' },
  { role: 'Khách hàng / Quan sát viên', code: 'observer', scope: 'Chỉ đọc theo dự án', summary: 'Xem Bản sao số 3D, tiến độ, báo cáo và kết quả mạng; bị chặn mã 403 khi gọi thao tác ghi.' },
]

export const STRIDE_ROWS = [
  { category: 'Giả mạo danh tính (Spoofing)', threat: 'Thử mật khẩu vét cạn, giả mạo mã phiên JWT hoặc thiết bị IoT giả.', mitigation: 'Băm mật khẩu Argon2id, khóa tài khoản sau 5 lần sai trong 15 phút, xoay vòng mã làm mới JWT, xác thực hai lớp TOTP MFA, khóa băm thiết bị và chính sách MQTT ACL/TLS.' },
  { category: 'Can thiệp dữ liệu (Tampering)', threat: 'Tải lên tệp BIM độc hại, duyệt đường dẫn trái phép hoặc phát lại gói cảm biến cũ.', mitigation: 'Lọc tên tệp an toàn, giới hạn phần mở rộng (.ifc/.glb/.gltf/.geojson), giới hạn 25 MB, kiểm tra mã băm SHA-256, chống trùng lặp idempotency và từ chối gói cũ sai thứ tự.' },
  { category: 'Chối bỏ trách nhiệm (Repudiation)', threat: 'Tranh chấp ai đã duyệt sự cố an toàn hoặc điều chỉnh phần trăm tiến độ.', mitigation: 'Bảng audit_logs bất biến ghi đầy đủ mã người thực hiện, hành động, tài nguyên, địa chỉ mạng, kết quả và dấu thời gian.' },
  { category: 'Lộ lọt thông tin (Information Disclosure)', threat: 'Truy cập trái phép chéo tổ chức, rò rỉ tài liệu qua Trợ lý RAG hoặc vi phạm riêng tư sinh trắc học.', mitigation: 'Kiểm tra quyền dự án trước mọi truy vấn và trước khi tìm kiếm RAG; tắt mặc định nhận diện khuôn mặt người lao động.' },
  { category: 'Từ chối dịch vụ (Denial of Service)', threat: 'Gửi yêu cầu ồ ạt làm quá tải máy chủ API hoặc luồng tải tệp lớn.', mitigation: 'Bộ giới hạn tần suất truy cập theo cửa sổ trượt trên FastAPI, phân trang bắt buộc và cấu hình giới hạn tại Nginx.' },
  { category: 'Leo thang đặc quyền (Elevation of Privilege)', threat: 'Tiêm câu lệnh qua Trợ lý AI hoặc vượt qua giao diện ẩn nút để gọi API quản trị.', mitigation: 'Trợ lý RAG chỉ đọc với bộ lọc chặn 100% mẫu tiêm câu lệnh, không có công cụ chạy lệnh; 100% điểm cuối kiểm tra RBAC trên máy chủ.' },
]

export const REV_WIC_SCORING = [
  { criterion: 'Vấn đề thực tiễn và bối cảnh Việt Nam', pre: 15, semi: 10, final: 5 },
  { criterion: 'Nghiên cứu người dùng và bằng chứng nhu cầu', pre: 15, semi: 10, final: 5 },
  { criterion: 'Tác động xã hội, tính bao trùm và bền vững', pre: 15, semi: 10, final: 10 },
  { criterion: 'Mức độ phù hợp kỹ thuật và ứng dụng 5G', pre: 15, semi: 15, final: 10 },
  { criterion: 'Tính độc đáo và đổi mới sáng tạo', pre: 15, semi: 15, final: 15 },
  { criterion: 'Đạo đức, an toàn và Trí tuệ nhân tạo có trách nhiệm', pre: 10, semi: 5, final: 5 },
  { criterion: 'Lộ trình, trình bày và bảo vệ trước hội đồng', pre: 10, semi: 10, final: 15 },
  { criterion: 'Trình diễn trực tiếp hoặc nguyên mẫu hoạt động', pre: 5, semi: 25, final: 35 },
]

export const REV_WIC_TRACEABILITY: Array<{
  criterion: string
  feature: string
  evidence: string
  status: StatusKind
  note: string
}> = [
  {
    criterion: 'Bài toán thực tiễn tại Việt Nam',
    feature: 'Hợp nhất giám sát tiến độ, an toàn lao động, thiết bị và kết nối công trường qua 14 phân hệ.',
    evidence: 'apps/web/ và services/api/',
    status: 'implemented',
    note: 'Tập trung giải quyết phân mảnh dữ liệu và chậm trễ cảnh báo tại công trường cao tầng.',
  },
  {
    criterion: 'Người dùng mục tiêu rõ ràng',
    feature: 'Phân quyền 10 vai trò nghiệp vụ xây dựng có cách ly tổ chức.',
    evidence: 'services/api/app/core/rbac.py và tests/security/',
    status: 'tested',
    note: 'Kiểm thử tự động xác nhận từ chối mã 403 cho truy cập trái quyền và chéo tổ chức.',
  },
  {
    criterion: 'Bằng chứng nhu cầu người dùng',
    feature: 'Kế hoạch khảo sát kỹ sư và cán bộ an toàn thực địa; tuyệt đối không bịa đặt phiếu khảo sát.',
    evidence: 'research/',
    status: 'planned',
    note: 'Chưa ghi nhận phản hồi khảo sát thực địa trong kho mã nguồn hiện tại.',
  },
  {
    criterion: 'Đổi mới kỹ thuật 5G',
    feature: 'Thuật toán truyền dẫn ngữ nghĩa dựa trên Lý thuyết ổn định Lyapunov và bộ giải KKT (AI-M6).',
    evidence: 'services/api/app/services/network_optimizer.py',
    status: 'simulated',
    note: 'So sánh 6 chiến lược trên 20 hạt giống (p < 0,001) và kịch bản mất sóng OUTAGE_BLACKOUT.',
  },
  {
    criterion: 'Tích hợp 5G thực chất và phương án dự phòng',
    feature: 'Công cụ đo thực tế BROWSER_HTTP_V1 đối chiếu 5G / 4G LTE / Wi-Fi + lưu đệm ngoại tuyến.',
    evidence: 'docs/competition/HTTP_FIELD_TEST.vi.md',
    status: 'local',
    note: 'Đã kiểm chứng trên localhost (LOOPBACK); sẵn sàng đo thực địa khi đặt API lên máy chủ công khai.',
  },
  {
    criterion: 'Trí tuệ nhân tạo có trách nhiệm và An toàn',
    feature: 'Tắt nhận diện khuôn mặt mặc định, bắt buộc con người duyệt sự cố và cấm điều khiển tự động máy móc.',
    evidence: 'services/api/app/routers/operations.py và docs/security/',
    status: 'tested',
    note: 'Tách bạch nhãn MEASURED và SIMULATED; chặn 100% mẫu tiêm câu lệnh ở trợ lý RAG.',
  },
  {
    criterion: 'Nguyên mẫu trình diễn khả thi',
    feature: 'Bản sao số 3D PBR 31.728 tam giác, máy chủ FastAPI thật, kiểm thử Chrome thật 45/45 đạt.',
    evidence: 'tests/e2e/browser_audit.py và digital-twin/',
    status: 'tested',
    note: 'Chạy hoàn chỉnh trên máy tính cá nhân không cần card đồ họa rời hay dịch vụ trả phí.',
  },
]

export const LITERATURE_REFS = [
  {
    authors: 'Boje, C., Guerriero, A., Kubicki, S., & Rezgui, Y. (2020)',
    title: 'Towards a semantic Construction Digital Twin: Directions for future research',
    venue: 'Automation in Construction (Q1), 114, 103179',
    link: 'Định hướng đồ thị tài sản CT-*, nhật ký sự kiện bất biến và hợp nhất ngữ nghĩa AI-M7.',
  },
  {
    authors: 'Sacks, R., Brilakis, I., Pikas, E., Xie, H., & Girolami, M. (2020)',
    title: 'Construction with digital twin information systems',
    venue: 'Data-Centric Engineering, 1, e14',
    link: 'Khung vòng lặp đối chiếu thiết kế và thực tế cho tiến độ trọng số WBS (AI-M3) và duyệt an toàn.',
  },
  {
    authors: 'Kaul, S., Yates, R., & Gruteser, M. (2012)',
    title: 'Real-time status: How often should one update?',
    venue: 'IEEE INFOCOM 2012 (Hội nghị hạng A*)',
    link: 'Định nghĩa Tuổi thông tin (Age of Information — AoI) đưa trực tiếp vào hàng đợi ảo Q_aoi của AI-M6.',
  },
  {
    authors: 'Spiteri, K., Urgaonkar, R., & Sitaraman, R. K. (2016/2020)',
    title: 'BOLA: Near-Optimal Bitrate Adaptation for Online Videos',
    venue: 'IEEE INFOCOM 2016 (A*); IEEE/ACM Transactions on Networking 2020',
    link: 'Mở rộng tối ưu độ trôi và phạt Lyapunov sang bài toán đa hàng đợi độ trễ, tuổi thông tin và an toàn công trường.',
  },
  {
    authors: 'Zhang, Y., Sun, P., Jiang, Y., và cộng sự (2022)',
    title: 'ByteTrack: Multi-Object Tracking by Associating Every Detection Box',
    venue: 'ECCV 2022 (A*); arXiv:2110.06864',
    link: 'Hiện thực hóa trong ByteTrackLite giữ vết công nhân bị giàn giáo hoặc thiết bị che khuất tạm thời.',
  },
  {
    authors: 'Zhao, Y., Lv, W., Xu, S., và cộng sự (2024)',
    title: 'DETRs Beat YOLOs on Real-time Object Detection (RT-DETR)',
    venue: 'CVPR 2024 (A*); arXiv:2304.08069',
    link: 'Cơ sở định hướng bộ phát hiện không cần loại bỏ cực đại cục bộ cho bối cảnh công trường phức tạp.',
  },
  {
    authors: 'Ahmad, H. M., & Rahimi, A. (2024)',
    title: 'SH17: A Dataset for Human Safety and Personal Protective Equipment Detection',
    venue: 'arXiv:2407.04590',
    link: 'Tích hợp ánh xạ 17 lớp trang bị bảo hộ chuẩn công nghiệp vào đường ống phát hiện AI-M1.',
  },
  {
    authors: 'Liu, F. T., Ting, K. M., & Zhou, Z.-H. (2008)',
    title: 'Isolation Forest',
    venue: 'IEEE ICDM 2008 (A*); DOI:10.1109/ICDM.2008.17',
    link: 'Kết hợp cùng Robust MAD, Page-CUSUM và phổ NumPy rFFT trong phân hệ chẩn đoán thiết bị AI-M5.',
  },
]

export const DEMO_SCENARIOS = [
  {
    step: '01',
    title: 'Bản sao số 3D PBR tương tác',
    desc: 'Mở Trang chủ hoặc Bản sao số 3D, xoay quanh công trường, tách tầng L1–L6, kéo bóc tách tầng, bật vùng nguy hiểm, đo khoảng cách 3D và bấm Đồ thị Quan hệ Tài sản.',
  },
  {
    step: '02',
    title: 'Đồng bộ Internet vạn vật và Chẩn đoán thiết bị',
    desc: 'Gửi dữ liệu rung động tăng đột biến hoặc nhập tệp CSV cảm biến trong phân hệ Thiết bị IoT; quan sát điểm bất thường AI-M5 và cập nhật WebSocket trực tiếp lên máy xúc 3D.',
  },
  {
    step: '03',
    title: 'Kiểm chứng An toàn lao động AI (ONNX Runtime)',
    desc: 'Mở phân hệ Camera và WebRTC, chạy mẫu ảnh PPE thật hoặc webcam thật trên ONNX Runtime YOLOv8n, tạo sự cố và hoàn tất quy trình Cán bộ an toàn xác minh.',
  },
  {
    step: '04',
    title: 'Tiến độ thi công và Đối chiếu ảnh Trước - Sau',
    desc: 'Tải hai ảnh chụp công trường để OpenCV ORB-RANSAC tính bản đồ thay đổi, Kỹ sư hiện trường xác nhận hoàn thành hạng mục WBS và cập nhật trạng thái 3D.',
  },
  {
    step: '05',
    title: 'Đo kiểm đường truyền HTTP và Mô phỏng tối ưu 5G',
    desc: 'Chạy phép đo BROWSER_HTTP_V1, điều chỉnh tải số lượng camera, xuất JSON gốc; sau đó chuyển sang thẻ Mô phỏng 5G so sánh 6 chiến lược trên kịch bản OUTAGE_BLACKOUT.',
  },
  {
    step: '06',
    title: 'Khôi phục ngoại tuyến và Phòng kiểm chứng AI-M7',
    desc: 'Bật giả lập mất kết nối để đệm sự kiện cục bộ, kết nối lại để đẩy đồng bộ tự động và kiểm chứng khử trùng lặp khóa bất biến + từ chối gói cũ sai thứ tự.',
  },
  {
    step: '07',
    title: 'Kiểm soát truy cập 10 vai trò và Nhật ký kiểm toán',
    desc: 'Đăng nhập lần lượt Quản lý dự án, Cán bộ an toàn và Quan sát viên; chứng minh mọi thao tác trái quyền đều bị máy chủ FastAPI từ chối bằng mã lỗi 403.',
  },
]
