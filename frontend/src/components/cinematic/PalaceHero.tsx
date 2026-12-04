import { useEffect, useRef, type CSSProperties } from 'react'
import gsap from 'gsap'
import { useInvitationStore } from '../../store/invitationStore'
import { useSceneStore } from '../../store/sceneStore'
import { useLayoutEditorStore } from '../../store/layoutEditorStore'
import { EditableLayer } from '../editor/EditableLayer'

const ASSETS = {
  bg: '/invitation/royal/Dreamy-Pink-Palace-Lake-Terrace.webp',
  bgMobile: '/invitation/royal/Romantic-Palace-Terrace-by-the-Lake.webp',
  arch: '/invitation/royal/palace-arch.webp',
  couple: '/invitation/royal/couple-arch.webp',
  flower: '/invitation/royal/flower.webp',
  birds: '/invitation/royal/Pink-Birds.webp',
  garland: '/invitation/royal/Watercolor_Pink_Floral_Garland_Divider-removebg-preview.png',
  lantern: '/invitation/royal/lantern.webp',
}

const INTRO_TARGETS =
  '.palace-hero__arch, .palace-hero__flower, .palace-hero__couple, .palace-hero__welcome, .palace-hero__name, .palace-hero__amp, .palace-hero__scroll, .palace-hero__birds, .palace-hero__garland'

