import { useEffect, type RefObject } from 'react'
import { EASE, ensureGsap, prefersReducedMotion } from './motion'

/*
 * Declarative scroll reveals, so every marketing page moves with the same vocabulary as Home:
 *   data-reveal            content rises into place
 *   data-reveal="lines"    `.line-mask > span` lines slide up out of their masks
 *   data-reveal="stagger"  direct children rise one after another, gaps shrinking
 *   data-reveal="image"    the frame opens from a soft inset while the photo settles from a zoom
 *   data-parallax="0.12"   drifts against the scroll by that fraction of its height
 * Each reveal plays once; parallax is scrubbed.
 */
export function useReveals(root: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = root.current
    if (!el || prefersReducedMotion()) return
    const { gsap } = ensureGsap()
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-reveal]', el).forEach((node) => {
        const kind = node.dataset.reveal || 'rise'
        const delay = Number(node.dataset.revealDelay || 0)
        const trigger = { trigger: node, start: 'top 86%', once: true }
        if (kind === 'lines') {
          gsap.from(node.querySelectorAll('.line-mask > span'), { yPercent: 112, duration: 1.15, stagger: 0.09, ease: EASE.out, delay, scrollTrigger: trigger })
        } else if (kind === 'stagger') {
          const kids = Array.from(node.children)
          gsap.from(kids, {
            opacity: 0,
            y: 46,
            duration: 1,
            ease: EASE.out,
            delay,
            stagger: { each: 0.11, ease: 'power1.in' },
            scrollTrigger: trigger,
          })
        } else if (kind === 'image') {
          const img = node.querySelector('img')
          gsap.fromTo(node, { clipPath: 'inset(14% 10% 14% 10% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1.5, ease: EASE.inOut, delay, scrollTrigger: trigger })
          if (img) gsap.fromTo(img, { scale: 1.3 }, { scale: 1, duration: 1.8, ease: EASE.out, delay, scrollTrigger: trigger })
        } else {
          gsap.from(node, { opacity: 0, y: 40, duration: 1.1, ease: EASE.out, delay, scrollTrigger: trigger })
        }
      })
      gsap.utils.toArray<HTMLElement>('[data-parallax]', el).forEach((node) => {
        const amount = Number(node.dataset.parallax || 0.1) * 100
        gsap.fromTo(
          node,
          { yPercent: -amount },
          { yPercent: amount, ease: 'none', scrollTrigger: { trigger: node.parentElement || node, start: 'top bottom', end: 'bottom top', scrub: true } },
        )
      })
    }, el)
    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
