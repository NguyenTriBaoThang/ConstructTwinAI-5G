import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Callout, PageHeader, Src } from '../components/ui'
import { ARCH_EDGES, ARCH_NODES, CORE_ENTITIES, REPO_TREE, TECH_DECISIONS, type TreeNode } from '../data/content'

function connectorPath(sourceId: string, targetId: string): string {
  const a = ARCH_NODES.find((n) => n.id === sourceId)!
  const b = ARCH_NODES.find((n) => n.id === targetId)!
  const sameRow = Math.abs(a.y - b.y) < 10
  if (sameRow) {
    const x1 = a.x + a.w
    const y1 = a.y + a.h / 2
    const x2 = b.x
    const y2 = b.y + b.h / 2
    return `M${x1} ${y1} L${x2} ${y2}`
  }
  const x1 = a.x + a.w / 2
  const y1 = a.y + a.h
  const x2 = b.x + b.w / 2
  const y2 = b.y
  const midY = (y1 + y2) / 2
  return `M${x1} ${y1} V${midY} H${x2} V${y2}`
}

function RepoTree({ nodes, depth = 0 }: { nodes: TreeNode[]; depth?: number }) {
  return (
    <ul className="tree">
      {nodes.map((node) => (
        <RepoTreeItem key={node.name} node={node} depth={depth} />
      ))}
    </ul>
  )
}

function RepoTreeItem({ node, depth }: { node: TreeNode; depth: number }) {
  const [open, setOpen] = useState(depth < 1)
  return (
    <li>
      {node.children ? (
        <button type="button" className="tree-row" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <ChevronRight size={14} className={open ? 'rot' : ''} aria-hidden />
          <span className="mono" style={{ fontWeight: 700, color: 'var(--cyan)' }}>
            {node.name}/
          </span>
          <small>{node.note}</small>
        </button>
      ) : (
        <div className="tree-row">
          <span style={{ width: 14, display: 'inline-block' }} />
          <span className="mono" style={{ fontWeight: 600 }}>
            {node.name}
          </span>
          <small>{node.note}</small>
        </div>
      )}
      {node.children && open && <RepoTree nodes={node.children} depth={depth + 1} />}
    </li>
  )
}

