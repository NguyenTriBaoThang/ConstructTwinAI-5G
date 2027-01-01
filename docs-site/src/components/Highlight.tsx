import type { ReactNode } from 'react'

const RULES: [RegExp, string][] = [
  [/^\/\/.*|^#.*/, 'tok-c'],
  [/^"(?:[^"\\]|\\.)*"(?=\s*:)/, 'tok-k'],
  [/^"(?:[^"\\]|\\.)*"/, 'tok-s'],
  [/^-?\d+(?:\.\d+)?/, 'tok-n'],
  [/^(?:true|false|null)\b/, 'tok-b'],
  [/^(?:GET|POST|PUT|PATCH|DELETE)\b/, 'tok-m'],
]

export function Highlight({ code }: { code: string }) {
  return (
    <>
      {code.split('\n').map((line, lineIndex, allLines) => {
        const parts: ReactNode[] = []
        let rest = line
        let key = 0
        while (rest.length) {
          let matched = false
          for (const [regex, cls] of RULES) {
            const m = rest.match(regex)
            if (m) {
              parts.push(
                <span key={key++} className={cls}>
                  {m[0]}
                </span>,
              )
              rest = rest.slice(m[0].length)
              matched = true
              break
            }
          }
          if (!matched) {
            const next = rest.slice(1).search(/["\d/#GPD-]/)
            const cut = next === -1 ? rest.length : next + 1
            parts.push(rest.slice(0, cut))
            rest = rest.slice(cut)
          }
        }
        return (
          <span key={lineIndex}>
            {parts}
            {lineIndex < allLines.length - 1 ? '\n' : ''}
          </span>
        )
      })}
    </>
  )
}