export function PalaceHero() {
  const invitation = useInvitationStore((s) => s.invitation)
  const markScrollReady = useSceneStore((s) => s.markScrollReady)
  const setPhase = useSceneStore((s) => s.setPhase)
  const unlockInteraction = useSceneStore((s) => s.unlockInteraction)
  const editorEnabled = useLayoutEditorStore((s) => s.enabled)
  const rootRef = useRef<HTMLElement>(null)
  /** Intro must run once — re-running on editor close causes blink / zoom flash */
  const introDoneRef = useRef(false)

  const bride =
    invitation?.couple?.bride_full_name ||
    invitation?.couple?.bride_first_name ||
    'Bride'
  const groom =
    invitation?.couple?.groom_full_name ||
    invitation?.couple?.groom_first_name ||
    'Groom'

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
      // Opacity only — never clear/set transform (layout editor + CSS own it)
      gsap.set(q('.palace-hero__bg'), { autoAlpha: 1 })
      gsap.set(q(INTRO_TARGETS), { autoAlpha: 1 })
      setPhase('STAGE_REVEAL')
      markScrollReady()
      unlockInteraction()
    }

    // Already revealed (e.g. editor closed) — stay put, no blink
    if (introDoneRef.current) {
      finish()
      return () => {
        alive = false
      }
    }

    root.classList.add('is-opened', 'is-introducing')
    root.classList.remove('is-intro-done')
    setPhase('HALL_ENTERING')

    // Layout editor / ?edit= : show final state immediately
    if (editorEnabled || new URLSearchParams(window.location.search).has('edit')) {
      finish()
      return () => {
        alive = false
      }
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const s = reduced ? 0.55 : 1

    // Fade only — never scale/zoom. Keep bg visible so terrace never blinks.
    gsap.set(q('.palace-hero__bg'), { autoAlpha: 1 })
    gsap.set(q('.palace-hero__birds'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__arch'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__flower'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__garland'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__couple'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__welcome'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__name'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__amp'), { autoAlpha: 0 })
    gsap.set(q('.palace-hero__scroll'), { autoAlpha: 0 })

    const tl = gsap.timeline({ defaults: { ease: 'power2.out' }, onComplete: finish })

    tl.to(q('.palace-hero__birds'), { autoAlpha: 1, duration: 0.8 * s }, 0.25 * s)
    tl.to(q('.palace-hero__arch'), { autoAlpha: 1, duration: 1.1 * s }, 0.85 * s)
    tl.to(q('.palace-hero__flower'), { autoAlpha: 1, stagger: 0.1 * s, duration: 0.9 * s }, 1.9 * s)
    tl.to(q('.palace-hero__garland'), { autoAlpha: 1, duration: 0.8 * s }, 1.95 * s)
    tl.to(q('.palace-hero__couple'), { autoAlpha: 1, duration: 1 * s }, 2.05 * s)
    tl.to(q('.palace-hero__welcome'), { autoAlpha: 1, duration: 0.55 * s }, 3.1 * s)
    tl.to(q('.palace-hero__name--groom'), { autoAlpha: 1, duration: 0.5 * s }, 3.55 * s)
    tl.to(q('.palace-hero__amp'), { autoAlpha: 1, duration: 0.3 * s }, 3.9 * s)
    tl.to(q('.palace-hero__name--bride'), { autoAlpha: 1, duration: 0.5 * s }, 4.15 * s)
    tl.to(q('.palace-hero__scroll'), { autoAlpha: 0.85, duration: 0.35 * s }, 4.55 * s)

    const failSafe = window.setTimeout(finish, Math.ceil(6500 * s))

    return () => {
      alive = false
      window.clearTimeout(failSafe)
      tl.kill()
    }
    // editorEnabled intentionally omitted — toggling edit must not re-run intro
  }, [markScrollReady, setPhase, unlockInteraction])

  // Entering edit mode: snap to final visibility without replaying intro
  useEffect(() => {
    if (!editorEnabled || !introDoneRef.current) return
    const root = rootRef.current
    if (!root) return
    root.classList.add('is-opened', 'is-intro-done')
    root.classList.remove('is-introducing')
    const q = gsap.utils.selector(root)
    gsap.set(q('.palace-hero__bg'), { autoAlpha: 1 })
    gsap.set(q(INTRO_TARGETS), { autoAlpha: 1 })
  }, [editorEnabled])

  return (
    <section
      className={`palace-hero palace-hero--sticky is-opened${editorEnabled ? ' is-layout-editing' : ''}`}
      ref={rootRef}
      aria-label="Wedding invitation hero"
    >
      <div className="palace-hero__viewport">
        <div
          className="palace-hero__bg"
          style={
            {
              backgroundImage: `url(${ASSETS.bg})`,
              ['--palace-bg-mobile']: `url(${ASSETS.bgMobile})`,
            } as CSSProperties
          }
          aria-hidden
        />

        <EditableLayer id="birds" className="editable-layer--fill">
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
                  width: `${42 + (i % 3) * 8}px`,
                  animationDuration: `${22 + i * 2.4}s`,
                  animationDelay: `${-i * 3.1}s`,
                }}
              />
            ))}
          </div>
        </EditableLayer>

        <div className="palace-hero__stage">
          <div className="palace-hero__layer palace-hero__layer--arch">
            <EditableLayer id="arch" className="editable-layer--fill">
              <img className="palace-hero__arch" src={ASSETS.arch} alt="" aria-hidden />
            </EditableLayer>
            <EditableLayer id="details" className="editable-layer--fill">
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
            </EditableLayer>
          </div>

          <div className="palace-hero__layer palace-hero__layer--couple">
            <EditableLayer id="couple" className="editable-layer--fill">
              <img className="palace-hero__couple" src={ASSETS.couple} alt={`${groom} & ${bride}`} />
            </EditableLayer>
          </div>
        </div>
      </div>

      <EditableLayer id="florals" className="palace-hero__florals" groupPassThrough>
        <div className="palace-hero__garland-slot">
          <EditableLayer id="garland" className="palace-hero__garland-wrap">
            <img className="palace-hero__garland" src={ASSETS.garland} alt="" />
          </EditableLayer>
        </div>
        <EditableLayer id="flowerLeft" className="palace-hero__flower palace-hero__flower--left">
          <img src={ASSETS.flower} alt="" />
        </EditableLayer>
        <EditableLayer id="flowerRight" className="palace-hero__flower palace-hero__flower--right">
          <img src={ASSETS.flower} alt="" />
        </EditableLayer>
      </EditableLayer>

      <EditableLayer id="scroll" className="editable-layer--scroll">
        <button
          type="button"
          className="palace-hero__scroll"
          onClick={() => {
            if (editorEnabled) return
            document.querySelector('.scroll-sections')?.scrollIntoView({ behavior: 'smooth' })
          }}
          aria-label="Scroll down"
        >
          <span>Scroll</span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </EditableLayer>
    </section>
  )
}
