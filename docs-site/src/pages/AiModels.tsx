import { Callout, PageHeader, Src, StatusBadge } from '../components/ui'
import { AI_MODULES, CV_BENCHMARK_REAL } from '../data/content'

export default function AiModels() {
  return (
    <section>
      <PageHeader
        eyebrow="Trí tuệ nhân tạo và RAG"
        title="Kiến trúc 8 mô-đun Trí tuệ nhân tạo và Quản trị Mô hình trung thực"
        lead="Mỗi bài toán thị giác máy tính, chuỗi thời gian, tối ưu mạng và truy xuất tài liệu được tách thành mô-đun độc lập, có giấy phép rõ ràng, chạy được hoàn toàn trên CPU và tôn trọng nguyên tắc con người trong vòng lặp."
      />

      <Callout title="Nguyên tắc Trí tuệ nhân tạo có trách nhiệm (Responsible AI)">
        1. <strong>Không nhận diện khuôn mặt mặc định</strong> (<code>AI_ENABLE_FACE_RECOGNITION=false</code>) và
        không dùng kết quả AI làm căn cứ xử lý kỷ luật tự động đối với công nhân.
        <br />
        2. <strong>Bắt buộc xác minh bởi con người:</strong> Mọi cảnh báo thiếu mũ bảo hộ, thiếu áo phản quang hoặc xâm
        nhập vùng cấm đều ở trạng thái chờ Cán bộ an toàn lao động kiểm tra bằng chứng và duyệt.
        <br />
        3. <strong>Không bịa đặt chỉ số mAP hay tuổi thọ còn lại (RUL):</strong> Hệ thống chỉ công bố thời gian suy
        luận đo thực trên CPU và chỉ số đánh giá truy xuất tái lập trong kho mã nguồn.
      </Callout>

      <h2>Đặc tả đầy đủ 8 mô-đun Trí tuệ nhân tạo (AI-M1 đến AI-M8)</h2>
      <div className="grid-cards">
        {AI_MODULES.map((mod) => (
          <div className="card" key={mod.code}>
            <div className="card-head">
              <div>
                <span className="mono small" style={{ color: 'var(--cyan)', fontWeight: 700 }}>
                  {mod.code}
                </span>
                <h3 style={{ margin: '2px 0 0' }}>{mod.name}</h3>
              </div>
              <StatusBadge status={mod.status} />
            </div>
            <p>
              <strong>Phương pháp:</strong> {mod.method}
            </p>
            <p>
              <strong>Đầu vào:</strong> {mod.inputs}
            </p>
            <p>
              <strong>Đầu ra:</strong> {mod.outputs}
            </p>
            <p style={{ color: 'var(--amber-soft)', fontSize: '0.86rem' }}>
              <strong>Giới hạn minh bạch:</strong> {mod.honesty}
            </p>
            <Src path={mod.source} />
          </div>
        ))}
      </div>

      <h2>Kết quả đo tốc độ thực tế 3 bộ máy Thị giác máy tính trên CPU</h2>
      <p className="lead">
        Nguồn dữ liệu đo đồng hồ thực trên cùng khung hình kiểm thử không sử dụng card đồ họa rời tại{' '}
        <code>research/results/mec_pareto_and_cv_bench.json</code> (nhãn <code>REAL_CV_BENCHMARK</code>).
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Bộ máy suy luận</th>
              <th>Môi trường thực thi</th>
              <th>Khả năng phát hiện PPE</th>
              <th>Độ trễ đo thực</th>
              <th>Tốc độ khung hình</th>
              <th>Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            {CV_BENCHMARK_REAL.map((row) => (
              <tr key={row.label} className={row.ppeCapable.startsWith('Có') ? 'highlight-row' : ''}>
                <td>
                  <strong>{row.label}</strong>
                </td>
                <td>{row.backend}</td>
                <td>{row.ppeCapable}</td>
                <td className="mono">{row.latencyMs}</td>
                <td className="mono">{row.fps}</td>
                <td>{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Đánh giá Trợ lý Kỹ thuật Song ngữ AI-M8 (Hybrid BM25 + Char-NGram RRF)</h2>
      <p className="lead">
        Trích xuất trực tiếp từ bộ kiểm chuẩn có kiểm soát tại <code>research/results/rag_hybrid_eval.json</code> bao
        gồm truy vấn Tiếng Việt có dấu, Tiếng Việt không dấu và Tiếng Anh, đồng thời gắn trạng thái trực tiếp từ cơ sở
        dữ liệu dự án.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Phương pháp truy xuất</th>
              <th>Recall@1</th>
              <th>Recall@3</th>
              <th>MRR (Thứ hạng đối nghịch trung bình)</th>
              <th>Tỉ lệ chặn tiêm câu lệnh</th>
              <th>Rò rỉ chéo tổ chức</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Cơ sở TF-IDF thuần (Baseline)</td>
              <td className="mono">0,7500</td>
              <td className="mono">0,7500</td>
              <td className="mono">0,7500</td>
              <td className="mono">100,0%</td>
              <td className="mono">0,0%</td>
            </tr>
            <tr className="highlight-row">
              <td>
                <strong>Đề xuất: Tìm kiếm lai BM25Okapi + Char-NGram RRF (bỏ dấu Tiếng Việt)</strong>
              </td>
              <td className="mono">
                <strong>0,8750</strong>
              </td>
              <td className="mono">
                <strong>1,0000</strong>
              </td>
              <td className="mono">
                <strong>0,9375</strong>
              </td>
              <td className="mono">
                <strong>100,0%</strong>
              </td>
              <td className="mono">
                <strong>0,0%</strong>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}
