import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RotateCcw } from 'lucide-react'

interface TwinScene3DProps {
  compact?: boolean
  explode?: number
  isolatedFloor?: number | null
  showZones?: boolean
  show5GArcs?: boolean
}

type PresetId = 'overview' | 'crane' | 'excavator' | 'core5g'

const CAMERA_PRESETS: Record<PresetId, { label: string; theta: number; phi: number; radius: number; targetY: number }> = {
  overview: { label: 'Toàn cảnh công trường', theta: 0.72, phi: 1.08, radius: 34, targetY: 7 },
  crane: { label: 'Cần trục tháp TC-6015', theta: 1.35, phi: 0.95, radius: 28, targetY: 16 },
  excavator: { label: 'Máy xúc và Cổng Nam', theta: 2.35, phi: 1.16, radius: 26, targetY: 3.5 },
  core5g: { label: 'Cột phát 5G và Lõi tầng 6', theta: 0.25, phi: 0.88, radius: 23, targetY: 13 },
}

export function TwinScene3D({
  compact = false,
  explode = 0,
  isolatedFloor = null,
  showZones = true,
  show5GArcs = true,
}: TwinScene3DProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [preset, setPreset] = useState<PresetId>('overview')
  const [loadedModels, setLoadedModels] = useState(0)
  const [webglFailed, setWebglFailed] = useState(false)

  const stateRef = useRef({
    theta: CAMERA_PRESETS.overview.theta,
    phi: CAMERA_PRESETS.overview.phi,
    radius: CAMERA_PRESETS.overview.radius,
    targetY: CAMERA_PRESETS.overview.targetY,
    targetTheta: CAMERA_PRESETS.overview.theta,
    targetPhi: CAMERA_PRESETS.overview.phi,
    targetRadius: CAMERA_PRESETS.overview.radius,
    targetTargetY: CAMERA_PRESETS.overview.targetY,
    explode,
    isolatedFloor,
    showZones,
    show5GArcs,
    autoRotate: compact,
  })

  useEffect(() => {
    stateRef.current.explode = explode
    stateRef.current.isolatedFloor = isolatedFloor
    stateRef.current.showZones = showZones
    stateRef.current.show5GArcs = show5GArcs
  }, [explode, isolatedFloor, showZones, show5GArcs])

  const applyPreset = (id: PresetId) => {
    setPreset(id)
    const p = CAMERA_PRESETS[id]
    stateRef.current.targetTheta = p.theta
    stateRef.current.targetPhi = p.phi
    stateRef.current.targetRadius = p.radius
    stateRef.current.targetTargetY = p.targetY
    stateRef.current.autoRotate = false
  }

  useEffect(() => {
    const host = containerRef.current
    if (!host) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    } catch {
      setWebglFailed(true)
      return
    }

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#071222')
    scene.fog = new THREE.FogExp2('#071222', 0.0085)

    const width = host.clientWidth || 640
    const height = host.clientHeight || (compact ? 440 : 540)

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.domElement.className = 'scene-canvas'
    host.appendChild(renderer.domElement)

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 260)

    // Hệ thống ánh sáng công nghiệp (nhiều hướng, rõ kết cấu PBR)
    scene.add(new THREE.HemisphereLight('#b9dcff', '#1e293b', 1.35))
    const sun = new THREE.DirectionalLight('#fff5e4', 2.15)
    sun.position.set(28, 42, 24)
    scene.add(sun)
    const rim = new THREE.DirectionalLight('#38bdf8', 0.85)
    rim.position.set(-26, 20, -24)
    scene.add(rim)

    // Lưới mặt nền định vị
    const grid = new THREE.GridHelper(90, 36, '#1e4268', '#11243b')
    grid.position.y = -0.04
    scene.add(grid)

    const rootGroup = new THREE.Group()
    scene.add(rootGroup)

    // Các nhóm đối tượng có thể điều khiển tách tầng / bật tắt
    const floorNodes: Array<{ object: THREE.Object3D; level: number; baseY: number }> = []
    const zonesGroup = new THREE.Group()
    const arcsGroup = new THREE.Group()
    const pulseSpheres: Array<{ mesh: THREE.Mesh; curve: THREE.QuadraticBezierCurve3; phase: number; speed: number }> = []
    rootGroup.add(zonesGroup)
    rootGroup.add(arcsGroup)

    // Vẽ vùng nguy hiểm cần trục và giàn giáo phía Tây
    const hazardRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 7.4, 48),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.24, side: THREE.DoubleSide }),
    )
    hazardRing.rotation.x = -Math.PI / 2
    hazardRing.position.set(11.5, 0.08, -2.5)
    zonesGroup.add(hazardRing)

    const scaffoldBox = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 13.5),
      new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
    )
    scaffoldBox.rotation.x = -Math.PI / 2
    scaffoldBox.position.set(-8.2, 0.08, 0)
    zonesGroup.add(scaffoldBox)

    // Vẽ các cung truyền dẫn 5G IMT-2020 (eMBB xanh lam, URLLC vàng cam, mMTC xanh lục)
    const arcSpecs: Array<{ from: [number, number, number]; to: [number, number, number]; color: string; speed: number }> = [
      { from: [2.2, 22.8, 1.8], to: [11.5, 25.5, -2.5], color: '#22d3ee', speed: 0.34 },
      { from: [2.2, 22.8, 1.8], to: [-9.5, 2.2, 8.5], color: '#f59e0b', speed: 0.48 },
      { from: [2.2, 22.8, 1.8], to: [0.5, 2.0, 12.2], color: '#34d399', speed: 0.28 },
      { from: [2.2, 22.8, 1.8], to: [-7.5, 11.5, 0.5], color: '#22d3ee', speed: 0.41 },
    ]
    for (let i = 0; i < arcSpecs.length; i++) {
      const spec = arcSpecs[i]
      const start = new THREE.Vector3(...spec.from)
      const end = new THREE.Vector3(...spec.to)
      const mid = start.clone().add(end).multiplyScalar(0.5)
      mid.y += 6.2
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end)
      const points = curve.getPoints(36)
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color: spec.color, transparent: true, opacity: 0.72 }),
      )
      arcsGroup.add(line)

      const packet = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 12, 12),
        new THREE.MeshBasicMaterial({ color: spec.color }),
      )
      arcsGroup.add(packet)
      pulseSpheres.push({ mesh: packet, curve, phase: i * 0.25, speed: spec.speed })
    }

    // Nạp 6 mô hình GLB chuẩn PBR thật của ConstructTwinAI-5G
    const loader = new GLTFLoader()
    let disposed = false
    let count = 0

    const assets: Array<{ url: string; pos: [number, number, number]; rotY?: number; isTower?: boolean }> = [
      { url: './models/site_environment.glb', pos: [0, 0, 0] },
      { url: './models/construction_site_tower.glb', pos: [0, 0, 0], isTower: true },
      { url: './models/tower_crane_tc6015.glb', pos: [11.5, 0, -2.5], rotY: -0.45 },
      { url: './models/excavator_pc200.glb', pos: [-9.8, 0, 9.2], rotY: 0.65 },
      { url: './models/dump_truck_hd.glb', pos: [0.5, 0, 12.2], rotY: 1.57 },
      { url: './models/worker_ppe.glb', pos: [-3.4, 0, 10.6], rotY: 0.4 },
    ]

    for (const item of assets) {
      loader.load(
        item.url,
        (gltf) => {
          if (disposed) return
          const obj = gltf.scene
          obj.position.set(...item.pos)
          if (item.rotY) obj.rotation.y = item.rotY
          rootGroup.add(obj)

          if (item.isTower) {
            obj.traverse((child) => {
              const m = child.name.match(/(?:floor|level|fl|L)[_-]?([1-6])/i)
              if (m) {
                floorNodes.push({ object: child, level: Number(m[1]), baseY: child.position.y })
              }
            })
            if (floorNodes.length === 0) {
              // Nếu mô hình gộp lưới theo cao độ Y, phân tầng theo tâm hình học hộp bao
              obj.traverse((child) => {
                if ((child as THREE.Mesh).isMesh) {
                  const box = new THREE.Box3().setFromObject(child)
                  const centerY = (box.min.y + box.max.y) * 0.5
                  if (centerY > 0.5 && centerY < 23) {
                    const level = Math.min(6, Math.max(1, Math.ceil(centerY / 3.6)))
                    floorNodes.push({ object: child, level, baseY: child.position.y })
                  }
                }
              })
            }
          }

          count += 1
          setLoadedModels(count)
        },
        undefined,
        () => {
          /* Giữ cảnh ổn định nếu một mô hình bị chặn tải cục bộ */
        },
      )
    }

    // Kéo chuột để xoay và cuộn để thu phóng
    let dragging = false
    let prevX = 0
    let prevY = 0

    const onPointerDown = (e: PointerEvent) => {
      dragging = true
      prevX = e.clientX
      prevY = e.clientY
      stateRef.current.autoRotate = false
      renderer.domElement.setPointerCapture(e.pointerId)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return
      const dx = e.clientX - prevX
      const dy = e.clientY - prevY
      prevX = e.clientX
      prevY = e.clientY
      stateRef.current.targetTheta -= dx * 0.0065
      stateRef.current.targetPhi = Math.max(0.32, Math.min(1.42, stateRef.current.targetPhi - dy * 0.0055))
    }

    const onPointerUp = (e: PointerEvent) => {
      dragging = false
      try {
        renderer.domElement.releasePointerCapture(e.pointerId)
      } catch {
        /* bỏ qua */
      }
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      stateRef.current.targetRadius = Math.max(14, Math.min(58, stateRef.current.targetRadius + e.deltaY * 0.02))
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    renderer.domElement.addEventListener('pointermove', onPointerMove)
    renderer.domElement.addEventListener('pointerup', onPointerUp)
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false })

    const resizeObserver = new ResizeObserver(() => {
      const w = host.clientWidth
      const h = host.clientHeight
      if (w > 0 && h > 0) {
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        renderer.setSize(w, h)
      }
    })
    resizeObserver.observe(host)

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frameId = 0
    const clock = new THREE.Clock()

    const animate = () => {
      frameId = window.requestAnimationFrame(animate)
      const dt = Math.min(clock.getDelta(), 0.05)
      const st = stateRef.current

      if (st.autoRotate && !reducedMotion) {
        st.targetTheta += dt * 0.14
      }

      st.theta += (st.targetTheta - st.theta) * 0.09
      st.phi += (st.targetPhi - st.phi) * 0.09
      st.radius += (st.targetRadius - st.radius) * 0.09
      st.targetY += (st.targetTargetY - st.targetY) * 0.09

      const sinPhi = Math.sin(st.phi)
      camera.position.set(
        st.radius * sinPhi * Math.cos(st.theta),
        st.targetY + st.radius * Math.cos(st.phi),
        st.radius * sinPhi * Math.sin(st.theta),
      )
      camera.lookAt(0, st.targetY, 0)

      zonesGroup.visible = st.showZones
      arcsGroup.visible = st.show5GArcs

      for (const fn of floorNodes) {
        const targetOffset = (fn.level - 1) * (st.explode / 100) * 1.45
        fn.object.position.y += (fn.baseY + targetOffset - fn.object.position.y) * 0.14
        fn.object.visible = st.isolatedFloor === null || fn.level <= st.isolatedFloor
      }

      if (!reducedMotion && st.show5GArcs) {
        for (const p of pulseSpheres) {
          p.phase = (p.phase + dt * p.speed) % 1
          p.curve.getPointAt(p.phase, p.mesh.position)
        }
      }

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      disposed = true
      window.cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      renderer.domElement.removeEventListener('wheel', onWheel)
      renderer.dispose()
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement)
      }
    }
  }, [compact])

  if (webglFailed) {
    return (
      <div className="scene-shell">
        <div className="scene-fallback">
          <strong>Chế độ xem dự phòng khi trình duyệt tắt tăng tốc phần cứng WebGL2</strong>
          <p className="small">
            Hệ thống vẫn hiển thị đầy đủ ảnh chụp mô hình Bản sao số 3D PBR công trường 31.728 tam giác của ConstructTwinAI-5G.
          </p>
          <img src="./img/digital-twin-3d.jpg" alt="Bản sao số 3D PBR công trường ConstructTwinAI-5G" />
        </div>
      </div>
    )
  }

  return (
    <div className={`scene-shell${compact ? '' : ' tall'}`} ref={containerRef}>
      <div className="scene-hud-top">
        <span className="scene-pill">
          <span className="pulse-dot" aria-hidden />
          {loadedModels < 6
            ? `Đang nạp mô hình 3D PBR (${loadedModels}/6 tệp GLB)…`
            : 'Mô hình 3D PBR thực tế · 31.728 tam giác · Kéo chuột để xoay'}
        </span>
        <span className="scene-pill mono">10.8505° Bắc · 106.7717° Đông</span>
      </div>

      <div className="scene-hud-bottom">
        <div className="scene-presets" role="group" aria-label="Góc nhìn mô hình 3D">
          {(Object.keys(CAMERA_PRESETS) as PresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={`preset-btn${preset === id ? ' active' : ''}`}
              onClick={() => applyPreset(id)}
            >
              {CAMERA_PRESETS[id].label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="preset-btn"
          onClick={() => {
            applyPreset('overview')
            stateRef.current.autoRotate = true
          }}
          title="Đặt lại góc nhìn mặc định"
        >
          <RotateCcw size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} aria-hidden />
          Đặt lại
        </button>
      </div>
    </div>
  )
}
