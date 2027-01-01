import { useEffect, useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { getApiGroups, type ApiEndpoint } from '../data/api'
import { normalizeVietnamese } from '../data/search'
import { REPO_URL } from '../data/site'
import { CodeBlock } from '../components/CodeBlock'
import { Callout, PageHeader } from '../components/ui'

function readQueryParam(): string {
  const raw = window.location.hash.split('?')[1] ?? ''
  return new URLSearchParams(raw).get('q') ?? ''
}

function EndpointRow({ endpoint }: { endpoint: ApiEndpoint }) {
  const [open, setOpen] = useState(false)
  const expandable = Boolean(endpoint.request || endpoint.response || endpoint.signature.length)

  return (
    <li className="ep">
      <button
        type="button"
        className="ep-head"
        onClick={() => expandable && setOpen((v) => !v)}
        aria-expanded={expandable ? open : undefined}
        disabled={!expandable}
      >
        <span className={`method m-${endpoint.method}`}>{endpoint.method}</span>
        <code className="ep-path">{endpoint.path}</code>
        {endpoint.access && <span className="ep-acc mono">{endpoint.access}</span>}
        {expandable && <ChevronDown size={16} className={open ? 'rot' : ''} aria-hidden />}
      </button>
      <p className="ep-sum">
        {endpoint.summary} <span className="mono dim">· {endpoint.tag}</span>
      </p>
      {open && (
        <div className="ep-body">
          {endpoint.signature.length > 0 && (
            <ul className="sig-list">
              {endpoint.signature.map((sig) => (
                <li key={sig}>
                  <code>{sig}</code>
                </li>
              ))}
            </ul>
          )}
          {endpoint.request && <CodeBlock label="Ví dụ thân yêu cầu (JSON)" code={endpoint.request} />}
          {endpoint.response && <CodeBlock label="Ví dụ phản hồi (JSON)" code={endpoint.response} />}
        </div>
      )}
    </li>
  )
}

export default function ApiExplorer() {
  const groups = useMemo(() => getApiGroups(), [])
  const totalOps = useMemo(() => groups.reduce((sum, g) => sum + g.endpoints.length, 0), [groups])

  const [activeGroup, setActiveGroup] = useState('all')
  const [query, setQuery] = useState(readQueryParam)

  useEffect(() => {
    const sync = () => {
      setActiveGroup('all')
      setQuery(readQueryParam())
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  const needle = normalizeVietnamese(query.trim())

  const filteredGroups = useMemo(
    () =>
      groups
        .map((g) => ({
          ...g,
          endpoints: g.endpoints.filter(
            (e) =>
              (activeGroup === 'all' || activeGroup === g.id) &&
              normalizeVietnamese(`${e.method} ${e.path} ${e.summary} ${e.tag} ${e.access ?? ''}`).includes(needle),
          ),
        }))
        .filter((g) => g.endpoints.length > 0),
    [groups, activeGroup, needle],
  )

  return (
    <section>
      <PageHeader
        eyebrow="Tra cứu Giao diện lập trình ứng dụng (API)"
        title={`Đặc tả đầy đủ ${totalOps} điểm cuối REST API`}
        lead="Toàn bộ danh sách điểm cuối, tham số đường dẫn, tham số truy vấn và kiểu phản hồi được trích xuất tự động lúc biên dịch từ tệp OpenAPI thật của máy chủ FastAPI. Trang này chỉ phục vụ tra cứu tĩnh, không gửi yêu cầu ra máy chủ."
      />

      <Callout title="Nguồn đặc tả và tài liệu tương tác trực tiếp">
        Toàn bộ {totalOps} thao tác được đồng bộ từ{' '}
        <a href={`${REPO_URL}/blob/main/docs/openapi.json`} target="_blank" rel="noreferrer">
          <code>docs/openapi.json</code>
        </a>
        . Khi chạy máy chủ cục bộ, bạn có thể thử trực tiếp Swagger UI tại <code>http://localhost:8000/docs</code> và
        kênh WebSocket Bản sao số theo dự án tại{' '}
        <code>ws://localhost:8000/api/v1/ws/projects/&#123;project_id&#125;</code>.
      </Callout>

      <div className="filters">
        <input
          className="search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Lọc theo phương thức (GET, POST), đường dẫn (/network, /telemetry) hoặc mô tả không dấu…"
          aria-label="Lọc danh sách điểm cuối API"
        />

        <div className="chips" role="group" aria-label="Nhóm chức năng API">
          <button
            type="button"
            className={`chip${activeGroup === 'all' ? ' on' : ''}`}
            aria-pressed={activeGroup === 'all'}
            onClick={() => setActiveGroup('all')}
          >
            Tất cả ({totalOps})
          </button>
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`chip${activeGroup === g.id ? ' on' : ''}`}
              aria-pressed={activeGroup === g.id}
              onClick={() => setActiveGroup(g.id)}
            >
              {g.title} ({g.endpoints.length})
            </button>
          ))}
        </div>
      </div>

      {filteredGroups.map((group) => (
        <div key={group.id}>
          <h2>
            {group.title} <span className="small dim mono">({group.endpoints.length})</span>
          </h2>
          <ul className="eps">
            {group.endpoints.map((ep) => (
              <EndpointRow key={`${ep.method}-${ep.path}`} endpoint={ep} />
            ))}
          </ul>
        </div>
      ))}

      {filteredGroups.length === 0 && (
        <p className="dim">Không tìm thấy điểm cuối API nào phù hợp với từ khóa lọc hiện tại.</p>
      )}
    </section>
  )
}
