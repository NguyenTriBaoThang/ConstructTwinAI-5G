import { useEffect, useState } from 'react'

/** Định tuyến theo dấu # giúp liên kết sâu hoạt động ổn định trên GitHub Pages. */
function readHashPath(): string {
  const raw = window.location.hash.replace(/^#/, '')
  const path = raw.split('?')[0] || '/'
  return path.startsWith('/') ? path : `/${path}`
}

export function useRoute(): string {
  const [path, setPath] = useState(readHashPath)
  useEffect(() => {
    const onHashChange = () => {
      setPath(readHashPath())
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])
  return path
}
