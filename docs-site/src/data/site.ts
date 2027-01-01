export const REPO_URL = 'https://github.com/NguyenTriBaoThang/ConstructTwinAI-5G'
export const PAGES_URL = 'https://nguyentribaothang.github.io/ConstructTwinAI-5G/'

export type StatusKind = 'tested' | 'implemented' | 'simulated' | 'local' | 'experimental' | 'planned'

export const STATUS_LABELS: Record<StatusKind, string> = {
  tested: 'Đã kiểm thử',
  implemented: 'Đã triển khai',
  simulated: 'Mô phỏng tái lập',
  local: 'Đo cục bộ',
  experimental: 'Thử nghiệm',
  planned: 'Kế hoạch',
}

export interface NavItem {
  id: string
  path: string
  label: string
  group: 'Nền tảng' | 'Công nghệ cốt lõi' | 'Nghiên cứu và Tham khảo'
  blurb: string
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'home',
    path: '/',
    label: 'Trang chủ',
    group: 'Nền tảng',
    blurb: 'Cổng Tài liệu Kỹ thuật ConstructTwinAI-5G với mô hình công trường 3D tương tác',
  },
  {
    id: 'overview',
    path: '/tong-quan',
    label: 'Tổng quan hệ thống',
    group: 'Nền tảng',
    blurb: 'Bài toán công trường Việt Nam, giải pháp 4 tầng, 14 phân hệ và giao diện thực tế',
  },
  {
    id: 'architecture',
    path: '/kien-truc',
    label: 'Kiến trúc và Dữ liệu',
    group: 'Nền tảng',
    blurb: 'Sơ đồ kiến trúc tương tác, ranh giới an toàn, 38+ thực thể cơ sở dữ liệu và cây mã nguồn',
  },
  {
    id: 'digital-twin',
    path: '/ban-sao-so-3d',
    label: 'Bản sao số 3D và GIS',
    group: 'Công nghệ cốt lõi',
    blurb: 'Mô hình 3D PBR tương tác, tách tầng L1–L6, phân tích tệp BIM IFC và bản đồ GIS 3D',
  },
  {
    id: 'ai-models',
    path: '/tri-tue-nhan-tao',
    label: 'Trí tuệ nhân tạo và RAG',
    group: 'Công nghệ cốt lõi',
    blurb: '8 mô-đun AI-M1 đến AI-M8, ONNX Runtime PPE, ByteTrackLite, ORB-RANSAC, rFFT và RAG lai',
  },
  {
    id: 'network-5g',
    path: '/mang-5g',
    label: 'Công nghệ Mạng 5G',
    group: 'Công nghệ cốt lõi',
    blurb: 'Bộ mô phỏng 6 chiến lược Lyapunov, 3GPP TR 38.901, TS 38.331, MEC Pareto và đo thực địa HTTP',
  },
  {
    id: 'iot-security',
    path: '/iot-va-bao-mat',
    label: 'Internet vạn vật và Bảo mật',
    group: 'Công nghệ cốt lõi',
    blurb: 'MQTT, ESP32, lưu đệm ngoại tuyến, hợp nhất trạng thái AI-M7, RBAC 10 vai trò và STRIDE',
  },
  {
    id: 'rev-wic',
    path: '/rev-wic-2026',
    label: 'Đối chiếu REV WIC 2026',
    group: 'Nghiên cứu và Tham khảo',
    blurb: 'Khung chấm điểm, 3 trụ cột IMT-2020, ma trận truy vết và 8 bài báo Q1/Q2/A* đã kiểm chứng',
  },
  {
    id: 'api',
    path: '/api',
    label: 'Tra cứu 88 Điểm cuối API',
    group: 'Nghiên cứu và Tham khảo',
    blurb: 'Tự động trích xuất từ đặc tả OpenAPI của máy chủ FastAPI kèm ví dụ yêu cầu và phản hồi',
  },
  {
    id: 'deployment',
    path: '/trien-khai',
    label: 'Cài đặt, Kiểm thử và Trình diễn',
    group: 'Nghiên cứu và Tham khảo',
    blurb: 'Hướng dẫn chạy cục bộ không cần card đồ họa rời, Docker Compose, kiểm thử và kịch bản 5 phút',
  },
]
