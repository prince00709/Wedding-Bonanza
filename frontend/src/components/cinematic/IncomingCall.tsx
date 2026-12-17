import { useEffect, useRef, useState, type CSSProperties } from 'react'
import gsap from 'gsap'
import { useInvitationStore } from '../../store/invitationStore'
import { useSceneStore } from '../../store/sceneStore'
import { FloatingFanush } from './FloatingFanush'

function SignalIcon() {
  return (
    <svg className="ios-signal" viewBox="0 0 18 12" aria-hidden>
      <rect x="0" y="8" width="3" height="4" rx="0.6" fill="currentColor" />
      <rect x="5" y="5.5" width="3" height="6.5" rx="0.6" fill="currentColor" />
      <rect x="10" y="3" width="3" height="9" rx="0.6" fill="currentColor" />
      <rect x="15" y="0.5" width="3" height="11.5" rx="0.6" fill="currentColor" />
    </svg>
  )
}

function WifiIcon() {
  return (
    <svg className="ios-wifi" viewBox="0 0 16 12" aria-hidden>
      <path
        d="M8 10.6a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3Zm0-3.2c1.35 0 2.58.5 3.52 1.32l-1.2 1.2A3.2 3.2 0 0 0 8 9.1c-.72 0-1.39.24-1.93.64L4.9 8.55A4.85 4.85 0 0 1 8 7.4Zm0-3.15c2.2 0 4.2.82 5.75 2.18l-1.18 1.18A6.55 6.55 0 0 0 8 5.85c-1.7 0-3.25.62-4.46 1.65L2.36 6.32A8.35 8.35 0 0 1 8 4.25Z"
        fill="currentColor"
      />
    </svg>
  )
}

function BatteryIcon() {
  return (
    <svg className="ios-battery" viewBox="0 0 27 13" aria-hidden>
      <rect
        x="0.6"
        y="0.6"
        width="22"
        height="11.8"
        rx="2.4"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
      <rect x="2.2" y="2.2" width="18" height="8.6" rx="1.4" fill="currentColor" />
      <path d="M24 4.2h1.2c.9 0 1.5.7 1.5 1.5v1.6c0 .8-.6 1.5-1.5 1.5H24V4.2Z" fill="currentColor" opacity="0.45" />
    </svg>
  )
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden>
      <circle cx="14" cy="14" r="10.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M14 8.2v6.1l4.2 2.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function MessageIcon() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden>
      <path
        d="M7.2 20.8 5 24.2c-.25.38.1.86.55.75l5.05-1.2A10.4 10.4 0 1 0 7.2 20.8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden>
      <path
        d="M9.1 5.8c.5-.5 1.35-.45 1.8.12l1.7 2.15c.4.5.35 1.2-.1 1.65l-1.15 1.15a.9.9 0 0 0-.15.98 10.4 10.4 0 0 0 4.95 4.95c.32.15.72.08.98-.15l1.15-1.15c.45-.45 1.15-.5 1.65-.1l2.15 1.7c.57.45.62 1.3.12 1.8l-1.2 1.2c-.55.55-1.3.82-2.08.7A15.2 15.2 0 0 1 6.2 8.98c-.12-.78.15-1.53.7-2.08l1.2-1.2Z"
        fill="currentColor"
      />
    </svg>
  )
}

function HeartIcon() {
  return (
    <svg className="call-heart" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 20.4s-7.2-4.45-9.35-8.3C.7 8.55 2.05 5.2 5.2 4.45c1.85-.45 3.7.35 4.85 1.8C11.2 4.8 13.05 4 14.9 4.45c3.15.75 4.5 4.1 2.55 7.65C19.2 15.95 12 20.4 12 20.4Z"
        fill="currentColor"
      />
    </svg>
  )
}

