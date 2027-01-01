import { Suspense, lazy, useEffect, useRef } from 'react'
import { useRoute } from './router'
import { NAV_ITEMS } from './data/site'
import { Layout } from './components/Layout'

const PAGES: Record<string, React.LazyExoticComponent<() => React.JSX.Element>> = {
  '/': lazy(() => import('./pages/Landing')),
  '/tong-quan': lazy(() => import('./pages/Overview')),
  '/kien-truc': lazy(() => import('./pages/Architecture')),
  '/ban-sao-so-3d': lazy(() => import('./pages/DigitalTwin3D')),
  '/tri-tue-nhan-tao': lazy(() => import('./pages/AiModels')),
  '/mang-5g': lazy(() => import('./pages/Network5G')),
  '/iot-va-bao-mat': lazy(() => import('./pages/IotSecurity')),
  '/rev-wic-2026': lazy(() => import('./pages/RevWic2026')),
  '/api': lazy(() => import('./pages/ApiExplorer')),
  '/trien-khai': lazy(() => import('./pages/Deployment')),
}

export function App() {
  const path = useRoute()
  const Page = PAGES[path]
  const current = NAV_ITEMS.find((item) => item.path === path)
  const isFirstRender = useRef(true)

  useEffect(() => {
    const baseTitle = 'Tài liệu Kỹ thuật ConstructTwinAI-5G'
    document.title = current && current.id !== 'home' ? `${current.label} · ${baseTitle}` : baseTitle
  }, [current])

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [path])

  return (
    <Layout path={path}>
      <Suspense
        fallback={
          <p className="loading" role="status">
            Đang tải nội dung tài liệu kỹ thuật…
          </p>
        }
      >
        {Page ? <Page /> : <NotFound />}
      </Suspense>
    </Layout>
  )
}

function NotFound() {
  return (
    <section className="page narrow">
      <h1>Không tìm thấy trang tài liệu</h1>
      <p className="lead">
        Đường dẫn bạn truy cập không tồn tại trong cổng tài liệu kỹ thuật ConstructTwinAI-5G.
      </p>
      <p>
        <a className="btn primary" href="#/">
          Quay về trang chủ tài liệu
        </a>
      </p>
    </section>
  )
}
