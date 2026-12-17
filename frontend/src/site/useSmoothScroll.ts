import { useEffect } from 'react'
import Lenis from 'lenis'
import { ensureGsap, prefersReducedMotion } from './motion'

let active: Lenis | null = null

export function getLenis(): Lenis | null {
  return active
}

/** Guest themes (Royal) register their own Lenis so the section pager can drive it. */
export function setActiveLenis(lenis: Lenis | null) {
  active = lenis
}

/** Scrolls through Lenis when it is running so ScrollTrigger scrubs stay smooth. */
export function scrollToY(y: number, duration = 1.6) {
  if (active) {
    active.scrollTo(y, { duration })
    return
  }
  window.scrollTo({ top: y, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

/** Lenis smooth scroll synced to the GSAP ticker so ScrollTrigger scrubs stay in step. */
export function useSmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return
    const { gsap, ScrollTrigger } = ensureGsap()

    // Lenis only exists when the site's own motion preference allows it, so Lenis must not re-apply the OS setting.
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true, wheelMultiplier: 0.9, respectReducedMotion: false })
    active = lenis
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)

    return () => {
      gsap.ticker.remove(tick)
      lenis.destroy()
      if (active === lenis) active = null
    }
  }, [])
}
