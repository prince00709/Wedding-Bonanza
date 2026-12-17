import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import gsap from 'gsap'
import { useInvitationStore } from '../../store/invitationStore'
import { useSceneStore } from '../../store/sceneStore'

const ASSETS = {
  bg: '/invitation/royal/Dreamy-Pink-Palace-Lake-Terrace.webp',
  arch: '/invitation/royal/palace-arch.webp',
  couple: '/invitation/royal/couple-arch.webp',
  flower: '/invitation/royal/flower.webp',
  birds: '/invitation/royal/Pink-Birds.webp',
  garland: '/invitation/royal/Watercolor_Pink_Floral_Garland_Divider-removebg-preview.png',
}

const INTRO_TARGETS =
  '.palace-hero__arch, .palace-hero__flower, .palace-hero__couple, .palace-hero__welcome, .palace-hero__name, .palace-hero__amp, .palace-hero__scroll, .palace-hero__birds, .palace-hero__garland'

/** Big-display composition — cover-scaled to fill every device (no letterbox bars) */
const DESIGN = { w: 1440, h: 900 }

export function PalaceHero() {
  const invitation = useInvitationStore((s) => s.invitation)
  const markScrollReady = useSceneStore((s) => s.markScrollReady)
  const setPhase = useSceneStore((s) => s.setPhase)
  const unlockInteraction = useSceneStore((s) => s.unlockInteraction)
  const showScroll = useSceneStore((s) => s.showScroll)
  const rootRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const introDoneRef = useRef(false)
  const applyScaleRef = useRef<(() => void) | null>(null)

  const bride =
    invitation?.couple?.bride_full_name ||
    invitation?.couple?.bride_first_name ||
    'Bride'
  const groom =
    invitation?.couple?.groom_full_name ||
    invitation?.couple?.groom_first_name ||
    'Groom'

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return

    // Drop old layout-editor saves so they never fight CSS again
    try {
      localStorage.removeItem('wb-palace-layout-v4')
      localStorage.removeItem('wb-palace-layout-v3')
      localStorage.removeItem('wb-palace-layout-v2')
    } catch {
      /* ignore */
    }

    const measure = () => {
      const vv = window.visualViewport
      const vW = Math.round(vv?.width ?? window.innerWidth)
      const vH = Math.round(vv?.height ?? window.innerHeight)
      const rect = root.getBoundingClientRect()
      // First paint after call→hero can report a collapsed/odd box; fall back to viewport
      const rw = rect.width > vW * 0.5 ? Math.round(rect.width) : root.clientWidth > vW * 0.5 ? root.clientWidth : vW
      const rh = rect.height > vH * 0.5 ? Math.round(rect.height) : root.clientHeight > vH * 0.5 ? root.clientHeight : vH
      return { rw: Math.max(rw, 1), rh: Math.max(rh, 1) }
    }

    const apply = () => {
      const { rw, rh } = measure()
      const { w: designW, h: designH } = DESIGN
      const containScale = Math.min(rw / designW, rh / designH) * 0.98
      const coverScale = Math.max(rw / designW, rh / designH)
      // Wide / big displays: cover crops the bottom (flowers cut) → use contain
      // Tall phones: contain letterboxes → use cover for full-screen
      const coverCropsBottom = rw / designW > rh / designH
      const scale = coverCropsBottom ? containScale : coverScale
      const useCover = !coverCropsBottom

      root.style.setProperty('--design-w', `${designW}px`)
      root.style.setProperty('--design-h', `${designH}px`)
      root.style.setProperty('--palace-scale', String(scale))
      // Locked big-display flower recipe — never rewrite per breakpoint
      root.style.setProperty('--flower-side', '27%')
      root.style.setProperty('--flower-w', '17%')
      root.style.setProperty('--flower-bottom', '8%')
      root.style.setProperty('--florals-bottom', '-8%')
      root.style.setProperty('--florals-height', '38%')
      root.style.setProperty('--garland-bottom', '-22%')
      root.style.setProperty('--garland-w', 'min(92%, 1000px)')
      root.classList.toggle('is-cover-fit', useCover)
      root.classList.toggle('is-contain-fit', !useCover)
      root.classList.toggle('is-side-bleed', !useCover)
      root.classList.add('is-canvas-center')
      root.classList.remove('is-canvas-top', 'is-wide-fit', 'is-compact-fit', 'is-letterbox')
    }

    // Remeasure across first frames — initial big-display size is often wrong once
    const schedule = () => {
      apply()
      requestAnimationFrame(() => {
        apply()
        requestAnimationFrame(apply)
      })
    }
    applyScaleRef.current = schedule

    schedule()
    const ro = new ResizeObserver(schedule)
    ro.observe(root)
    if (document.body) ro.observe(document.body)
    window.addEventListener('resize', schedule)
    window.addEventListener('orientationchange', schedule)
    window.visualViewport?.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('scroll', schedule)
    void document.fonts?.ready?.then(schedule)
    const t1 = window.setTimeout(schedule, 50)
    const t2 = window.setTimeout(schedule, 200)
    const t3 = window.setTimeout(schedule, 600)

    return () => {
      ro.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('orientationchange', schedule)
      window.visualViewport?.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('scroll', schedule)
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      window.clearTimeout(t3)
      applyScaleRef.current = null
    }
  }, [])

  // Scrollbar / sections appearing changes viewport width — remeasure like a resize
  useEffect(() => {
    if (!showScroll) return
    const id = window.setTimeout(() => applyScaleRef.current?.(), 30)
    const id2 = window.setTimeout(() => applyScaleRef.current?.(), 180)
    return () => {
      window.clearTimeout(id)
      window.clearTimeout(id2)
    }
  }, [showScroll])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    let alive = true
    const q = gsap.utils.selector(root)

    const finish = () => {
      if (!alive) return
      introDoneRef.current = true
      root.classList.remove('is-introducing')
      root.classList.add('is-opened', 'is-intro-done')
      gsap.set(q('.palace-hero__bg'), { autoAlpha: 1 })
      gsap.set(q('.palace-hero__names'), { autoAlpha: 1, y: 0, clipPath: 'none' })
      gsap.set(q(INTRO_TARGETS), { autoAlpha: 1, y: 0, clipPath: 'none' })
      setPhase('STAGE_REVEAL')
      markScrollReady()
      unlockInteraction()
      applyScaleRef.current?.()
    }

    if (introDoneRef.current) {
      finish()
      return () => {
        alive = false
      }
    }

    root.classList.add('is-opened', 'is-introducing')
    root.classList.remove('is-intro-done')
    setPhase('HALL_ENTERING')

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const s = reduced ? 0.55 : 1

    gsap.set(q('.palace-hero__bg'), { autoAlpha: 1 })
    gsap.set(q('.palace-hero__birds'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__arch'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__flower'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__garland'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__couple'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__welcome'), { autoAlpha: 0, y: 10 })
    gsap.set(q('.palace-hero__name, .palace-hero__amp'), { autoAlpha: 1, y: 0 })
    gsap.set(q('.palace-hero__names'), { autoAlpha: 0, y: 26, clipPath: 'inset(0% 0% 100% 0%)' })
    gsap.set(q('.palace-hero__scroll'), { autoAlpha: 0 })

    const tl = gsap.timeline({ defaults: { ease: 'power2.out' }, onComplete: finish })

    tl.to(q('.palace-hero__birds'), { autoAlpha: 1, duration: 0.8 * s }, 0.25 * s)
    tl.to(q('.palace-hero__arch'), { autoAlpha: 1, duration: 1.1 * s }, 0.85 * s)
    tl.to(q('.palace-hero__flower'), { autoAlpha: 1, stagger: 0.1 * s, duration: 0.9 * s }, 1.9 * s)
    tl.to(q('.palace-hero__garland'), { autoAlpha: 1, duration: 0.8 * s }, 1.95 * s)
    tl.to(q('.palace-hero__couple'), { autoAlpha: 1, duration: 1 * s }, 2.05 * s)
    tl.to(q('.palace-hero__welcome'), { autoAlpha: 1, y: 0, duration: 0.45 * s, ease: 'expo.out' }, 2.35 * s)
    tl.to(
      q('.palace-hero__names'),
      { autoAlpha: 1, y: 0, clipPath: 'inset(0% 0% 0% 0%)', duration: 0.95 * s, ease: 'expo.out' },
      2.55 * s,
    )
    tl.to(q('.palace-hero__scroll'), { autoAlpha: 1, duration: 0.35 * s }, 3.45 * s)

    const failSafe = window.setTimeout(finish, Math.ceil(5200 * s))

    return () => {
      alive = false
      window.clearTimeout(failSafe)
      tl.kill()
    }
  }, [markScrollReady, setPhase, unlockInteraction])

  const bgStyle = { backgroundImage: `url(${ASSETS.bg})` } as CSSProperties

  return (
    <section
      className="palace-hero palace-hero--sticky is-opened"
      ref={rootRef}
      aria-label="Wedding invitation hero"
      style={
        {
          ['--design-w' as string]: `${DESIGN.w}px`,
          ['--design-h' as string]: `${DESIGN.h}px`,
          ['--palace-bg' as string]: `url(${ASSETS.bg})`,
        } as CSSProperties
      }
    >
      {/* Fills side letterbox — same terrace, cover (no white bars) */}
      <div className="palace-hero__bg-bleed" style={bgStyle} aria-hidden />

      <div className="palace-hero__canvas" ref={canvasRef}>
        <div className="palace-hero__viewport">
          <div className="palace-hero__bg" style={bgStyle} aria-hidden />

          <div
            className="palace-hero__birds palace-hero__birds--sheet"
            style={{ ['--bird-sheet' as string]: `url(${ASSETS.birds})` }}
            aria-hidden
          >
            {Array.from({ length: 7 }).map((_, i) => (
              <span
                key={i}
                className="palace-hero__bird"
                style={{
                  top: `${5 + i * 3.8}%`,
                  width: `${3.2 + (i % 3) * 0.6}%`,
                  animationDuration: `${22 + i * 2.4}s`,
                  animationDelay: `${-i * 3.1}s`,
                }}
              />
            ))}
          </div>

          <div className="palace-hero__stage">
            <div className="palace-hero__layer palace-hero__layer--arch">
              <img className="palace-hero__arch" src={ASSETS.arch} alt="" aria-hidden />
              <div className="palace-hero__details">
                <p className="palace-hero__welcome">
                  <span>you are cordially invited</span>
                  <span>to the wedding of</span>
                </p>
                <h1 className="palace-hero__names">
                  <span className="palace-hero__name palace-hero__name--groom">{groom}</span>
                  <span className="palace-hero__amp" aria-hidden>
                    &
                  </span>
                  <span className="palace-hero__name palace-hero__name--bride">{bride}</span>
                </h1>
              </div>
            </div>

            <div className="palace-hero__layer palace-hero__layer--couple">
              <img className="palace-hero__couple" src={ASSETS.couple} alt={`${groom} & ${bride}`} />
            </div>
          </div>
        </div>

        <div className="palace-hero__florals" aria-hidden>
          <div className="palace-hero__flower palace-hero__flower--left">
            <img src={ASSETS.flower} alt="" />
          </div>
          <div className="palace-hero__flower palace-hero__flower--right">
            <img src={ASSETS.flower} alt="" />
          </div>
        </div>

        <div className="palace-hero__garland-slot" aria-hidden>
          <div className="palace-hero__garland-wrap">
            <img className="palace-hero__garland" src={ASSETS.garland} alt="" />
          </div>
        </div>
      </div>

      {/* Outside canvas so cover-scale never crops it — always on screen */}
      <button
        type="button"
        className="palace-hero__scroll"
        onClick={() => {
          document.querySelector('.scroll-sections')?.scrollIntoView({ behavior: 'smooth' })
        }}
        aria-label="Scroll down"
      >
        <span className="palace-hero__scroll-label">Scroll</span>
        <span className="palace-hero__scroll-icon" aria-hidden>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>
    </section>
  )
}
