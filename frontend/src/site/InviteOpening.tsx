import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
  type RefObject,
} from 'react'
import { InviteCardFront } from './InviteCard'
import type { SampleInvite } from './siteData'
import { ensureGsap, prefersReducedMotion } from './motion'
import { scrollToY } from './useSmoothScroll'
import './invite-opening.css'

export type OpeningState = 'closed' | 'opening' | 'open'

export interface InviteOpeningHandle {
  open: () => void
  close: () => void
  skip: () => void
}

interface InviteOpeningProps {
  sample: SampleInvite
  /** `tap` plays on tap/click/keyboard/swipe; `scrub` ties the sequence to the scroll position of `scrubTrigger`. */
  mode: 'tap' | 'scrub'
  scrubTrigger?: RefObject<HTMLElement | null>
  onStateChange?: (state: OpeningState) => void
  className?: string
  ref?: Ref<InviteOpeningHandle>
}

type Gsap = ReturnType<typeof ensureGsap>['gsap']
type Timeline = ReturnType<Gsap['timeline']>
type Trigger = ReturnType<ReturnType<typeof ensureGsap>['ScrollTrigger']['create']>

function vars(sample: SampleInvite): CSSProperties {
  return {
    ['--card-paper' as string]: sample.paper,
    ['--card-ink' as string]: sample.ink,
    ['--card-accent' as string]: sample.accent,
  }
}

function Cover({ sample }: { sample: SampleInvite }) {
  return (
    <div className="iox-cover">
      <span className="iox-cover__frame" />
      <p className="iox-cover__over">The wedding of</p>
      <p className="iox-cover__names">
        {sample.partnerA}
        <span>&amp;</span>
        {sample.partnerB}
      </p>
      <span className="iox-cover__band">
        <span className="iox-cover__medallion">
          {sample.partnerA[0]}
          {sample.partnerB[0]}
        </span>
      </span>
      <p className="iox-cover__date">{sample.dateLine}</p>
    </div>
  )
}

