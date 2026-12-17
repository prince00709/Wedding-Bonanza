import { useLayoutEffect, type RefObject } from 'react'
import { EASE, ensureGsap, prefersReducedMotion } from './motion'

type RevealOptions = {
  /** Settle with a small overshoot instead of a plain ease-out. */
  bounce?: boolean
  /** Replay each time the content scrolls back into view from below. */
  replay?: boolean
}

/*
 * Declarative scroll reveals, so every marketing page moves with the same vocabulary as Home:
 *   data-reveal            content rises into place
 *   data-reveal="lines"    `.line-mask > span` lines slide up out of their masks
 *   data-reveal="stagger"  direct children rise one after another, gaps shrinking
 *   data-reveal="image"    the frame opens from a soft inset while the photo settles from a zoom
 *   data-parallax="0.12"   drifts against the scroll by that fraction of its height
 * Reveals play once unless `replay` is set; parallax is scrubbed.
 */
export function useReveals(root: RefObject<HTMLElement | null>, deps: unknown[] = [], options: RevealOptions = {}) {
  const { bounce = false, replay = false } = options
  // Layout effect: hide-and-reveal is set before first paint, so content never flashes in then out.
  useLayoutEffect(() => {
    const el = root.current
    if (!el || prefersReducedMotion()) return
    const { gsap, ScrollTrigger } = ensureGsap()
    // A liquid drop: arrives stretched, squashes, then wobbles to rest on an elastic spring.
    const drop = (targets: Element[] | Element, delay: number, trigger: object, each = 0) => {
      const tl = gsap.timeline({ delay, scrollTrigger: trigger })
      tl.from(targets, { opacity: 0, duration: 0.45, ease: 'power2.out', stagger: each }, 0)
        .from(targets, { y: 90, duration: 1.7, ease: 'elastic.out(1.05, 0.42)', stagger: each }, 0)
        .from(targets, { scaleX: 0.88, scaleY: 1.16, transformOrigin: '50% 100%', duration: 1.5, ease: 'elastic.out(1.2, 0.32)', stagger: each }, 0)
    }
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-reveal]', el).forEach((node) => {
        const kind = node.dataset.reveal || 'rise'
        const delay = Number(node.dataset.revealDelay || 0)
        // Content already on the first screen (e.g. low in a full-height hero) plays on load.
        const onFirstScreen = node.getBoundingClientRect().top + window.scrollY < window.innerHeight
        const trigger = replay
          ? { trigger: node, start: onFirstScreen ? 'top bottom' : 'top 80%', end: 'bottom 20%', toggleActions: 'restart none restart none' }
          : { trigger: node, start: onFirstScreen ? 'top bottom' : 'top 86%', once: true }
        if (kind === 'lines' && bounce) {
          const lines = node.querySelectorAll('.line-mask > span')
          gsap
            .timeline({ delay, scrollTrigger: trigger })
            .from(lines, { yPercent: 115, duration: 1.6, stagger: 0.1, ease: 'elastic.out(1, 0.5)' }, 0)
            .from(lines, { skewY: 7, transformOrigin: '0% 100%', duration: 1.4, stagger: 0.1, ease: 'elastic.out(1.1, 0.35)' }, 0)
        } else if (kind === 'lines') {
          gsap.from(node.querySelectorAll('.line-mask > span'), { yPercent: 112, duration: 1.15, stagger: 0.09, ease: EASE.out, delay, scrollTrigger: trigger })
        } else if (kind === 'stagger' && bounce) {
          drop(Array.from(node.children), delay, trigger, 0.07)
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
        } else if (bounce) {
          drop(node, delay, trigger)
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
    // Content that arrives later (fetched lists, images) moves everything below it; re-measure triggers.
    // Pins created later (e.g. a pinned film above) add scroll length these triggers must account for,
    // so re-sort by position before refreshing.
    let raf = 0
    let lastH = -1
    const remeasure = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        ScrollTrigger.sort()
        ScrollTrigger.refresh()
      })
    }
    const ro = new ResizeObserver(() => {
      if (Math.abs(el.offsetHeight - lastH) < 2) return
      lastH = el.offsetHeight
      remeasure()
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
      ctx.revert()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, bounce, replay])
}
