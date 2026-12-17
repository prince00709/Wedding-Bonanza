import { useState } from 'react'
import type { PhotoShot } from './PhotoRing3D'

const FALLBACK = [1, 2, 3, 4, 5, 6].map((n) => `/invitation/royal/gallery-${n}.webp`)

/** One real photograph at a time. Scroll changes which one is in front. */
export function PhotoReel({
  photos,
  index,
  onStep,
}: {
  photos: PhotoShot[]
  index: number
  onStep: (index: number) => void
}) {
  const [broken, setBroken] = useState<Record<string, boolean>>({})
  const n = photos.length
  const safe = (photo: PhotoShot, i: number) => (broken[String(photo.id)] || !photo.src ? FALLBACK[i % FALLBACK.length] : photo.src)

  if (!n) return null
  const current = Math.min(index, n - 1)

  return (
    <div className="royal-photo-reel">
      <div className="royal-photo-reel__frame">
        {photos.map((photo, i) => (
          <img
            key={photo.id}
            src={safe(photo, i)}
            alt={photo.alt}
            className={i === current ? 'is-on' : ''}
            decoding="async"
            draggable={false}
            onError={() => setBroken((prev) => ({ ...prev, [String(photo.id)]: true }))}
          />
        ))}
      </div>
      <div className="royal-photo-reel__bar">
        <button type="button" aria-label="Previous photo" onClick={() => onStep((current - 1 + n) % n)}>
          ‹
        </button>
        <p>
          {current + 1} of {n}
        </p>
        <button type="button" aria-label="Next photo" onClick={() => onStep((current + 1) % n)}>
          ›
        </button>
      </div>
    </div>
  )
}
