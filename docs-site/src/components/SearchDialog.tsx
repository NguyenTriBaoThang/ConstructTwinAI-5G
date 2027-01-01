import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { NAV_ITEMS } from '../data/site'
import { normalizeVietnamese } from '../data/search'
import { getApiGroups } from '../data/api'
import {
  AI_MODULES,
  ARCH_NODES,
  CORE_CAPABILITIES,
  CORE_ENTITIES,
  RBAC_ROLES,
  REV_WIC_TRACEABILITY,
} from '../data/content'

interface SearchItem {
  title: string
  kind: string
  path: string
  text: string
  hay: string
}

export default function SearchDialog({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const modal = dialogRef.current
    if (!modal) return
    const prevOverflow = document.body.style.overflow
    modal.showModal()
    document.body.style.overflow = 'hidden'
    inputRef.current?.focus()
    return () => {
      modal.close()
      document.body.style.overflow = prevOverflow
    }
  }, [])

  const index = useMemo<SearchItem[]>(() => {
    const endpoints = getApiGroups().flatMap((g) =>
      g.endpoints.map((e) => ({
        title: `${e.method} ${e.path}`,
        kind: 'Điểm cuối API',
        path: `/api?q=${encodeURIComponent(`${e.method} ${e.path}`)}`,
        text: `${e.summary} · ${g.title}`,
      })),
    )

    const raw = [
      ...NAV_ITEMS.map((n) => ({ title: n.label, kind: 'Chương tài liệu', path: n.path, text: n.blurb })),
      ...CORE_CAPABILITIES.map((c) => ({ title: c.title, kind: 'Tính năng cốt lõi', path: '/tong-quan', text: `${c.body} ${c.evidence}` })),
      ...ARCH_NODES.map((n) => ({ title: n.label, kind: 'Kiến trúc hệ thống', path: '/kien-truc', text: `${n.sub} ${n.responsibility} ${n.technology}` })),
      ...CORE_ENTITIES.map((e) => ({ title: e.name, kind: 'Cơ sở dữ liệu', path: '/kien-truc', text: `${e.table} ${e.note}` })),
      ...AI_MODULES.map((m) => ({ title: `${m.code} — ${m.name}`, kind: 'Trí tuệ nhân tạo', path: '/tri-tue-nhan-tao', text: `${m.method} ${m.honesty}` })),
      ...RBAC_ROLES.map((r) => ({ title: `${r.role} (${r.code})`, kind: 'Phân quyền RBAC', path: '/iot-va-bao-mat', text: `${r.scope} ${r.summary}` })),
      ...REV_WIC_TRACEABILITY.map((t) => ({ title: t.criterion, kind: 'REV WIC 2026', path: '/rev-wic-2026', text: `${t.feature} ${t.note}` })),
      ...endpoints,
    ]

    return raw.map((item) => ({
      ...item,
      hay: normalizeVietnamese(`${item.title} ${item.kind} ${item.text}`),
    }))
  }, [])

  const results = useMemo(() => {
    const terms = normalizeVietnamese(query.trim()).split(/\s+/).filter(Boolean)
    if (!terms.length) return []
    return index
      .flatMap((item) => {
        if (!terms.every((t) => item.hay.includes(t))) return []
        const titleNorm = normalizeVietnamese(item.title)
        const score = terms.reduce((acc, t) => acc + (titleNorm.includes(t) ? 3 : 1), 0)
        return [{ item, score }]
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 28)
  }, [query, index])

  return (
    <dialog
      className="modal"
      ref={dialogRef}
      aria-label="Tìm kiếm trong tài liệu kỹ thuật"
      onCancel={onClose}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="search-box">
        <div className="search-head">
          <input
            ref={inputRef}
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm chủ đề, mô-đun AI, 5G, RBAC hoặc đường dẫn API (hỗ trợ không dấu)…"
            aria-label="Từ khóa tìm kiếm"
          />
          <button type="button" className="tool-icon" onClick={onClose} aria-label="Đóng hộp tìm kiếm">
            <X size={18} aria-hidden />
          </button>
        </div>

        <ul className="search-results">
          {results.map(({ item }, idx) => (
            <li key={`${item.path}-${idx}`}>
              <a
                href={`#${item.path}`}
                onClick={() => {
                  if (window.location.hash === `#${item.path}`) {
                    window.dispatchEvent(new HashChangeEvent('hashchange'))
                  }
                  onClose()
                }}
              >
                <span className="mono dim small">{item.kind}</span>
                <strong>{item.title}</strong>
                <small>
                  {item.text.slice(0, 120)}
                  {item.text.length > 120 ? '…' : ''}
                </small>
              </a>
            </li>
          ))}
          {query && results.length === 0 && (
            <li className="dim small" style={{ padding: '12px' }}>
              Không tìm thấy mục nào khớp với từ khóa "{query}".
            </li>
          )}
          {!query && (
            <li className="dim small" style={{ padding: '12px' }}>
              Gợi ý: thử tìm <code>Lyapunov</code>, <code>3GPP</code>, <code>ONNX</code>, <code>RBAC</code>,{' '}
              <code>HTTP</code> hoặc <code>/digital-twin</code>.
            </li>
          )}
        </ul>
      </div>
    </dialog>
  )
}
