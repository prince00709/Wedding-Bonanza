import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { ensureGsap, prefersReducedMotion } from '../../site/motion'

export type PhotoShot = { id: string | number; src: string; srcSet?: string; alt: string }

const PLANE_W = 1.15
const PLANE_H = 1.55
const RADIUS = 2.55

function PhotoPlane({
  shot,
  angle,
  selected,
  onSelect,
}: {
  shot: PhotoShot
  angle: number
  selected: boolean
  onSelect: () => void
}) {
  const mesh = useRef<THREE.Mesh>(null)
  const [map, setMap] = useState<THREE.Texture | null>(null)
  const gl = useThree((s) => s.gl)

  useEffect(() => {
    let alive = true
    const loader = new THREE.TextureLoader()
    loader.load(
      shot.src,
      (tex) => {
        if (!alive) {
          tex.dispose()
          return
        }
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
        setMap(tex)
      },
      undefined,
      () => undefined,
    )
    return () => {
      alive = false
      setMap((prev) => {
        prev?.dispose()
        return null
      })
    }
  }, [shot.src, gl])

  useFrame((_, delta) => {
    const m = mesh.current
    if (!m) return
    const targetScale = selected ? 1.12 : 0.92
    const s = THREE.MathUtils.damp(m.scale.x, targetScale, 6, delta)
    m.scale.setScalar(s)
  })

  const x = Math.sin(angle) * RADIUS
  const z = Math.cos(angle) * RADIUS

  return (
    <mesh
      ref={mesh}
      position={[x, 0, z]}
      rotation={[0, angle + Math.PI, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
    >
      <planeGeometry args={[PLANE_W, PLANE_H]} />
      <meshStandardMaterial map={map ?? undefined} color={map ? '#ffffff' : '#e8cfc4'} roughness={0.55} metalness={0.04} side={THREE.DoubleSide} />
    </mesh>
  )
}

function RingRig({
  photos,
  rotation,
  setRotation,
  focus,
  setFocus,
  dragging,
}: {
  photos: PhotoShot[]
  rotation: React.MutableRefObject<number>
  setRotation: (v: number) => void
  focus: number
  setFocus: (i: number) => void
  dragging: React.MutableRefObject<boolean>
}) {
  const group = useRef<THREE.Group>(null)
  const n = photos.length
  const step = (Math.PI * 2) / Math.max(n, 1)

  useFrame((_, delta) => {
    const g = group.current
    if (!g) return
    if (!dragging.current) {
      const snap = -focus * step
      rotation.current = THREE.MathUtils.damp(rotation.current, snap, 4.2, delta)
    }
    g.rotation.y = rotation.current
  })

  return (
    <group ref={group}>
      {photos.map((shot, i) => (
        <PhotoPlane
          key={shot.id}
          shot={shot}
          angle={i * step}
          selected={i === focus}
          onSelect={() => {
            setFocus(i)
            setRotation(-i * step)
          }}
        />
      ))}
    </group>
  )
}

function Scene({
  photos,
  focus,
  setFocus,
  rotation,
  dragging,
  setRotation,
}: {
  photos: PhotoShot[]
  focus: number
  setFocus: (i: number) => void
  rotation: React.MutableRefObject<number>
  dragging: React.MutableRefObject<boolean>
  setRotation: (v: number) => void
}) {
  return (
    <>
      <ambientLight intensity={0.62} color="#ffe8d8" />
      <directionalLight position={[3, 4, 5]} intensity={1.35} color="#fff1e0" />
      <directionalLight position={[-3, 1, -2]} intensity={0.35} color="#c9a87c" />
      <RingRig photos={photos} rotation={rotation} setRotation={setRotation} focus={focus} setFocus={setFocus} dragging={dragging} />
    </>
  )
}

/** Circular 3D photo ring — drag to orbit, click center to open lightbox. */
export function PhotoRing3D({ photos, pinHost }: { photos: PhotoShot[]; pinHost?: HTMLElement | null }) {
  const host = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [focus, setFocus] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const rotation = useRef(0)
  const dragging = useRef(false)
  const lastX = useRef(0)
  const vel = useRef(0)

  const setRotation = useCallback((v: number) => {
    rotation.current = v
  }, [])

  useEffect(() => {
    const el = host.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '160px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Scroll pin scrub — rotate the ring as the pinned gallery travels.
  useEffect(() => {
    if (!pinHost || prefersReducedMotion() || photos.length < 2) return
    const { ScrollTrigger } = ensureGsap()
    const n = photos.length
    const st = ScrollTrigger.create({
      trigger: pinHost,
      start: 'top top',
      end: '+=140%',
      pin: true,
      scrub: 0.65,
      anticipatePin: 1,
      onUpdate: (self) => {
        if (dragging.current) return
        const idx = Math.min(n - 1, Math.floor(self.progress * n * 0.999))
        setFocus(idx)
        rotation.current = -self.progress * (Math.PI * 2)
      },
    })
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 200)
    return () => {
      window.clearTimeout(t)
      st.kill()
    }
  }, [pinHost, photos.length])

  useEffect(() => {
    if (!lightbox) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(false)
      if (e.key === 'ArrowRight') setFocus((i) => (i + 1) % photos.length)
      if (e.key === 'ArrowLeft') setFocus((i) => (i - 1 + photos.length) % photos.length)
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [lightbox, photos.length])

  const onPointerDown = (e: React.PointerEvent) => {
    dragging.current = true
    lastX.current = e.clientX
    vel.current = 0
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return
    const dx = e.clientX - lastX.current
    lastX.current = e.clientX
    vel.current = dx
    rotation.current += dx * 0.006
  }

  const onPointerUp = () => {
    if (!dragging.current) return
    dragging.current = false
    const n = photos.length
    const step = (Math.PI * 2) / Math.max(n, 1)
    rotation.current += vel.current * 0.01
    const idx = ((Math.round(-rotation.current / step) % n) + n) % n
    setFocus(idx)
    rotation.current = -idx * step
  }

  const shot = photos[focus]
  const shots = useMemo(() => photos.slice(0, 12), [photos])

  if (!shots.length) return null

  return (
    <div className="royal-photo-ring" ref={host}>
      <div
        className="royal-photo-ring__stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="group"
        aria-roledescription="3D photo carousel"
        aria-label="Photo memories. Drag to spin, click Open to enlarge."
      >
        {visible && (
          <Canvas
            frameloop={visible ? 'always' : 'never'}
            dpr={[1, Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio : 1)]}
            camera={{ position: [0, 0.15, 6.2], fov: 36 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.ACESFilmicToneMapping
              gl.toneMappingExposure = 1.08
            }}
          >
            <Scene photos={shots} focus={focus} setFocus={setFocus} rotation={rotation} dragging={dragging} setRotation={setRotation} />
          </Canvas>
        )}
      </div>

      <div className="royal-photo-ring__bar">
        <button type="button" className="royal-photo-ring__nav" aria-label="Previous photo" onClick={() => setFocus((i) => (i - 1 + shots.length) % shots.length)}>
          ‹
        </button>
        <button type="button" className="royal-photo-ring__open" onClick={() => setLightbox(true)}>
          Open · {shot?.alt || `Photo ${focus + 1}`}
        </button>
        <button type="button" className="royal-photo-ring__nav" aria-label="Next photo" onClick={() => setFocus((i) => (i + 1) % shots.length)}>
          ›
        </button>
      </div>
      <p className="royal-photo-ring__hint">Drag to spin · scroll while pinned turns the ring</p>

      {lightbox && shot && (
        <div className="royal-photo-lightbox" role="dialog" aria-modal="true" aria-label={shot.alt} onClick={() => setLightbox(false)}>
          <button type="button" className="royal-photo-lightbox__close" aria-label="Close" onClick={() => setLightbox(false)}>
            ×
          </button>
          <img
            src={shot.src}
            srcSet={shot.srcSet}
            alt={shot.alt}
            onClick={(e) => e.stopPropagation()}
            decoding="async"
          />
        </div>
      )}
    </div>
  )
}

export default PhotoRing3D
