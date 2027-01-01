import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Highlight } from './Highlight'

export function CodeBlock({ code, label = 'Đoạn mã' }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      /* Không thể truy cập bộ nhớ tạm trên ngữ cảnh không bảo mật */
    }
  }

  return (
    <div className="code-box">
      <div className="code-bar">
        <span className="mono">{label}</span>
        <button type="button" className="copy-btn" onClick={handleCopy} aria-label={`Sao chép ${label}`}>
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
          <span>{copied ? 'Đã sao chép' : 'Sao chép'}</span>
        </button>
      </div>
      <pre tabIndex={0}>
        <code>
          <Highlight code={code} />
        </code>
      </pre>
    </div>
  )
}
