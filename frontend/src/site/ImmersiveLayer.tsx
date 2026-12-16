import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from './motion'
import './immersive.css'

const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches

let preloaderShown = false

/** First-visit curtain: waits for fonts and above-the-fold images, then lifts. Once per session. */
function Preloader() {
  const [stage, setStage] = useState<'hidden' | 'loading' | 'leaving'>(() => {
    if (preloaderShown || typeof window === 'undefined' || sessionStorage.getItem('wb_intro')) return 'hidden'
    return 'loading'
  })
  const bar = useRef<HTMLSpanElement>(null)
  const count = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (stage !== 'loading') return
    preloaderShown = true
    sessionStorage.setItem('wb_intro', '1')
    document.documentElement.classList.add('is-preloading')
    const reduced = prefersReducedMotion()
    const started = performance.now()
    const minMs = reduced ? 200 : 1100
    const maxMs = 3200
    let shown = 0
    let raf = 0
    let done = false

    const ready = () => {
      const imgs = [...document.images].filter((img) => {
        const r = img.getBoundingClientRect()
        return r.top < window.innerHeight && r.bottom > 0
      })
      const loaded = imgs.filter((img) => img.complete).length
      const fonts = document.fonts?.status === 'loaded' ? 1 : 0
      return imgs.length ? (loaded / imgs.length) * 0.75 + fonts * 0.25 : fonts * 0.6 + 0.4
    }

    const tick = (now: number) => {
      const elapsed = now - started
      const target = Math.min(ready(), elapsed < minMs ? elapsed / minMs : 1)
      shown += (Math.max(target, elapsed > maxMs ? 1 : 0) - shown) * 0.12
      if (bar.current) bar.current.style.transform = `scaleX(${shown.toFixed(4)})`
      if (count.current) count.current.textContent = String(Math.round(shown * 100)).padStart(2, '0')
      if (!done && shown > 0.985 && elapsed >= minMs) {
        done = true
        setStage('leaving')
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [stage])

  useEffect(() => {
    if (stage !== 'leaving') return
    const t = window.setTimeout(
      () => {
        document.documentElement.classList.remove('is-preloading')
        setStage('hidden')
      },
      prefersReducedMotion() ? 250 : 1100,
    )
    return () => window.clearTimeout(t)
  }, [stage])

  if (stage === 'hidden') return null

  return (
    <div className={`preloader${stage === 'leaving' ? ' is-leaving' : ''}`} role="status" aria-label="Loading Wedding Bonanza">
      <div className="preloader__inner">
        <span className="preloader__mark">Wedding Bonanza</span>
        <span className="preloader__line" aria-hidden="true">
          <span ref={bar} />
        </span>
        <span className="preloader__count" aria-hidden="true">
          <span ref={count}>00</span>
        </span>
      </div>
    </div>
  )
}

/** A soft gold ring that trails the pointer and swells over anything clickable. */
function Cursor() {
  const ring = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)
  const [enabled] = useState(() => typeof window !== 'undefined' && finePointer() && !prefersReducedMotion())

  useEffect(() => {
    if (!enabled) return
    const r = ring.current
    const d = dot.current
    if (!r || !d) return
    let x = -100
    let y = -100
    let rx = x
    let ry = y
    let raf = 0
    let visible = false

    const loop = () => {
      rx += (x - rx) * 0.2
      ry += (y - ry) * 0.2
      r.style.translate = `${rx}px ${ry}px`
      d.style.translate = `${x}px ${y}px`
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.1 ? requestAnimationFrame(loop) : 0
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      x = e.clientX
      y = e.clientY
      if (!visible) {
        visible = true
        rx = x
        ry = y
        r.classList.add('is-visible')
        d.classList.add('is-visible')
      }
      const target = (e.target as Element | null)?.closest?.('a, button, [role="tab"], summary, label.opt, [data-cursor]')
      r.classList.toggle('is-hover', !!target)
      const label = target?.getAttribute('data-cursor') || ''
      r.dataset.label = label
      r.classList.toggle('has-label', !!label)
      if (!raf) raf = requestAnimationFrame(loop)
    }
    const onLeave = () => {
      visible = false
      r.classList.remove('is-visible')
      d.classList.remove('is-visible')
    }
    const onDown = () => r.classList.add('is-down')
    const onUp = () => r.classList.remove('is-down')

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
    }
  }, [enabled])

  if (!enabled) return null
  return (
    <>
      <div ref={ring} className="cursor-ring" aria-hidden="true" />
      <div ref={dot} className="cursor-dot" aria-hidden="true" />
    </>
  )
}

/** Elements marked data-magnetic lean toward the pointer and spring back when it leaves. */
function useMagnetic() {
  useEffect(() => {
    if (!finePointer() || prefersReducedMotion()) return
    const state = new Map<HTMLElement, { x: number; y: number; tx: number; ty: number }>()
    let raf = 0
    let current: HTMLElement | null = null

    const loop = () => {
      let moving = false
      state.forEach((s, el) => {
        s.x += (s.tx - s.x) * 0.16
        s.y += (s.ty - s.y) * 0.16
        el.style.translate = `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`
        if (Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) > 0.05) moving = true
        else if (s.tx === 0 && s.ty === 0) {
          el.style.translate = ''
          state.delete(el)
        }
      })
      raf = moving ? requestAnimationFrame(loop) : 0
    }
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop)
    }
    const release = (el: HTMLElement) => {
      const s = state.get(el)
      if (s) {
        s.tx = 0
        s.ty = 0
      }
    }
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-magnetic]') || null
      if (current && current !== el) release(current)
      current = el
      if (el) {
        const r = el.getBoundingClientRect()
        const dx = e.clientX - (r.left + r.width / 2)
        const dy = e.clientY - (r.top + r.height / 2)
        const s = state.get(el) || { x: 0, y: 0, tx: 0, ty: 0 }
        s.tx = Math.max(-10, Math.min(10, dx * 0.22))
        s.ty = Math.max(-8, Math.min(8, dy * 0.3))
        state.set(el, s)
      }
      kick()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
      state.forEach((_, el) => (el.style.translate = ''))
    }
  }, [])
}

export function ImmersiveLayer() {
  useMagnetic()
  return (
    <>
      <Preloader />
      <Cursor />
    </>
  )
}
