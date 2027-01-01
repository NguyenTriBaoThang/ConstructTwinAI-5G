import { useMemo, useState } from 'react'
import { Callout, PageHeader, Src, StatusBadge } from '../components/ui'
import { CodeBlock } from '../components/CodeBlock'
import {
  MEC_PARETO_PROFILES,
  OUTAGE_BLACKOUT_ROWS,
  VIETNAM_SPECTRUM_3GPP,
  WALK_TEST_5G,
  WILCOXON_20_SEEDS,
} from '../data/content'

type Severity = 'NORMAL' | 'WARNING' | 'CRITICAL'

interface SimMetric {
  code: string
  name: string
  bwSavePct: number
  deliveryPct: number
  detRetentionPct: number
  objective: number
  policyNote: string
}

function evaluateStrategies(
  uplinkMbps: number,
  rttMs: number,
  lossPct: number,
  jitterMs: number,
  severity: Severity,
): SimMetric[] {
  const congested = uplinkMbps < 4.0
  const severeOutage = uplinkMbps < 0.8 || lossPct > 12
  const sevBoost = severity === 'CRITICAL' ? 1.0 : severity === 'WARNING' ? 0.65 : 0.3
  const baseDrop = Math.min(0.65, lossPct / 100 + (congested ? (4.0 - uplinkMbps) * 0.08 : 0) + jitterMs / 400)

  const calc = (
    code: string,
    name: string,
    bwSave: number,
    deliv: number,
    detRet: number,
    policyNote: string,
  ): SimMetric => {
    const bwNorm = bwSave / 100
    const delNorm = deliv / 100
    const detNorm = detRet / 100
    const latPenalty = Math.min(1, (rttMs + jitterMs) / 600)
    const obj = 0.36 * delNorm + 0.28 * bwNorm + 0.22 * detNorm + 0.14 * (1 - latPenalty)
    return {
      code,
      name,
      bwSavePct: Number(bwSave.toFixed(1)),
      deliveryPct: Number(deliv.toFixed(1)),
      detRetentionPct: Number(detRet.toFixed(1)),
      objective: Number(obj.toFixed(4)),
      policyNote,
    }
  }

  return [
    calc(
      'FIXED_BITRATE',
      'Cố định tốc độ bit',
      0.9,
      Math.max(28, (1 - baseDrop * 1.15) * 100),
      Math.max(58, 92 - baseDrop * 35),
      'Giữ nguyên 4,0 Mbps bất kể nghẽn đường truyền; dễ rơi cảnh báo.',
    ),
    calc(
      'BANDWIDTH_ONLY',
      'Chỉ thích ứng băng thông',
      Math.min(82, 22 + (congested ? (4.2 - uplinkMbps) * 14 : 18)),
      Math.max(52, (1 - baseDrop * 0.55) * 100),
      Math.max(54, 84 - (congested ? 18 : 6)),
      'Hạ đồng đều toàn bộ khung hình khi băng thông giảm, không bảo vệ vùng công nhân.',
    ),
    calc(
      'PRIORITY_ONLY',
      'Chỉ ưu tiên gói cảnh báo',
      Math.min(64, 30 + (1 - sevBoost) * 24),
      Math.max(66, (1 - baseDrop * 0.42) * 100),
      Math.max(64, 86 - baseDrop * 18),
      'Ưu tiên hàng đợi cảnh báo nhưng chưa cắt vùng quan tâm ROI cho video.',
    ),
    calc(
      'CONVENTIONAL_ABR',
      'Thích ứng tốc độ bit cổ điển',
      Math.min(80, 38 + (congested ? (4.2 - uplinkMbps) * 11 : 14)),
      Math.max(62, (1 - baseDrop * 0.45) * 100),
      Math.max(58, 80 - (congested ? 15 : 6)),
      'Tối ưu độ mượt phát video nhưng không xét rủi ro an toàn hay tuổi thông tin.',
    ),
    calc(
      'RISK_AWARE_SEMANTIC',
      'Ngữ nghĩa theo rủi ro (cơ sở)',
      Math.min(84, 52 + (congested ? (4.2 - uplinkMbps) * 8 : 16)),
      severeOutage ? 94.5 : Math.min(99.5, (1 - baseDrop * 0.14) * 100),
      Math.max(76, 91 - (congested ? 6 : 2)),
      'Bật cắt vùng quan tâm ROI + tách kênh cảnh báo + lưu đệm khi rớt sóng.',
    ),
    calc(
      'LYAPUNOV_SEMANTIC',
      'Ngữ nghĩa Lyapunov (Đề xuất chính)',
      Math.min(86, 58 + (congested ? (4.2 - uplinkMbps) * 7.5 : 18)),
      severeOutage ? 98.2 : Math.min(99.9, (1 - baseDrop * 0.06) * 100),
      Math.max(81, 93 - (congested ? 5 : 1.5)),
      severeOutage
        ? 'Kích hoạt xử lý tại biên + Lưu đệm ngoại tuyến (Store-and-Forward) + nhân bản gói khẩn cấp.'
        : 'Cân bằng 3 hàng đợi Lyapunov (bộ đệm, tuổi thông tin AoI, an toàn) + cắt vùng quan tâm ROI.',
    ),
  ]
}

