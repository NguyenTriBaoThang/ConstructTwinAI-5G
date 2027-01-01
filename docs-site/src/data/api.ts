import rawOperations from 'virtual:operations'

export interface ApiEndpoint {
  method: string
  path: string
  summary: string
  tag: string
  signature: string[]
  access?: string
  request?: string
  response?: string
}

export interface ApiGroup {
  id: string
  title: string
  endpoints: ApiEndpoint[]
}

const CURATED: Record<string, { access?: string; summaryVi?: string; request?: string; response?: string }> = {
  'POST /api/v1/auth/login': {
    access: 'Công khai',
    summaryVi: 'Đăng nhập bằng địa chỉ thư điện tử, mật khẩu Argon2id và mã TOTP (nếu bật).',
    request: `{
  "email": "pm@constructtwin.local",
  "password": "Manager@2026!"
}`,
    response: `{
  "access_token": "<jwt-ngan-han>",
  "refresh_token": "<ma-lam-moi-xoay-vong>",
  "token_type": "bearer",
  "user": {
    "email": "pm@constructtwin.local",
    "role": "project_manager"
  }
}`,
  },
  'GET /api/v1/projects/{project_id}/digital-twin': {
    access: 'Quyền digital_twin:read',
    summaryVi: 'Trả về toàn bộ trạng thái tài sản 3D CT-*, độ tươi mới, quan hệ tài sản và thống kê đồng bộ.',
    response: `{
  "project_id": "saigon-tech-tower-a",
  "stale_threshold_seconds": 120,
  "assets": [
    {
      "asset_code": "CT-CRANE-01",
      "state": "NORMAL",
      "source": "IOT_SIMULATED",
      "freshness_seconds": 4.2,
      "is_stale": false
    }
  ]
}`,
  },
  'POST /api/v1/projects/{project_id}/telemetry/ingest': {
    access: 'Quyền telemetry:ingest',
    summaryVi: 'Tiếp nhận gói cảm biến IoT qua bộ hợp nhất trạng thái AI-M7 (chống trùng lặp khóa bất biến và kiểm tra thứ tự).',
    request: `{
  "device_code": "DEV-EXC-01",
  "sequence": 45552,
  "idempotency_key": "exc-01-seq-45552",
  "temperature_c": 68.4,
  "vibration_mm_s": 8.9,
  "current_a": 31.2,
  "data_source": "SIMULATED"
}`,
    response: `{
  "accepted": true,
  "deduplicated": false,
  "anomaly_score": 0.84,
  "asset_state": "WARNING"
}`,
  },
  'POST /api/v1/projects/{project_id}/network/probe-runs': {
    access: 'Quyền network:write',
    summaryVi: 'Lưu bản ghi đo đường truyền thực tế BROWSER_HTTP_V1 kèm toàn bộ mảng thời gian rảnh và tải đồng thời.',
    request: `{
  "campaign_code": "CONG-A-SANG-01",
  "access_label": "5G",
  "idle_echo_ms": [28.4, 26.1, 29.0, 27.2, 26.8],
  "concurrent_echo_ms": [44.2, 48.5, 43.1, 51.0, 46.9],
  "upload_512kib_ms": [210.4, 198.2, 224.0, 215.1, 204.8],
  "download_512kib_ms": 112.5
}`,
    response: `{
  "id": "uuid-ban-ghi",
  "data_source": "CLIENT_SUMMARY",
  "rtt_idle_avg_ms": 27.5,
  "rtt_p95_concurrent_ms": 51.0,
  "uplink_mbps": 19.95
}`,
  },
  'POST /api/v1/projects/{project_id}/network/optimize': {
    access: 'Quyền network:read',
    summaryVi: 'So sánh 6 chiến lược truyền dẫn AI-M6 (từ cố định băng thông đến tối ưu ngữ nghĩa Lyapunov).',
    request: `{
  "uplink_mbps": 1.2,
  "rtt_ms": 115,
  "packet_loss_pct": 3.5,
  "jitter_ms": 26,
  "event_severity": "CRITICAL"
}`,
  },
  'POST /api/v1/assistant/query': {
    access: 'Quyền assistant:query',
    summaryVi: 'Truy vấn Trợ lý kỹ thuật RAG lai BM25 + Char-NGram RRF có lọc quyền theo dự án và trích dẫn nguồn.',
    request: `{
  "project_id": "saigon-tech-tower-a",
  "question": "Quy trình xử lý khi phát hiện công nhân thiếu mũ bảo hộ là gì?"
}`,
    response: `{
  "answer": "Cán bộ an toàn lao động kiểm tra ảnh bằng chứng, xác nhận sự cố và giao hành động khắc phục...",
  "citations": [
    { "document": "SOP-ATLD-01.md", "score": 0.94 }
  ],
  "blocked_prompt_injection": false
}`,
  },
}

const GROUP_RULES: Array<{ id: string; title: string; match: (path: string) => boolean }> = [
  { id: 'auth', title: 'Xác thực, Phiên làm việc và Người dùng', match: (p) => p.includes('/auth') || p.includes('/users') },
  { id: 'org-project', title: 'Tổ chức, Dự án và Thành viên', match: (p) => p.includes('/organizations') || p === '/api/v1/projects' || p.endsWith('/projects/{project_id}') || p.includes('/members') || p.includes('/zones') },
  { id: 'twin-bim', title: 'Bản sao số 3D, BIM IFC và Bản đồ GIS', match: (p) => p.includes('/digital-twin') || p.includes('/bim') || p.includes('/assets') || p.includes('/gis') },
  { id: 'safety-progress', title: 'An toàn Lao động, Camera AI và Tiến độ WBS', match: (p) => p.includes('/safety') || p.includes('/cameras') || p.includes('/streams') || p.includes('/progress') },
  { id: 'iot-equipment', title: 'Internet vạn vật, Telemetry và Thiết bị', match: (p) => p.includes('/devices') || p.includes('/telemetry') || p.includes('/equipment') },
  { id: 'network-5g', title: 'Mạng 5G, Đo thực địa HTTP và Mô phỏng 3GPP', match: (p) => p.includes('/network') },
  { id: 'alerts-reports', title: 'Cảnh báo, Báo cáo PDF/CSV và Trợ lý RAG', match: (p) => p.includes('/alerts') || p.includes('/reports') || p.includes('/assistant') || p.includes('/documents') },
  { id: 'ai-admin', title: 'Nghiên cứu AI, Quản trị và Sức khỏe hệ thống', match: () => true },
]

export function getApiGroups(): ApiGroup[] {
  const buckets = new Map<string, ApiGroup>(
    GROUP_RULES.map((rule) => [rule.id, { id: rule.id, title: rule.title, endpoints: [] }]),
  )

  for (const [method, path, summary, tag, signature] of rawOperations) {
    const key = `${method} ${path}`
    const extra = CURATED[key]
    const endpoint: ApiEndpoint = {
      method,
      path,
      summary: extra?.summaryVi ?? summary,
      tag,
      signature,
      access: extra?.access,
      request: extra?.request,
      response: extra?.response,
    }
    const groupRule = GROUP_RULES.find((r) => r.match(path)) ?? GROUP_RULES[GROUP_RULES.length - 1]
    buckets.get(groupRule.id)!.endpoints.push(endpoint)
  }

  return Array.from(buckets.values()).filter((g) => g.endpoints.length > 0)
}
