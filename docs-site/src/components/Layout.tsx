import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react'
import { NAV_ITEMS, REPO_URL, type NavItem } from '../data/site'
import { usePrefs } from './Prefs'

const SearchDialog = lazy(() => import('./SearchDialog'))

const CHAPTERS = NAV_ITEMS.filter((item) => item.path !== '/')
const GROUPS: Array<{ title: NavItem['group']; items: NavItem[] }> = [
  { title: 'Nền tảng', items: CHAPTERS.filter((i) => i.group === 'Nền tảng') },
  { title: 'Công nghệ cốt lõi', items: CHAPTERS.filter((i) => i.group === 'Công nghệ cốt lõi') },
  { title: 'Nghiên cứu và Tham khảo', items: CHAPTERS.filter((i) => i.group === 'Nghiên cứu và Tham khảo') },
]

export function BrandLogo() {
  return (
    <a className="brand-logo" href="#/" aria-label="Trang chủ Tài liệu Kỹ thuật ConstructTwinAI-5G">
      <img src="./img/logo.jpg" alt="" />
      <span>
        Construct<span className="accent-cyan">Twin</span>
        <span className="accent-amber">AI-5G</span>
      </span>
    </a>
  )
}

function GitHubIcon() {
  return (
    <svg width="19" height="19" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 .6a11.7 11.7 0 0 0-3.7 22.8c.58.1.8-.26.8-.56v-2.2c-3.26.7-3.95-1.37-3.95-1.37-.54-1.35-1.31-1.71-1.31-1.71-1.06-.73.08-.72.08-.72 1.17.08 1.79 1.2 1.79 1.2 1.04 1.8 2.74 1.28 3.41.98.11-.76.41-1.28.75-1.57-2.6-.3-5.34-1.3-5.34-5.79 0-1.28.46-2.33 1.21-3.15-.12-.3-.52-1.5.12-3.11 0 0 .99-.32 3.23 1.2 1.87-.52 3.95-.52 5.86 0 2.24-1.52 3.22-1.2 3.22-1.2.64 1.61.24 2.8.12 3.11.76.82 1.21 1.87 1.21 3.15 0 4.5-2.74 5.49-5.36 5.78.43.36.8 1.07.8 2.16v3.23c0 .31.22.67.81.56A11.7 11.7 0 0 0 12 .6Z" />
    </svg>
  )
}

function ChapterIndex({ path, onSelect }: { path: string; onSelect?: () => void }) {
  return (
    <>
      {GROUPS.map((group) => (
        <div key={group.title}>
          <span className="group-title">{group.title}</span>
          {group.items.map((item) => (
            <a
              key={item.path}
              href={`#${item.path}`}
              aria-current={item.path === path ? 'page' : undefined}
              onClick={onSelect}
            >
              <span>{item.label}</span>
              <ChevronRight size={14} aria-hidden />
            </a>
          ))}
        </div>
      ))}
    </>
  )
}