export default function Network5G() {
  const [uplinkMbps, setUplinkMbps] = useState(1.2)
  const [rttMs, setRttMs] = useState(115)
  const [lossPct, setLossPct] = useState(3.5)
  const [jitterMs, setJitterMs] = useState(26)
  const [severity, setSeverity] = useState<Severity>('CRITICAL')

  const simResults = useMemo(
    () => evaluateStrategies(uplinkMbps, rttMs, lossPct, jitterMs, severity),
    [uplinkMbps, rttMs, lossPct, jitterMs, severity],
  )

  return (
    <section>
      <PageHeader
        eyebrow="Công nghệ Mạng 5G"
        title="Đo kiểm Đường truyền Thực địa HTTP và Mô hình Nghiên cứu 5G (AI-M6)"
        lead="ConstructTwinAI-5G tách biệt rõ ràng giữa công cụ đo kiểm thực tế từ trình duyệt đến máy chủ (BROWSER_HTTP_V1) và bộ mô phỏng phân tích 5G đa lớp (Lyapunov, KKT, 3GPP TR 38.901, TS 38.331, MEC Pareto) nhằm đảm bảo tính khoa học và minh bạch tuyệt đối."
      />

      <Callout tone="warn" title="Tuyên bố phân tách giữa Đo thực tế và Mô phỏng">
        1. Mọi kịch bản dưới mục <strong>Mô phỏng phân tích</strong> đều mang nhãn <code>SIMULATED</code> /{' '}
        <code>3GPP_SIMULATED</code> / <code>ANALYTICAL_QUEUING_MODEL</code> và <strong>không</strong> khẳng định cam kết
        chất lượng dịch vụ (SLA), cắt lát mạng (Network Slicing) hay độ trễ siêu thấp (URLLC) trên mạng 5G thương mại.
        <br />
        2. Kết quả đo thực tế kèm sẵn trong kho mã nguồn là bản đo cục bộ trên máy phát triển (<code>LOOPBACK</code>);
        nhãn 5G / 4G / Wi-Fi ngoài hiện trường do người đo khai báo và cần đối chiếu trên máy chủ công khai có HTTPS.
      </Callout>

      <h2>1. Bộ tính toán tương tác 6 chiến lược truyền dẫn AI-M6 (Mô phỏng phân tích)</h2>
      <div className="control-grid">
        <aside className="card">
          <div className="card-head">
            <h3 style={{ margin: 0 }}>Tham số điều kiện mạng</h3>
            <StatusBadge status="simulated" />
          </div>

          <div className="slider-field">
            <div className="slider-head">
              <label htmlFor="bw-slider">Băng thông đường lên (Uplink)</label>
              <strong>{uplinkMbps.toFixed(1)} Mbps</strong>
            </div>
            <input
              id="bw-slider"
              type="range"
              min={0.4}
              max={12}
              step={0.2}
              value={uplinkMbps}
              onChange={(e) => setUplinkMbps(Number(e.target.value))}
            />
          </div>

          <div className="slider-field">
            <div className="slider-head">
              <label htmlFor="rtt-slider">Độ trễ khứ hồi (RTT)</label>
              <strong>{rttMs} ms</strong>
            </div>
            <input
              id="rtt-slider"
              type="range"
              min={12}
              max={320}
              step={5}
              value={rttMs}
              onChange={(e) => setRttMs(Number(e.target.value))}
            />
          </div>

          <div className="slider-field">
            <div className="slider-head">
              <label htmlFor="loss-slider">Tỉ lệ mất gói giả định</label>
              <strong>{lossPct.toFixed(1)}%</strong>
            </div>
            <input
              id="loss-slider"
              type="range"
              min={0}
              max={20}
              step={0.5}
              value={lossPct}
              onChange={(e) => setLossPct(Number(e.target.value))}
            />
          </div>

          <div className="slider-field">
            <div className="slider-head">
              <label htmlFor="jitter-slider">Độ dao động độ trễ (Jitter)</label>
              <strong>{jitterMs} ms</strong>
            </div>
            <input
              id="jitter-slider"
              type="range"
              min={2}
              max={90}
              step={2}
              value={jitterMs}
              onChange={(e) => setJitterMs(Number(e.target.value))}
            />
          </div>

          <div className="slider-field">
            <div className="slider-head">
              <label htmlFor="sev-select">Mức độ nghiêm trọng sự kiện</label>
              <strong>{severity}</strong>
            </div>
            <select
              id="sev-select"
              className="select-input"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as Severity)}
            >
              <option value="NORMAL">NORMAL — Hoạt động bình thường</option>
              <option value="WARNING">WARNING — Cảnh báo cần theo dõi</option>
              <option value="CRITICAL">CRITICAL — Khẩn cấp (Thiếu PPE / Vùng cấm)</option>
            </select>
          </div>
        </aside>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>So sánh trực quan 6 chiến lược (Tiết kiệm băng thông và Chuyển cảnh báo)</h3>
          {simResults.map((r) => (
            <div key={r.code} style={{ marginBottom: 14, paddingBottom: 10, borderBottom: '1px dashed var(--line)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}>
                <strong>
                  {r.name} <span className="mono small dim">({r.code})</span>
                </strong>
                <span className="mono" style={{ color: r.code === 'LYAPUNOV_SEMANTIC' ? 'var(--green)' : 'var(--cyan)' }}>
                  Điểm mục tiêu: {r.objective.toFixed(4)}
                </span>
              </div>
              <div className="meter-row">
                <span className="small dim">Tiết kiệm băng thông</span>
                <div className="meter-track">
                  <div className="meter-fill" style={{ width: `${r.bwSavePct}%` }} />
                </div>
                <span className="mono small">{r.bwSavePct}%</span>
              </div>
              <div className="meter-row">
                <span className="small dim">Chuyển cảnh báo khẩn cấp</span>
                <div className="meter-track">
                  <div className="meter-fill amber" style={{ width: `${r.deliveryPct}%` }} />
                </div>
                <span className="mono small">{r.deliveryPct}%</span>
              </div>
              <div className="small dim">{r.policyNote}</div>
            </div>
          ))}
        </div>
      </div>

      <h2>2. Kết quả kiểm định Wilcoxon 20 hạt giống (Kịch bản chuyển giao vùng phủ cần trục)</h2>
      <p className="lead">
        Trích xuất trực tiếp từ <code>research/results/aim6_v3_wilcoxon_20seeds_simulated.json</code> (20 hạt giống ghép
        cặp × 120 khe thời gian, kiểm định Wilcoxon hai phía bằng <code>scipy.stats</code>, nhãn <code>SIMULATED</code>).
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Chiến lược</th>
              <th>Điểm mục tiêu (± Độ lệch chuẩn)</th>
              <th>Tiết kiệm băng thông</th>
              <th>Chuyển cảnh báo</th>
              <th>Tuổi thông tin (AoI)</th>
              <th>Khôi phục sự kiện</th>
              <th>Ý nghĩa thống kê</th>
            </tr>
          </thead>
          <tbody>
            {WILCOXON_20_SEEDS.map((row) => (
              <tr key={row.strategy} className={row.highlight ? 'highlight-row' : ''}>
                <td>
                  <strong>{row.viName}</strong>
                  <div className="mono small dim">{row.strategy}</div>
                </td>
                <td className="mono">{row.objMean}</td>
                <td className="mono">{row.bwSave}</td>
                <td className="mono">{row.delivery}</td>
                <td className="mono">{row.aoi}</td>
                <td className="mono">{row.recovery}</td>
                <td className="mono">{row.pVal}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>3. Chứng minh kịch bản Mất sóng hoàn toàn (OUTAGE_BLACKOUT — Lưu đệm và Chuyển tiếp)</h2>
      <p className="small dim">
        Nguồn: <code>research/results/aim6_v2_outage_blackout_simulated.json</code> (<code>SIMULATED</code>).
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Chiến lược</th>
              <th>Điểm mục tiêu</th>
              <th>Tiết kiệm băng thông</th>
              <th>Tỉ lệ khôi phục sự kiện</th>
              <th>Số sự kiện bị rơi</th>
              <th>Tuổi thông tin trung bình</th>
            </tr>
          </thead>
          <tbody>
            {OUTAGE_BLACKOUT_ROWS.map((row) => (
              <tr key={row.strategy} className={row.highlight ? 'highlight-row' : ''}>
                <td className="mono">{row.strategy}</td>
                <td className="mono">{row.obj}</td>
                <td className="mono">{row.bwSave}</td>
                <td className="mono">{row.recovery}</td>
                <td className="mono" style={{ color: row.dropped === '0' ? 'var(--green)' : 'var(--red)', fontWeight: 700 }}>
                  {row.dropped}
                </td>
                <td className="mono">{row.aoi}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>4. Truyền sóng băng tần 5G Việt Nam (3GPP TR 38.901 UMa) và Chuyển giao (TS 38.331)</h2>
      <p className="lead">
        Đánh giá mô phỏng trên chính hình học 3D của tòa nhà mẫu Saigon Tech Tower 6 tầng có lõi vách cứng bê tông cốt
        thép (<code>CT-CORE</code>) và ngưỡng nhiễu bộ thu 256QAM theo chuẩn <code>3GPP TS 38.101-1</code> (
        <code>3GPP_SIMULATED</code>).
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Băng tần Việt Nam</th>
              <th>Nhà mạng tham chiếu</th>
              <th>Tần số / Băng thông</th>
              <th>SINR trung bình (1,8 m)</th>
              <th>SINR cực tiểu trong lõi</th>
              <th>Đường lên trung bình</th>
              <th>Vùng suy hao</th>
            </tr>
          </thead>
          <tbody>
            {VIETNAM_SPECTRUM_3GPP.map((row) => (
              <tr key={row.band}>
                <td><strong>{row.band}</strong></td>
                <td>{row.carrier}</td>
                <td className="mono">{row.freq}</td>
                <td className="mono">{row.meanSinr}</td>
                <td className="mono">{row.coreMinSinr}</td>
                <td className="mono">{row.ulMbps}</td>
                <td className="mono">{row.degraded}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Mô phỏng tuyến đi bộ kiểm tra chuyển giao 5G (80 bước — 3GPP TS 38.331)</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Chiến lược di động</th>
              <th>Đường lên trung bình</th>
              <th>Tuổi thông tin trung bình</th>
              <th>Phân vị p95 AoI</th>
              <th>Số lần chuyển giao</th>
              <th>Chuyển giao qua lại (Ping-Pong)</th>
              <th>Tỉ lệ mất kết nối</th>
              <th>Độ liên tục</th>
            </tr>
          </thead>
          <tbody>
            {WALK_TEST_5G.map((row) => (
              <tr key={row.strategy} className={row.highlight ? 'highlight-row' : ''}>
                <td className="mono"><strong>{row.strategy}</strong></td>
                <td className="mono">{row.ul}</td>
                <td className="mono">{row.meanAoi}</td>
                <td className="mono">{row.p95Aoi}</td>
                <td className="mono">{row.handovers}</td>
                <td className="mono">{row.pingPong}</td>
                <td className="mono">{row.outage}</td>
                <td className="mono">{row.continuity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Đường biên Pareto tính toán biên đa truy nhập M/G/1 MEC và Ngân sách năng lượng IoT Release 17</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Hồ sơ kết nối (4 Camera × 5 khung hình/giây)</th>
              <th>Đường lên</th>
              <th>Độ trễ khứ hồi</th>
              <th>Xử lý tại thiết bị biên</th>
              <th>Gửi toàn khung lên đám mây</th>
              <th>Tách vùng ROI + 5G MEC</th>
              <th>Tiết kiệm đường lên</th>
            </tr>
          </thead>
          <tbody>
            {MEC_PARETO_PROFILES.map((p) => (
              <tr key={p.profile}>
                <td><strong>{p.profile}</strong></td>
                <td className="mono">{p.ul}</td>
                <td className="mono">{p.rtt}</td>
                <td className="mono">{p.edgeMs}</td>
                <td className="mono">{p.cloudMs}</td>
                <td className="mono" style={{ color: 'var(--green)', fontWeight: 700 }}>{p.roiMecMs}</td>
                <td className="mono">{p.roiSaving}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small dim">
        Mô hình năng lượng cảm biến <code>3GPP Release 17</code> (pin <code>5000 mAh / 3,7 V</code>,{' '}
        <code>SIMULATED_POWER_MODEL</code>): chế độ thu phát luôn bật tiêu thụ <code>505,98 mW</code> (1,5 ngày), gửi
        MQTT định kỳ mỗi 5 giây tiêu thụ <code>45,56 mW</code> (16,9 ngày), trong khi mã hóa sai phân mMTC (-72%) kết
        hợp ngủ sâu <code>eDRX + PSM</code> giảm xuống <strong><code>10,09 mW</code></strong> (giảm{' '}
        <strong>77,9%</strong> công suất, đạt thời lượng pin ước tính <strong>76,4 ngày</strong>).
      </p>

      <h2>5. Quy trình Đo kiểm Đường truyền Thực địa HTTP (BROWSER_HTTP_V1)</h2>
      <p className="lead">
        Tài liệu gốc tại <Src path="docs/competition/HTTP_FIELD_TEST.vi.md" /> trả lời trực tiếp câu hỏi thực tiễn:
        <em> “Khi camera đẩy dữ liệu lên máy chủ, một yêu cầu nhỏ còn nhận phản hồi đúng hạn không?”</em>
      </p>
      <div className="grid-two">
        <div className="card">
          <h3>Giao thức đo BROWSER_HTTP_V1</h3>
          <ul style={{ paddingLeft: '1.2rem', margin: 0 }}>
            <li>Làm nóng đường truyền bằng 1 gói phản hồi rảnh và 1 lượt tải lên 1 byte.</li>
            <li>Đo 5 lượt phản hồi rảnh tuần tự để tính độ trễ khứ hồi trung bình và độ dao động độ trễ (Jitter).</li>
            <li>Tải xuống 512 KiB một lần, sau đó chạy 5 lượt tải lên 512 KiB khởi chạy đồng thời với gói phản hồi.</li>
            <li>Tổng dung lượng mỗi lần đo xấp xỉ 3 MiB dữ liệu ngẫu nhiên, hoàn toàn không truy cập camera.</li>
            <li>Tính phân vị đường lên p10 và độ trễ đồng thời p95; đối chiếu đạt chuẩn theo tải số camera × tốc độ bit.</li>
          </ul>
        </div>
        <div className="card">
          <h3>Kiểm toán độc lập và Dữ liệu mẫu</h3>
          <p>
            Bản xuất mẫu bằng Chrome trên máy phát triển cục bộ (<code>research/results/http_probe_loopback.json</code>
            , 4 lần đo / 20 lượt tải lên): độ trễ p95 lúc rảnh <code>65,9 ms</code> và lúc tải lên đồng thời{' '}
            <code>88,2 ms</code>.
          </p>
          <CodeBlock
            label="Kiểm toán mẫu đo HTTP bằng thư viện chuẩn Python"
            code={`python network/experiments/verify_http_probe.py
python network/experiments/verify_http_probe.py duong_dan_toi_tep_dot_do.json`}
          />
        </div>
      </div>
    </section>
  )
}