export function InviteOpening({ sample, mode, scrubTrigger, onStateChange, className, ref }: InviteOpeningProps) {
  const stage = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const pocket = useRef<HTMLDivElement>(null)
  const flap = useRef<HTMLDivElement>(null)
  const seal = useRef<HTMLDivElement>(null)
  const sealL = useRef<HTMLSpanElement>(null)
  const sealR = useRef<HTMLSpanElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const shadow = useRef<HTMLDivElement>(null)
  const doorL = useRef<HTMLDivElement>(null)
  const doorR = useRef<HTMLDivElement>(null)

  const tl = useRef<Timeline | null>(null)
  const trigger = useRef<Trigger | null>(null)
  const reduced = useRef(false)
  const [state, setState] = useState<OpeningState>('closed')
  const stateRef = useRef<OpeningState>('closed')

  const report = useCallback(
    (next: OpeningState) => {
      if (stateRef.current === next) return
      stateRef.current = next
      setState(next)
      onStateChange?.(next)
    },
    [onStateChange],
  )

  /** Geometry is measured from the stage so the paper keeps real proportions at every size. */
  const build = useCallback(() => {
    const el = stage.current
    if (!el) return
    const { gsap, ScrollTrigger } = ensureGsap()
    const progress = tl.current?.progress() ?? 0
    trigger.current?.kill()
    trigger.current = null
    tl.current?.kill()

    const W = el.clientWidth
    const H = el.clientHeight
    const envW = Math.min(W * 0.84, (H * 0.5) / 0.66)
    const envH = envW * 0.66
    const cardW = Math.min(envH * 0.86, (envW * 0.92) / 1.4)
    const cardH = cardW * 1.4
    const sPresent = Math.min((H * 0.84) / cardH, (W * 0.7) / cardW, 2)
    const sOpen = Math.min((W * 0.94) / (2 * cardW), (H * 0.84) / cardH, 2)
    const envY = H * 0.06
    const sink = H * 0.2
    // The card is laid out at its open size and scaled down while closed, so the open card renders 1:1 and stays sharp.
    const k = sOpen

    el.style.setProperty('--env-w', `${envW}px`)
    el.style.setProperty('--env-h', `${envH}px`)
    el.style.setProperty('--card-w', `${cardW * k}px`)
    el.style.setProperty('--card-h', `${cardH * k}px`)

    const envParts = [back.current, pocket.current, flap.current, seal.current]
    gsap.set(envParts, { y: envY, opacity: 1 })
    gsap.set(flap.current, { rotationX: 0, zIndex: 4, transformOrigin: '50% 0%', transformPerspective: 1400 })
    gsap.set(seal.current, { scale: 1 })
    gsap.set([sealL.current, sealR.current], { xPercent: 0, yPercent: 0, rotation: 0, opacity: 1 })
    gsap.set(card.current, { y: envY, rotation: -90, scale: 1 / k, zIndex: 2 })
    gsap.set(shadow.current, { opacity: 0, scaleX: 0.5 })
    gsap.set(doorL.current, { rotationY: 0, transformOrigin: '0% 50%', transformPerspective: 2000 })
    gsap.set(doorR.current, { rotationY: 0, transformOrigin: '100% 50%', transformPerspective: 2000 })

    const t = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } })
    t.to(seal.current, { scale: 0.9, duration: 0.14, ease: 'power2.out' }, 0)
      .to(sealL.current, { xPercent: -45, yPercent: 70, rotation: -34, opacity: 0, duration: 0.55, ease: 'power2.in' }, 0.14)
      .to(sealR.current, { xPercent: 45, yPercent: 80, rotation: 30, opacity: 0, duration: 0.55, ease: 'power2.in' }, 0.14)
      .to(flap.current, { rotationX: 180, duration: 0.85 }, 0.4)
      .set(flap.current, { zIndex: 1 }, 0.82)
      .to(envParts, { y: envY + sink, duration: 1.05 }, 1.15)
      .to(card.current, { y: envY + sink - (envH / 2 + cardW / 2 + H * 0.02), duration: 1.05 }, 1.15)
      .set(card.current, { zIndex: 6 }, 2.2)
      .to(card.current, { y: 0, rotation: 0, scale: sPresent / k, duration: 1.1, ease: 'power3.out' }, 2.2)
      .to(envParts, { y: H * 0.5 + envH * 0.25, duration: 1.1, ease: 'power2.in' }, 2.2)
      .to(envParts, { opacity: 0, duration: 0.6, ease: 'power1.in' }, 2.7)
      .to(shadow.current, { opacity: 1, duration: 0.9 }, 2.4)
      .to(card.current, { scale: 1, duration: 1.2, ease: 'power3.inOut' }, 3.3)
      .to(doorL.current, { rotationY: -180, duration: 1.3, ease: 'power3.inOut' }, 3.35)
      .to(doorR.current, { rotationY: 180, duration: 1.3, ease: 'power3.inOut' }, 3.45)
      .to(shadow.current, { scaleX: 1, duration: 1.2, ease: 'power3.inOut' }, 3.35)
      // Fully open, the doors lie flat: drop the perspective so the panels are not resampled through a 3D matrix.
      .set([doorL.current, doorR.current], { transformPerspective: 0 }, 4.75)

    tl.current = t

    if (mode === 'scrub' && !reduced.current && !scrubTrigger?.current) {
      requestAnimationFrame(() => build())
      return
    }

    if (mode === 'scrub' && scrubTrigger?.current && !reduced.current) {
      trigger.current = ScrollTrigger.create({
        trigger: scrubTrigger.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.9,
        animation: t,
        onUpdate: (self) => report(self.progress > 0.985 ? 'open' : self.progress > 0.01 ? 'opening' : 'closed'),
      })
      return
    }

    t.eventCallback('onComplete', () => report('open'))
    t.eventCallback('onReverseComplete', () => report('closed'))
    if (reduced.current && mode === 'scrub') {
      t.progress(1)
      report('open')
      return
    }
    t.progress(progress)
  }, [mode, scrubTrigger, report])

  useLayoutEffect(() => {
    reduced.current = prefersReducedMotion()
    build()
    const el = stage.current
    if (!el) return
    let raf = 0
    let lastW = el.clientWidth
    let lastH = el.clientHeight
    const ro = new ResizeObserver(() => {
      if (Math.abs(el.clientWidth - lastW) < 2 && Math.abs(el.clientHeight - lastH) < 2) return
      lastW = el.clientWidth
      lastH = el.clientHeight
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(build)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
      trigger.current?.kill()
      tl.current?.kill()
    }
  }, [build])

  const open = useCallback(() => {
    const t = tl.current
    if (!t) return
    if (trigger.current) {
      scrollToY(trigger.current.end - 2, 2.4)
      return
    }
    if (reduced.current) {
      t.progress(1)
      report('open')
      return
    }
    if (stateRef.current === 'opening') {
      t.timeScale(3)
      return
    }
    if (stateRef.current === 'open') return
    navigator.vibrate?.(12)
    report('opening')
    t.timeScale(1).play()
  }, [report])

  const close = useCallback(() => {
    const t = tl.current
    if (!t || trigger.current) return
    if (reduced.current) {
      t.progress(0)
      report('closed')
      return
    }
    report('opening')
    t.timeScale(1.8).reverse()
  }, [report])

  const skip = useCallback(() => {
    const t = tl.current
    if (!t || trigger.current) return
    t.progress(1).pause()
    report('open')
  }, [report])

  useImperativeHandle(ref, () => ({ open, close, skip }), [open, close, skip])

  useEffect(() => {
    if (state !== 'open' || !scene.current) return
    const { gsap } = ensureGsap()
    gsap.to(scene.current, { rotationX: 0, rotationY: 0, duration: 0.8, ease: 'power3.out', overwrite: 'auto' })
  }, [state])

  // Pointer light and tilt: the key light follows the pointer, the scene leans a few degrees toward it.
  useEffect(() => {
    const el = stage.current
    if (!el || reduced.current || !window.matchMedia('(pointer: fine)').matches) return
    const { gsap } = ensureGsap()
    const rx = gsap.quickTo(scene.current, 'rotationX', { duration: 0.9, ease: 'power3.out' })
    const ry = gsap.quickTo(scene.current, 'rotationY', { duration: 0.9, ease: 'power3.out' })
    gsap.set(scene.current, { transformPerspective: 1800 })
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      const y = (e.clientY - r.top) / r.height
      el.style.setProperty('--lx', x.toFixed(3))
      el.style.setProperty('--ly', y.toFixed(3))
      // An open card holds still so its text reads crisply; the light still follows the pointer.
      const still = stateRef.current === 'open'
      ry(still ? 0 : (x - 0.5) * 7)
      rx(still ? 0 : (0.5 - y) * 5)
    }
    const onLeave = () => {
      rx(0)
      ry(0)
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  // Swipe up on the envelope opens it, like lifting the flap.
  const swipeFrom = useRef<number | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    if (mode !== 'tap' || (e.target as HTMLElement).closest('button')) return
    swipeFrom.current = e.clientY
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const from = swipeFrom.current
    swipeFrom.current = null
    if (from === null || stateRef.current === 'open') return
    if (from - e.clientY > 36 || Math.abs(from - e.clientY) < 8) open()
  }

  const prompt = mode === 'scrub' ? 'Scroll or tap to open' : 'Tap to open'

  return (
    <div
      ref={stage}
      className={`iox is-${state}${className ? ` ${className}` : ''}`}
      style={vars(sample)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      <div ref={scene} className="iox__scene" aria-hidden>
        <div ref={back} className="iox__part iox__back" />
        <div ref={card} className="iox-card">
          <div ref={shadow} className="iox-card__shadow" />
          <div className="iox-card__inside">
            <InviteCardFront sample={sample} priority />
          </div>
          <div ref={doorL} className="iox-door iox-door--l">
            <div className="iox-face iox-face--front">
              <Cover sample={sample} />
            </div>
            <div className="iox-face iox-face--back">
              <div className="iox-panel">
                <p className="iox-panel__label">The celebrations</p>
                <ul className="iox-panel__events">
                  {sample.events.map((ev) => (
                    <li key={ev.name}>
                      <span>{ev.name}</span>
                      <em>{ev.time}</em>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          <div ref={doorR} className="iox-door iox-door--r">
            <div className="iox-face iox-face--front">
              <Cover sample={sample} />
            </div>
            <div className="iox-face iox-face--back">
              <div className="iox-panel">
                <p className="iox-panel__label">Where</p>
                <p className="iox-panel__place">{sample.place}</p>
                <p className="iox-panel__date">{sample.dateLine}</p>
                <span className="iox-panel__rsvp">Joyfully accept</span>
                <p className="iox-panel__note">Kindly reply inside the invitation</p>
              </div>
            </div>
          </div>
        </div>
        <div ref={pocket} className="iox__part iox__pocket" />
        <div ref={flap} className="iox__part iox__flap">
          <div className="iox__flap-face" />
          <div className="iox__flap-liner" />
        </div>
        <div ref={seal} className="iox__seal">
          <span ref={sealL} className="iox__seal-half iox__seal-half--l">
            {sample.partnerA[0]}
            {sample.partnerB[0]}
          </span>
          <span ref={sealR} className="iox__seal-half iox__seal-half--r">
            {sample.partnerA[0]}
            {sample.partnerB[0]}
          </span>
        </div>
      </div>

      <button type="button" className="iox-prompt" onClick={open} tabIndex={state === 'closed' ? 0 : -1}>
        <span className="iox-prompt__dot" aria-hidden />
        {prompt}
        <span className="visually-hidden">
          {' '}
          the invitation from {sample.partnerA} and {sample.partnerB}
        </span>
      </button>
      <p className="visually-hidden" aria-live="polite">
        {state === 'open' ? `Invitation opened: ${sample.partnerA} and ${sample.partnerB}, ${sample.dateLine}, ${sample.place}.` : ''}
      </p>
    </div>
  )
}
