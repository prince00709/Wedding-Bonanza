import { useRef } from 'react'
import { prefersReducedMotion } from '../../site/motion'
import { PhotoCarousel } from './PhotoCarousel'
import { PhotoReel } from './PhotoReel'
import { scrollToPinnedStep, usePinnedSteps } from './usePinnedSteps'
import type { PhotoShot } from './PhotoRing3D'

/** Royal gallery: one photograph per scroll stop. Flat strip when motion is reduced. */
export function PhotoMemories({ photos, cinematic }: { photos: PhotoShot[]; cinematic: boolean }) {
  const hostRef = useRef<HTMLElement | null>(null)
  const stepped = cinematic && !prefersReducedMotion() && photos.length > 1
  const index = usePinnedSteps(hostRef, photos.length, stepped)

  if (!photos.length) return null

  if (!stepped) {
    return <PhotoCarousel photos={photos} />
  }

  return (
    <div
      className="royal-photo-memories"
      ref={(node) => {
        hostRef.current = node?.closest('section') ?? null
      }}
    >
      <PhotoReel
        photos={photos}
        index={index}
        onStep={(next) => scrollToPinnedStep(hostRef.current, next, photos.length)}
      />
    </div>
  )
}