export function IncomingCall() {
  const invitation = useInvitationStore((s) => s.invitation)
  const setPhase = useSceneStore((s) => s.setPhase)
  const lockInteraction = useSceneStore((s) => s.lockInteraction)
  const unlockInteraction = useSceneStore((s) => s.unlockInteraction)
  const trackRef = useRef<HTMLDivElement>(null)
  const knobRef = useRef<HTMLButtonElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const answered = useRef(false)
  const drag = useRef<{ active: boolean; startX: number; origin: number }>({
    active: false,
    startX: 0,
    origin: 0,
  })
  const [time, setTime] = useState(() =>
    new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  )
  const [toast, setToast] = useState<string | null>(null)

  const bride =
    invitation?.couple?.bride_first_name ||
    invitation?.couple?.bride_full_name?.split(' ')[0] ||
    'Bride'
  const groom =
    invitation?.couple?.groom_first_name ||
    invitation?.couple?.groom_full_name?.split(' ')[0] ||
    'Groom'

  // Custom invitation covers override; otherwise use natively composed device masters
  const customCover =
    invitation?.cover_image || invitation?.couple?.bride_photo || null
  const art = customCover
    ? {
        mobile: customCover,
        tablet: customCover,
        laptop: customCover,
        desktop4k: customCover,
        desktop4kWide: customCover,
        desktop8k: customCover,
        desktop8kWide: customCover,
      }
    : {
        mobile: '/invitation/call-hero-mobile.webp',
        tablet: '/invitation/call-hero-tablet.webp',
        laptop: '/invitation/call-hero-laptop.webp',
        desktop4k: '/invitation/call-hero-desktop-4k.webp',
        desktop4kWide: '/invitation/call-hero-desktop-4k-wide.webp',
        desktop8k: '/invitation/call-hero-desktop-8k.webp',
        desktop8kWide: '/invitation/call-hero-desktop-8k-wide.webp',
      }

  useEffect(() => {
    const id = window.setInterval(() => {
      setTime(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))
    }, 30000)
    return () => clearInterval(id)
  }, [])

  const answer = () => {
    if (answered.current) return
    answered.current = true
    lockInteraction()

    const knob = knobRef.current
    const track = trackRef.current
    if (knob && track) {
      const max = track.clientWidth - knob.offsetWidth - 12
      gsap.to(knob, { x: max, duration: 0.25, ease: 'power2.out' })
    }

    const el = rootRef.current
    if (!el) {
      setPhase('INITIAL')
      unlockInteraction()
      return
    }

    el.classList.add('is-leaving')
    window.dispatchEvent(new Event('wb-royal-answer'))
    gsap.to(el, {
      opacity: 0,
      duration: 0.55,
      ease: 'power2.out',
      onComplete: () => {
        setPhase('INITIAL')
        unlockInteraction()
      },
    })
  }

  const showToast = (label: string) => {
    setToast(label)
    window.setTimeout(() => setToast(null), 1600)
  }

  useEffect(() => {
    const petals = rootRef.current?.querySelectorAll('.call-petal')
    if (!petals?.length) return
    const tweens = [...petals].map((petal, i) =>
      gsap.to(petal, {
        y: '115vh',
        x: gsap.utils.random(-50, 50),
        rotation: gsap.utils.random(-220, 220),
        duration: gsap.utils.random(7, 13),
        delay: i * 0.28,
        repeat: -1,
        ease: 'none',
      }),
    )
    return () => tweens.forEach((t) => t.kill())
  }, [])

  useEffect(() => {
    if (sessionStorage.getItem('wb_royal_mute') === '1') return
    let ctx: AudioContext | null = null
    let stop = false
    const ring = () => {
      if (stop || answered.current) return
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      ctx = new AC()
      const playTone = (delay: number) => {
        if (!ctx || stop) return
        const o = ctx.createOscillator()
        const g = ctx.createGain()
        o.type = 'sine'
        o.frequency.value = 784
        g.gain.setValueAtTime(0.0001, ctx.currentTime + delay)
        g.gain.exponentialRampToValueAtTime(0.04, ctx.currentTime + delay + 0.04)
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 0.35)
        o.connect(g)
        g.connect(ctx.destination)
        o.start(ctx.currentTime + delay)
        o.stop(ctx.currentTime + delay + 0.4)
      }
      playTone(0)
      playTone(0.45)
    }
    window.addEventListener('pointerdown', ring, { once: true })
    return () => {
      stop = true
      window.removeEventListener('pointerdown', ring)
      void ctx?.close()
    }
  }, [])

  useEffect(() => {
    const names = rootRef.current?.querySelector('.incoming-call__names')
    if (!names) return
    gsap.fromTo(
      names,
      { opacity: 0, y: 18, scale: 0.98 },
      { opacity: 1, y: 0, scale: 1, duration: 1.1, ease: 'power3.out', delay: 0.15 },
    )
  }, [])

  useEffect(() => {
    const knob = knobRef.current
    const track = trackRef.current
    if (!knob || !track) return

    const onDown = (e: PointerEvent) => {
      drag.current.active = true
      drag.current.startX = e.clientX
      drag.current.origin = gsap.getProperty(knob, 'x') as number
      knob.setPointerCapture(e.pointerId)
    }

    const onMove = (e: PointerEvent) => {
      if (!drag.current.active) return
      const max = track.clientWidth - knob.offsetWidth - 12
      const next = Math.min(max, Math.max(0, drag.current.origin + (e.clientX - drag.current.startX)))
      gsap.set(knob, { x: next })
      if (next > max * 0.62) answer()
    }

    const onUp = () => {
      if (!drag.current.active || answered.current) return
      drag.current.active = false
      gsap.to(knob, { x: 0, duration: 0.35, ease: 'power2.out' })
    }

    knob.addEventListener('pointerdown', onDown)
    knob.addEventListener('pointermove', onMove)
    knob.addEventListener('pointerup', onUp)
    knob.addEventListener('pointercancel', onUp)

    return () => {
      knob.removeEventListener('pointerdown', onDown)
      knob.removeEventListener('pointermove', onMove)
      knob.removeEventListener('pointerup', onUp)
      knob.removeEventListener('pointercancel', onUp)
    }
  }, [])

  return (
    <section className="incoming-call" ref={rootRef}>
      <div
        className="incoming-call__art"
        style={
          {
            '--call-art-mobile': `url(${art.mobile})`,
            '--call-art-tablet': `url(${art.tablet})`,
            '--call-art-laptop': `url(${art.laptop})`,
            '--call-art-4k': `url(${art.desktop4k})`,
            '--call-art-4k-wide': `url(${art.desktop4kWide})`,
            '--call-art-8k': `url(${art.desktop8k})`,
            '--call-art-8k-wide': `url(${art.desktop8kWide})`,
          } as CSSProperties
        }
      />
      <div className="incoming-call__bloom" />
      <div className="incoming-call__fog" />

      {Array.from({ length: 14 }).map((_, i) => (
        <span
          key={i}
          className={`call-petal call-petal--${(i % 3) + 1}`}
          style={{ left: `${4 + i * 7}%` }}
        />
      ))}

      <FloatingFanush count={5} />

      <header className="ios-status">
        <span className="ios-status__time">{time}</span>
        <div className="ios-status__icons" aria-hidden>
          <SignalIcon />
          <WifiIcon />
          <BatteryIcon />
        </div>
      </header>

      <div className="incoming-call__content">
        <p className="incoming-call__label">Incoming wedding call…</p>
        <h1 className="incoming-call__names">
          <span>{groom}</span>
          <HeartIcon />
          <span>{bride}</span>
        </h1>
      </div>

      <div className="incoming-call__bottom">
        <div className="incoming-call__actions">
          <button
            type="button"
            className="incoming-call__action"
            onClick={() => showToast('Reminder set')}
          >
            <span className="incoming-call__action-icon">
              <ClockIcon />
            </span>
            <small>Remind Me</small>
          </button>
          <button
            type="button"
            className="incoming-call__action"
            onClick={() => showToast('Message opened')}
          >
            <span className="incoming-call__action-icon">
              <MessageIcon />
            </span>
            <small>Message</small>
          </button>
        </div>

        <div className="slide-track" ref={trackRef}>
          <button type="button" className="slide-knob" ref={knobRef} aria-label="slide to answer">
            <PhoneIcon />
          </button>
          <button type="button" className="slide-label" onClick={answer}>
            slide to answer
          </button>
        </div>
      </div>

      {toast && <div className="call-toast">{toast}</div>}
    </section>
  )
}
