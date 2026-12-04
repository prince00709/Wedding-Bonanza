import { useMemo, useRef, useState } from 'react'

type Shot = { id: string | number; src: string; alt: string }

export function PhotoCarousel({ photos }: { photos: Shot[] }) {
  const [index, setIndex] = useState(0)
  const startX = useRef(0)
  const items = useMemo(() => (photos.length ? photos : []), [photos])
  const n = items.length || 1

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

  return (
    <div className="royal-carousel">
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
              className="royal-carousel__card"
              style={{
                transform: `translate(-50%, -50%) rotateY(${offset * 38}deg) translateZ(${abs === 0 ? 180 : 120}px) scale(${abs === 0 ? 1 : 0.82})`,
                opacity: abs > 2 ? 0 : 1 - abs * 0.22,
                zIndex: 10 - abs,
                pointerEvents: abs === 0 ? 'auto' : 'none',
              }}
              onClick={() => setIndex(i)}
              aria-label={photo.alt}
            >
              <img src={photo.src} alt={photo.alt} draggable={false} />
            </button>
          )
        })}
      </div>
      <div className="royal-carousel__controls">
        <button type="button" aria-label="Previous" onClick={() => setIndex((i) => (i - 1 + n) % n)}>
          ‹
        </button>
        <span>Drag to spin · tap a photo</span>
        <button type="button" aria-label="Next" onClick={() => setIndex((i) => (i + 1) % n)}>
          ›
        </button>
      </div>
    </div>
  )
}