export default function Architecture() {
  const [selectedId, setSelectedId] = useState('fusion')
  const selected = ARCH_NODES.find((n) => n.id === selectedId) ?? ARCH_NODES[0]

  return (
    <section>
      <PageHeader
        eyebrow="Kiến trúc và Dữ liệu"
        title="Kiến trúc 6 lớp, mô hình dữ liệu và tổ chức kho mã nguồn"
        lead="Chọn từng khối trong sơ đồ kiến trúc dưới đây để xem chi tiết nhiệm vụ, công nghệ sử dụng, luồng đầu vào - đầu ra và đường dẫn chính xác trong mã nguồn."
      />

      <div className="arch-layout">
        <div className="arch-scroll">
          <svg
            viewBox="0 0 790 400"
            role="group"
            aria-label="Sơ đồ kiến trúc hệ thống ConstructTwinAI-5G. Chọn từng thành phần để xem chi tiết."
          >
            <defs>
              <marker id="arrowHead" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0 0L8 4L0 8z" fill="var(--cyan)" />
              </marker>
            </defs>
            {ARCH_EDGES.map(([from, to]) => {
              const hot = selectedId === from || selectedId === to
              return (
                <path
                  key={`${from}-${to}`}
                  d={connectorPath(from, to)}
                  className={`arch-edge${hot ? ' hot' : ''}`}
                  markerEnd="url(#arrowHead)"
                />
              )
            })}
            {ARCH_NODES.map((node) => (
              <g
                key={node.id}
                className={`arch-node tone-${node.tone}${selectedId === node.id ? ' selected' : ''}`}
                transform={`translate(${node.x} ${node.y})`}
                tabIndex={0}
                role="button"
                aria-pressed={selectedId === node.id}
                onClick={() => setSelectedId(node.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelectedId(node.id)
                  }
                }}
              >
                <rect width={node.w} height={node.h} rx="10" />
                <text x="14" y="27" className="t1">
                  {node.label}
                </text>
                <text x="14" y="47" className="t2">
                  {node.sub}
                </text>
              </g>
            ))}
          </svg>
        </div>

        <aside className="detail-panel" aria-live="polite">
          <h3 style={{ marginTop: 0 }}>{selected.label}</h3>
          <dl style={{ margin: 0 }}>
            <dt>Nhiệm vụ cốt lõi</dt>
            <dd>{selected.responsibility}</dd>
            <dt>Công nghệ sử dụng</dt>
            <dd>{selected.technology}</dd>
            <dt>Dữ liệu đầu vào</dt>
            <dd>{selected.input}</dd>
            <dt>Dữ liệu đầu ra</dt>
            <dd>{selected.output}</dd>
            <dt>Vị trí trong kho mã nguồn</dt>
            <dd>
              <Src path={selected.location} />
            </dd>
          </dl>
        </aside>
      </div>

      <Callout tone="warn" title="Ranh giới an toàn bắt buộc của giao tiếp hai chiều">
        Hệ thống chỉ mở luồng điều khiển hai chiều đối với các thao tác phi an toàn trọng yếu đã được cấp quyền (ví dụ:
        điều chỉnh tốc độ bit truyền luồng camera, xác nhận cảnh báo, cập nhật biên bản kiểm tra).{' '}
        <strong>Tuyệt đối không cho phép điều khiển tự động cần trục tháp, máy xúc, tủ điện hay cơ cấu nâng hạ.</strong>{' '}
        Sơ đồ kiến trúc có thể chỉnh sửa được lưu tại <code>docs/architecture/system_architecture.drawio</code>.
      </Callout>

      <h2>Mô hình Cơ sở dữ liệu chuẩn hóa (38+ Thực thể)</h2>
      <p className="lead">
        Toàn bộ khóa chính sử dụng chuỗi định danh duy nhất toàn cục <code>UUID</code>, chạy linh hoạt trên{' '}
        <strong>PostgreSQL 16</strong> (kèm tiện ích mở rộng <code>PostGIS</code>, <code>TimescaleDB</code>,{' '}
        <code>pgvector</code> trong Docker Compose) và <strong>SQLite</strong> khi phát triển cục bộ không cần dịch vụ
        ngoài.
      </p>
      <div className="grid-cards">
        {CORE_ENTITIES.map((entity) => (
          <div className="card" key={entity.name}>
            <h3>{entity.name}</h3>
            <p className="mono small" style={{ color: 'var(--cyan)' }}>
              {entity.table}
            </p>
            <p>{entity.note}</p>
            <p className="mono small dim">{entity.fields.join(' · ')}</p>
          </div>
        ))}
      </div>

      <h2>Các quyết định kiến trúc trọng yếu</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Thành phần</th>
              <th>Trách nhiệm thiết kế</th>
              <th>Ranh giới nghiêm cấm</th>
              <th>Tệp nguồn</th>
            </tr>
          </thead>
          <tbody>
            {TECH_DECISIONS.map((d) => (
              <tr key={d.component}>
                <td>
                  <strong>{d.component}</strong>
                </td>
                <td>
                  <strong>{d.owns}</strong>
                  <div className="small dim" style={{ marginTop: 4 }}>
                    {d.detail}
                  </div>
                </td>
                <td>{d.never}</td>
                <td>
                  <Src path={d.where} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Trình khám phá cấu trúc kho mã nguồn</h2>
      <p className="small dim">Bấm vào từng thư mục để mở rộng hoặc thu gọn các phân hệ bên trong.</p>
      <RepoTree nodes={REPO_TREE} />
    </section>
  )
}
