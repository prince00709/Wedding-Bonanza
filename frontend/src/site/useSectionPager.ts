import { useEffect } from 'react'
import { getLenis } from './useSmoothScroll'
import { ensureGsap, prefersReducedMotion } from './motion'

/*
 * One wheel gesture or paging key moves exactly one stop. Stops come from `[data-snap]` sections:
 * - a plain section is one stop at its top; a section taller than the screen is paged through;
 * - `data-snap-steps="0,0.25,…"` places stops at those fractions of a pinned section's scroll travel.
 * Touch keeps native momentum and only settles onto a nearby stop once it comes to rest.
 */

const GESTURE_GAP = 170
const MIN_DELTA = 10
const MERGE = 48

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function stops(): number[] {
  const vh = window.innerHeight
  const max = Math.max(0, document.documentElement.scrollHeight - vh)
  const points = [0, max]
  const { ScrollTrigger } = ensureGsap()
  document.querySelectorAll<HTMLElement>('[data-snap]').forEach((el) => {
    const box = el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el
    const top = box.getBoundingClientRect().top + window.scrollY
    const height = box.offsetHeight
    const steps = el.dataset.snapSteps
    if (steps) {
      const pin = ScrollTrigger.getAll().find((t) => t.trigger === el && t.vars.pin)
      const start = pin && pin.end > pin.start ? pin.start : top
      const span = pin && pin.end > pin.start ? pin.end - pin.start : Math.max(0, height - vh)
      steps.split(',').forEach((s) => points.push(start + Number(s) * span))
      return
    }
    points.push(top)
    // A section only a little taller than the screen is still one stop.
    // Taller sections page by a full screen so one scroll always reveals something new.
    if (height > vh * 1.35) {
      const last = top + height - vh
      for (let y = top + vh; y < last - vh * 0.35; y += vh) points.push(y)
      points.push(last)
    }
  })
  const sorted = points.map((p) => Math.round(Math.min(max, Math.max(0, p)))).sort((a, b) => a - b)
  return sorted.filter((p, i) => i === 0 || p - sorted[i - 1] > MERGE)
}

function ignoreTarget(target: EventTarget | null) {
  const el = target instanceof Element ? target : null
  if (!el) return false
  if (el.closest('input, textarea, select, [contenteditable="true"], [data-lenis-prevent], [role="dialog"]')) return true
  return false
}

function pageLocked() {
  const html = document.documentElement
  return html.classList.contains('is-preloading') || document.body.style.overflow === 'hidden'
}

export function useSectionPager(enabled = true) {
  useEffect(() => {
    if (!enabled || prefersReducedMotion()) return

    let busy = false
    let consumed = false
    let acc = 0
    let quiet = 0
    let release = 0
    let queued: 1 | -1 | 0 = 0

    const go = (dir: 1 | -1) => {
      const lenis = getLenis()
      if (!lenis) return false
      if (busy) {
        queued = dir
        return true
      }
      const from = lenis.targetScroll ?? window.scrollY
      const list = stops()
      const target = dir > 0 ? list.find((p) => p > from + 4) : [...list].reverse().find((p) => p < from - 4)
      if (target === undefined) return false
      const distance = Math.abs(target - from) / window.innerHeight
      const duration = Math.min(1.15, Math.max(0.62, 0.48 + distance * 0.35))
      busy = true
      let settled = false
      const done = () => {
        if (settled) return
        settled = true
        busy = false
        window.clearTimeout(release)
        const next = queued
        queued = 0
        if (next) go(next)
      }
      window.clearTimeout(release)
      release = window.setTimeout(done, duration * 1000 + 180)
      lenis.scrollTo(target, {
        duration,
        easing: easeInOut,
        lock: true,
        force: true,
        onComplete: done,
      })
      return true
    }

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || !getLenis() || pageLocked() || ignoreTarget(e.target)) return
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      e.preventDefault()
      e.stopPropagation()
      window.clearTimeout(quiet)
      quiet = window.setTimeout(() => {
        consumed = false
        acc = 0
      }, GESTURE_GAP)
      if (busy || consumed) return
      acc += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      if (Math.abs(acc) < MIN_DELTA) return
      consumed = true
      go(acc > 0 ? 1 : -1)
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !getLenis() || pageLocked()) return
      if (ignoreTarget(e.target) || (e.target instanceof Element && e.target.closest('button, a, [role="tab"]') && e.key === ' ')) return
      let dir: 1 | -1 | 0 = 0
      if (e.key === 'PageDown' || e.key === 'ArrowDown' || (e.key === ' ' && !e.shiftKey)) dir = 1
      if (e.key === 'PageUp' || e.key === 'ArrowUp' || (e.key === ' ' && e.shiftKey)) dir = -1
      if (!dir) return
      e.preventDefault()
      if (!busy) go(dir)
    }

    // Touch: let momentum finish, then settle onto a stop if one is close.
    let settling = false
    const onScrollEnd = () => {
      if (pageLocked() || settling || !window.matchMedia('(pointer: coarse)').matches) return
      const y = window.scrollY
      const list = stops()
      const nearest = list.reduce((best, p) => (Math.abs(p - y) < Math.abs(best - y) ? p : best), list[0])
      const gap = Math.abs(nearest - y)
      if (gap < 6 || gap > window.innerHeight * 0.3) return
      settling = true
      window.scrollTo({ top: nearest, behavior: 'smooth' })
      window.setTimeout(() => (settling = false), 700)
    }

    window.addEventListener('wheel', onWheel, { capture: true, passive: false })
    window.addEventListener('keydown', onKey)
    window.addEventListener('scrollend', onScrollEnd)
    return () => {
      window.removeEventListener('wheel', onWheel, { capture: true })
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scrollend', onScrollEnd)
      window.clearTimeout(quiet)
      window.clearTimeout(release)
    }
  }, [enabled])
}
