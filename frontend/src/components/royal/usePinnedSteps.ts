import { useEffect, useState, type RefObject } from 'react'
import { ensureGsap, prefersReducedMotion } from '../../site/motion'
import { getLenis } from '../../site/useSmoothScroll'

/** One scroll stop per item, then the next stop leaves the section. */
export function usePinnedSteps(ref: RefObject<HTMLElement | null>, count: number, active: boolean) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el || !active || count < 2 || prefersReducedMotion()) return
    const { ScrollTrigger } = ensureGsap()
    let last = 0
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: () => `+=${Math.round((count - 1) * window.innerHeight)}`,
      pin: true,
      pinSpacing: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const next = Math.min(count - 1, Math.max(0, Math.round(self.progress * (count - 1))))
        if (next === last) return
        last = next
        setIndex(next)
      },
    })
    const refresh = window.setTimeout(() => ScrollTrigger.refresh(), 160)
    return () => {
      window.clearTimeout(refresh)
      st.kill()
    }
  }, [ref, count, active])

  return index
}

export function scrollToPinnedStep(el: HTMLElement | null, index: number, count: number) {
  if (!el || count < 1) return
  const box = el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el
  const top = box.getBoundingClientRect().top + window.scrollY
  const travel = Math.max(0, box.offsetHeight - window.innerHeight)
  const y = top + (count <= 1 ? 0 : index / (count - 1)) * travel
  const lenis = getLenis()
  if (lenis) lenis.scrollTo(y, { duration: 0.85, lock: true, force: true })
  else window.scrollTo({ top: y, behavior: 'smooth' })
}

export function stepList(count: number) {
  if (count < 2) return undefined
  return Array.from({ length: count }, (_, i) => (i / (count - 1)).toFixed(4)).join(',')
}
