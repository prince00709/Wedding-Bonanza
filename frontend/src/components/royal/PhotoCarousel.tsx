import { useEffect, useMemo, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../site/motion'

export type Shot = { id: string | number; src: string; srcSet?: string; alt: string }

/** CSS 3D ring fallback — deeper Z, keyboard, flat strip under reduced motion. */
export function PhotoCarousel({ photos }: { photos: Shot[] }) {
  const [index, setIndex] = useState(0)
  const startX = useRef(0)
  const items = useMemo(() => (photos.length ? photos : []), [photos])
  const n = items.length || 1
  const reduced = prefersReducedMotion()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % n)
      if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + n) % n)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [n])

  const onPointerDown = (e: React.PointerEvent) => {
    startX.current = e.clientX
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const onPointerUp = (e: React.PointerEvent) => {
    const dx = e.clientX - startX.current
    if (Math.abs(dx) < 40) return
    setIndex((i) => (dx < 0 ? (i + 1) % n : (i - 1 + n) % n))
  }

  if (!items.length) return null

  if (reduced) {
    return (
      <div className="royal-carousel royal-carousel--flat">
        <ul className="royal-carousel__strip">
          {items.map((photo) => (
            <li key={photo.id}>
              <img src={photo.src} srcSet={photo.srcSet} alt={photo.alt} loading="lazy" decoding="async" />
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div className="royal-carousel royal-carousel--deep">
      <div
        className="royal-carousel__stage"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        role="presentation"
      >
        {items.map((photo, i) => {
          let offset = i - index
          if (offset > n / 2) offset -= n
          if (offset < -n / 2) offset += n
          const abs = Math.abs(offset)
          return (
            <button
              key={photo.id}
              type="button"
              className={`royal-carousel__card${abs === 0 ? ' is-center' : ''}`}
              style={{
                transform: `translate(-50%, -50%) rotateY(${offset * 42}deg) translateZ(${abs === 0 ? 220 : 150}px) scale(${abs === 0 ? 1 : 0.78})`,
                opacity: abs > 2 ? 0 : 1 - abs * 0.28,
                zIndex: 10 - abs,
                pointerEvents: abs === 0 ? 'auto' : 'none',
              }}
              onClick={() => setIndex(i)}
              aria-label={photo.alt}
              aria-current={abs === 0 ? 'true' : undefined}
            >
              <img src={photo.src} srcSet={photo.srcSet} alt={photo.alt} draggable={false} loading="lazy" decoding="async" />
            </button>
          )
        })}
      </div>
      <div className="royal-carousel__controls">
        <button type="button" aria-label="Previous" onClick={() => setIndex((i) => (i - 1 + n) % n)}>
          ‹
        </button>
        <span>Drag to spin · arrow keys</span>
        <button type="button" aria-label="Next" onClick={() => setIndex((i) => (i + 1) % n)}>
          ›
        </button>
      </div>
    </div>
  )
}