export function Layout({ path, children }: { path: string; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const { dark, toggleTheme } = usePrefs()
  const headerRef = useRef<HTMLElement>(null)

  const isLanding = path === '/'

  useEffect(() => {
    setMenuOpen(false)
    setSearchOpen(false)
  }, [path])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
        setMenuOpen(false)
      }
      if (e.key === 'Escape' && menuOpen) {
        setMenuOpen(false)
      }
    }
    const onOutside = (e: Event) => {
      if (!headerRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onOutside)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onOutside)
    }
  }, [menuOpen])

  const chapterIndex = CHAPTERS.findIndex((c) => c.path === path)
  const prevChapter = chapterIndex > 0 ? CHAPTERS[chapterIndex - 1] : null
  const nextChapter = chapterIndex >= 0 && chapterIndex < CHAPTERS.length - 1 ? CHAPTERS[chapterIndex + 1] : null

  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Chuyển tới nội dung chính
      </a>

      <header className="topbar" ref={headerRef}>
        <div className="wrap topbar-inner">
          <BrandLogo />

          <nav className="site-links" aria-label="Điều hướng chính">
            <a href="#/" aria-current={path === '/' ? 'page' : undefined}>
              Trang chủ
            </a>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-controls="docs-directory"
              className={!isLanding && !['/ban-sao-so-3d', '/mang-5g', '/api'].includes(path) ? 'current' : ''}
            >
              Mục lục tài liệu
              <ChevronDown size={14} aria-hidden />
            </button>
            <a href="#/ban-sao-so-3d" aria-current={path === '/ban-sao-so-3d' ? 'page' : undefined}>
              Bản sao số 3D
            </a>
            <a href="#/mang-5g" aria-current={path === '/mang-5g' ? 'page' : undefined}>
              Mạng 5G
            </a>
            <a href="#/api" aria-current={path === '/api' ? 'page' : undefined}>
              Tra cứu API
            </a>
          </nav>

          <div className="tools">
            <button
              type="button"
              className="find-btn"
              onClick={() => {
                setMenuOpen(false)
                setSearchOpen(true)
              }}
              aria-label="Tìm kiếm trong tài liệu kỹ thuật"
            >
              <Search size={15} aria-hidden />
              <span>Tìm kiếm</span>
              <kbd>Ctrl K</kbd>
            </button>

            <button
              type="button"
              className="tool-icon"
              onClick={toggleTheme}
              aria-label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              title={dark ? 'Giao diện sáng' : 'Giao diện tối'}
            >
              {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
            </button>

            <a
              className="tool-icon"
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="Mở kho mã nguồn trên GitHub"
              title="Kho mã nguồn GitHub"
            >
              <GitHubIcon />
            </a>

            <button
              type="button"
              className="tool-icon menu-toggle"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Mở mục lục tài liệu"
              aria-expanded={menuOpen}
              aria-controls="docs-directory"
            >
              {menuOpen ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="docs-directory" className="directory" aria-label="Mục lục đầy đủ các chương">
            <ChapterIndex path={path} onSelect={() => setMenuOpen(false)} />
          </nav>
        )}
      </header>

      <main id="main" tabIndex={-1} className={isLanding ? '' : 'wrap reader'}>
        {isLanding ? (
          children
        ) : (
          <>
            <nav className="rail" aria-label="Mục lục chương tài liệu">
              <ChapterIndex path={path} />
            </nav>
            <article className="article">
              <div className="crumb">
                <a href="#/">Trang chủ</a>
                <ChevronRight size={14} aria-hidden />
                <span>{chapterIndex >= 0 ? CHAPTERS[chapterIndex].label : 'Tài liệu'}</span>
              </div>
              <div key={path}>{children}</div>
              <nav className="adjacent" aria-label="Điều hướng chương kế tiếp">
                {prevChapter ? (
                  <a href={`#${prevChapter.path}`}>
                    <ArrowLeft size={15} aria-hidden />
                    {prevChapter.label}
                  </a>
                ) : (
                  <span />
                )}
                {nextChapter && (
                  <a href={`#${nextChapter.path}`}>
                    {nextChapter.label}
                    <ArrowRight size={15} aria-hidden />
                  </a>
                )}
              </nav>
            </article>
          </>
        )}
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <BrandLogo />
          <span>
            Cổng Tài liệu Kỹ thuật ConstructTwinAI-5G · Hướng tới REV Wireless Innovation Challenge 2026
          </span>
          <div className="footer-links">
            <a href="#/rev-wic-2026">Đối chiếu REV WIC 2026</a>
            <a href="#/api">Đặc tả 88 API</a>
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              Kho mã nguồn GitHub <ArrowUpRight size={14} aria-hidden />
            </a>
          </div>
        </div>
      </footer>

      {searchOpen && (
        <Suspense fallback={null}>
          <SearchDialog onClose={() => setSearchOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
