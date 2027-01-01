import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { STATUS_LABELS, type StatusKind } from '../data/site'

export function StatusBadge({ status, label }: { status: StatusKind; label?: string }) {
  return <span className={`badge badge-${status}`}>{label ?? STATUS_LABELS[status]}</span>
}

export function PageHeader({
  eyebrow,
  title,
  lead,
}: {
  eyebrow: string
  title: string
  lead: ReactNode
}) {
  return (
    <header className="page-head">
      <div className="kicker">
        <span className="kicker-line" aria-hidden />
        {eyebrow}
      </div>
      <h1>{title}</h1>
      <p className="lead">{lead}</p>
    </header>
  )
}

export function Callout({
  tone = 'note',
  title,
  children,
}: {
  tone?: 'note' | 'warn'
  title: string
  children: ReactNode
}) {
  return (
    <aside className={`callout${tone === 'warn' ? ' warn' : ''}`}>
      <strong>{title}</strong>
      <div>{children}</div>
    </aside>
  )
}

export function Src({ path }: { path: string }) {
  return <code className="src-path mono">{path}</code>
}

export interface ScreenshotItem {
  id: string
  src: string
  title: string
  caption: string
  route: string
}

export function Lightbox({
  item,
  onClose,
}: {
  item: ScreenshotItem | null
  onClose: () => void
}) {
  if (!item) return null
  return (
    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <figure className="lightbox-box" style={{ margin: 0 }}>
        <img src={item.src} alt={item.title} />
        <figcaption className="lightbox-cap">
          <div>
            <strong>{item.title}</strong>
            <div className="small dim">{item.caption}</div>
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Đóng ảnh phóng to">
            <X size={16} aria-hidden /> Đóng
          </button>
        </figcaption>
      </figure>
    </div>
  )
}
