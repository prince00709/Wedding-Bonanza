import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getTheme } from '../themes/registry'
import { SiteShell } from '../site/SiteShell'
import { InviteCardFront } from '../site/InviteCard'
import { THEME_WORLDS, sampleForTheme as sampleFor, worldVars, type ThemeWorld } from '../site/siteData'
import { EASE, ensureGsap, prefersReducedMotion } from '../site/motion'
import { usePageMeta } from '../site/usePageMeta'
import { getLenis, scrollToY } from '../site/useSmoothScroll'
import { useSectionPager } from '../site/useSectionPager'
import { useReveals } from '../site/useReveals'
import { fetchDesigns, money, type Design } from '../lib/commerce'
import './themes.css'

const N = THEME_WORLDS.length
const STEPS = THEME_WORLDS.map((_, i) => (i / (N - 1)).toFixed(4)).join(',')

function Arrow() {
  return (
    <svg className="arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 8h11M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Light specks drifting through a scene: lanterns, candle bokeh, petals or dust, by world. */
function Motes({ slug }: { slug: string }) {
  return (
    <div className={`thw__motes thw__motes--${slug}`} aria-hidden>
      {Array.from({ length: 12 }, (_, i) => (
        <span
          key={i}
          style={
            {
              '--x': `${(i * 37 + 11) % 100}%`,
              '--d': `${14 + ((i * 7) % 10)}s`,
              '--delay': `${-((i * 3.3) % 14)}s`,
              '--s': `${0.6 + ((i * 13) % 10) / 10}`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

const World = memo(function World({ w, i, active, design }: { w: ThemeWorld; i: number; active: boolean; design?: Design }) {
  const theme = getTheme(w.slug)
  return (
    <article
      className={`thw thw--${w.slug} thw--${w.palette.tone}${active ? ' is-active' : ''}`}
      style={worldVars(w) as CSSProperties}
      aria-labelledby={`thw-${w.slug}`}
      aria-hidden={!active}
      inert={!active}
    >
      <div className="thw__scene">
        <picture>
          <source media="(max-width: 700px)" srcSet={w.sceneMobile} />
          <img src={w.scene} alt="" decoding="async" fetchPriority={i === 0 ? 'high' : 'low'} />
        </picture>
      </div>
      <div className="thw__shade" aria-hidden />
      <div className="thw__sweep" aria-hidden />
      <Motes slug={w.slug} />

      <div className="wrap thw__layout">
        <div className="liquid-glass thw__copy">
          <p className="thw__index">
            <span>{w.index}</span> / {String(N).padStart(2, '0')} · {w.bestFor}
          </p>
          <h2 id={`thw-${w.slug}`} className="thw__name">
            {theme.name}
          </h2>
          <p className="thw__mood">{w.mood}</p>
          <ul className="thw__highlights">
            {w.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          <div className="thw__buy">
            {design && (
              <p className="thw__price">
                <strong>{money(design.price, design.currency)}</strong>
                {design.compare_at_price && <s>{money(design.compare_at_price, design.currency)}</s>}
                <span>One payment · edit until the wedding</span>
              </p>
            )}
            <div className="thw__ctas">
              <Link to={`/checkout?design=${w.slug}`} className="site-btn site-btn--gold site-btn--lg" data-magnetic>
                Buy<span className="thw__buy-name">{theme.name}</span>
                <Arrow />
              </Link>
              <Link to={`/invite/demo?theme=${w.slug}`} className="liquid-glass site-btn site-btn--line site-btn--lg">
                Try it live
              </Link>
            </div>
            <Link to={`/themes/${w.slug}`} className="text-link thw__details" viewTransition>
              Details, palette and running order
              <Arrow />
            </Link>
          </div>
        </div>
        <div className="thw__card">
          <div className="thw__card-tilt">
            <InviteCardFront sample={sampleFor(w.slug)} priority={i === 0} />
          </div>
        </div>
      </div>
    </article>
  )
})

export function ThemesShowcase() {
  const [params] = useSearchParams()
  // The active world changes mid-wipe; it is applied to the DOM directly so the page never re-renders during the film.
  const active = useRef(0)
  const [designs, setDesigns] = useState<Record<string, Design>>({})
  const [pinned] = useState(() => !prefersReducedMotion())
  const page = useRef<HTMLDivElement>(null)
  const film = useRef<HTMLElement>(null)
  const rail = useRef<HTMLElement>(null)
  const live = useRef<HTMLSpanElement>(null)
  const trigger = useRef<{ start: number; end: number } | null>(null)
  usePageMeta(
    'Theme worlds',
    'Four cinematic wedding invitation worlds: Royal Palace, Midnight Palace, Garden and Modern Minimal. Compare openings, type, motion and price, then buy in minutes.',
  )
  useSectionPager()
  useReveals(page, [], { bounce: true, replay: true })

  useEffect(() => {
    fetchDesigns()
      .then((res) => setDesigns(Object.fromEntries(res.data.map((d) => [d.slug, d]))))
      .catch(() => undefined)
  }, [])

  const jumpTo = (i: number, duration = 1.5) => {
    const t = trigger.current
    if (t) scrollToY(t.start + ((t.end - t.start) * i) / (N - 1), duration)
    else document.getElementById(`thw-${THEME_WORLDS[i].slug}`)?.scrollIntoView({ block: 'center' })
  }

  // Intro: a liquid entrance on load, replayed whenever the page scrolls back up to it.
  useLayoutEffect(() => {
    const el = page.current
    if (!el || prefersReducedMotion()) return
    const { gsap, ScrollTrigger } = ensureGsap()
    const ctx = gsap.context(() => {
      const tl = gsap
        .timeline()
        .from('.th-intro .line-mask > span', { yPercent: 115, duration: 1.6, stagger: 0.1, ease: 'elastic.out(1, 0.5)' }, 0.1)
        .from('.th-intro .line-mask > span', { skewY: 7, transformOrigin: '0% 100%', duration: 1.4, stagger: 0.1, ease: 'elastic.out(1.1, 0.35)' }, 0.1)
        .from('.th-intro .kicker, .th-intro__lede', { opacity: 0, y: 40, duration: 1.5, stagger: 0.12, ease: 'elastic.out(1, 0.45)' }, 0.3)
        .from('.th-strip', { opacity: 0, duration: 0.5, stagger: 0.09, ease: 'power2.out' }, 0.3)
        .from('.th-strip', { yPercent: 22, duration: 1.8, stagger: 0.09, ease: 'elastic.out(1.05, 0.42)' }, 0.3)
        .from('.th-strip', { scaleX: 0.86, scaleY: 1.12, transformOrigin: '50% 100%', duration: 1.6, stagger: 0.09, ease: 'elastic.out(1.2, 0.32)' }, 0.3)
        .from('.th-strip img', { scale: 1.35, duration: 2.2, stagger: 0.09, ease: EASE.out }, 0.3)
      ScrollTrigger.create({ trigger: '.th-intro', start: 'top top', end: 'bottom 30%', onEnterBack: () => tl.restart() })
    }, el)
    return () => ctx.revert()
  }, [])

  // The pinned world film: one section, one world per scroll step. Each step plays a single
  // transition in which the scene, copy and card all move together.
  useEffect(() => {
    const el = film.current
    if (!el || !pinned) return
    const { gsap, ScrollTrigger } = ensureGsap()
    const ctx = gsap.context(() => {
      const worlds = gsap.utils.toArray<HTMLElement>('.thw', el)
      const parts = worlds.map((w) => ({
        scene: w.querySelector<HTMLElement>('.thw__scene'),
        panel: w.querySelector<HTMLElement>('.thw__copy'),
        copy: Array.from(w.querySelectorAll<HTMLElement>('.thw__copy > *')),
        card: w.querySelector<HTMLElement>('.thw__card'),
      }))
      worlds.forEach((w, i) => gsap.set(w, { autoAlpha: i ? 0 : 1, zIndex: i ? 1 : 2 }))
      // Prime GSAP's transform cache so the first transition doesn't read styles mid-scroll.
      parts.forEach((p) => gsap.set([p.scene, p.panel, p.card, ...p.copy], { x: 0, y: 0 }))

      const setActive = (i: number) => {
        worlds.forEach((w, k) => {
          w.classList.toggle('is-active', k === i)
          w.toggleAttribute('inert', k !== i)
          w.setAttribute('aria-hidden', String(k !== i))
        })
        const nav = rail.current
        if (nav) {
          Object.entries(worldVars(THEME_WORLDS[i])).forEach(([k, v]) => nav.style.setProperty(k, String(v)))
          nav.querySelectorAll('button').forEach((b, k) => {
            b.classList.toggle('is-active', k === i)
            if (k === i) b.setAttribute('aria-current', 'true')
            else b.removeAttribute('aria-current')
          })
        }
        if (live.current) live.current.textContent = `Showing ${getTheme(THEME_WORLDS[i].slug).name}`
      }

      // Keep ?world= in sync without a router navigation, once a world has arrived.
      const syncUrl = (i: number) => {
        const slug = THEME_WORLDS[i].slug
        const url = new URL(window.location.href)
        if (url.searchParams.get('world') === slug || (!url.searchParams.get('world') && i === 0)) return
        url.searchParams.set('world', slug)
        window.history.replaceState(window.history.state, '', url)
      }

      let shown = 0
      let tl: gsap.core.Timeline | null = null
      const go = (to: number) => {
        if (to === shown) return
        tl?.progress(1)
        const from = shown
        const dir = to > from ? 1 : -1
        shown = to
        active.current = to
        setActive(to)
        const a = parts[from]
        const b = parts[to]
        worlds.forEach((w, k) => k !== from && k !== to && gsap.set(w, { autoAlpha: 0, zIndex: 1 }))
        gsap.set(worlds[from], { zIndex: 2 })
        gsap.set(worlds[to], { zIndex: 3, autoAlpha: 1 })

        // A liquid curtain: the incoming world rises with a curved leading edge that flattens as it fills.
        const edge = dir > 0 ? 'inset(100% 0% 0% 0% round 50% 50% 0% 0% / 22% 22% 0% 0%)' : 'inset(0% 0% 100% 0% round 0% 0% 50% 50% / 0% 0% 22% 22%)'
        const full = 'inset(0% 0% 0% 0% round 0% 0% 0% 0% / 0% 0% 0% 0%)'
        tl = gsap
          .timeline({
            onComplete: () => {
              gsap.set(worlds[from], { autoAlpha: 0 })
              gsap.set(worlds[to], { clearProps: 'clipPath' })
              gsap.set([a.scene, a.panel, a.card, ...a.copy], { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1 })
              syncUrl(to)
            },
          })
          .fromTo(worlds[to], { clipPath: edge }, { clipPath: full, duration: 1.05, ease: 'power3.inOut' }, 0)
          .fromTo(b.scene, { yPercent: 10 * dir, scale: 1.2 }, { yPercent: 0, scale: 1, duration: 1.5, ease: 'expo.out' }, 0)
          .to(a.scene, { yPercent: -8 * dir, scale: 1.06, duration: 1.05, ease: 'power3.inOut' }, 0)
          .to(a.copy, { y: -36 * dir, opacity: 0, duration: 0.4, stagger: 0.03, ease: 'power2.in' }, 0)
          .to(a.card, { y: -60 * dir, rotation: -3 * dir, opacity: 0, duration: 0.5, ease: 'power2.in' }, 0)
          // Copy and card spring in while the curtain is still rising, so it all lands as one motion.
          // One soft overshoot each, no repeated wobble.
          .fromTo(b.panel, { y: 90 * dir, scale: 0.96 }, { y: 0, scale: 1, duration: 1.1, ease: 'back.out(1.3)' }, 0.1)
          .fromTo(b.copy, { y: 36 * dir, opacity: 0 }, { y: 0, opacity: 1, duration: 0.95, stagger: 0.05, ease: 'back.out(1.4)' }, 0.2)
          .fromTo(
            b.card,
            { y: 140 * dir, rotation: 5 * dir, scale: 0.9, opacity: 0 },
            { y: 0, rotation: 0, scale: 1, opacity: 1, duration: 1.2, ease: 'back.out(1.25)' },
            0.08,
          )
      }

      // Pick the world from where the scroll is heading, not where it is: the switch happens once,
      // the moment a step starts, and can't flip back and forth during the eased scroll.
      const onProgress = (self: { start: number; end: number; scroll: () => number }) => {
        const lenis = getLenis()
        const y = lenis ? lenis.targetScroll : self.scroll()
        const p = Math.min(1, Math.max(0, (y - self.start) / Math.max(1, self.end - self.start)))
        go(Math.round(p * (N - 1)))
      }

      const st = ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: () => `+=${window.innerHeight * (N - 1) * 1.1}`,
        pin: true,
        invalidateOnRefresh: true,
        onUpdate: onProgress,
        onRefresh: (self) => {
          trigger.current = { start: self.start, end: self.end }
        },
      })
      trigger.current = { start: st.start, end: st.end }
      return () => tl?.kill()
    }, el)

    const wanted = THEME_WORLDS.findIndex((w) => w.slug === params.get('world'))
    let timer = 0
    if (wanted > 0) timer = window.setTimeout(() => jumpTo(wanted, 0.01), 120)

    return () => {
      window.clearTimeout(timer)
      ctx.revert()
      trigger.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Decode every world's scene up front so no wipe stalls on a first decode.
  useEffect(() => {
    const el = film.current
    if (!el) return
    el.querySelectorAll<HTMLImageElement>('.thw__scene img').forEach((img) => void img.decode().catch(() => undefined))
  }, [])

  // Pointer tilt for the active card; it always settles back to flat.
  useEffect(() => {
    const el = film.current
    if (!el || prefersReducedMotion() || !window.matchMedia('(hover: hover)').matches) return
    let raf = 0
    let tx = 0
    let ty = 0
    let x = 0
    let y = 0
    const tick = () => {
      x += (tx - x) * 0.07
      y += (ty - y) * 0.07
      el.style.setProperty('--rx', `${(-y * 5).toFixed(3)}deg`)
      el.style.setProperty('--ry', `${(x * 7).toFixed(3)}deg`)
      el.style.setProperty('--px', `${(x * -14).toFixed(2)}px`)
      el.style.setProperty('--py', `${(y * -10).toFixed(2)}px`)
      raf = Math.abs(tx - x) > 0.001 || Math.abs(ty - y) > 0.001 ? requestAnimationFrame(tick) : 0
    }
    const onMove = (e: PointerEvent) => {
      tx = e.clientX / window.innerWidth - 0.5
      ty = e.clientY / window.innerHeight - 0.5
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const onLeave = () => {
      tx = 0
      ty = 0
      if (!raf) raf = requestAnimationFrame(tick)
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  const now = active.current
  const world = THEME_WORLDS[now]

  return (
    <SiteShell>
      <div ref={page} className="th-page">
        <section className="th-intro" data-snap aria-labelledby="themes-title">
          <div className="wrap th-intro__head">
            <div>
              <p className="kicker">Theme worlds</p>
              <h1 id="themes-title" className="display-xl">
                <span className="line-mask">
                  <span>Four worlds.</span>
                </span>
                <span className="line-mask">
                  <span>
                    <em>One studio.</em>
                  </span>
                </span>
              </h1>
            </div>
            <p className="lede th-intro__lede">
              A theme is not a colour swap. Each world has its own opening, light, type and motion. Scroll through them, try
              one live, and buy the one that sounds like your evening.
            </p>
          </div>
          <div className="wrap th-strips">
            {THEME_WORLDS.map((w, i) => {
              const d = designs[w.slug]
              return (
                <button
                  key={w.slug}
                  type="button"
                  className={`th-strip th-strip--${w.palette.tone}`}
                  style={worldVars(w) as CSSProperties}
                  onClick={() => (pinned ? jumpTo(i) : document.getElementById(`thw-${w.slug}`)?.scrollIntoView())}
                >
                  <img src={w.tall} alt="" loading="eager" decoding="async" />
                  <span className="th-strip__label">
                    <span className="th-strip__index">{w.index}</span>
                    <span className="th-strip__name">{getTheme(w.slug).name}</span>
                    <span className="th-strip__meta">{d ? money(d.price, d.currency) : w.bestFor}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <section
          ref={film}
          className={`th-film${pinned ? ' is-pinned' : ''}`}
          data-snap
          data-snap-steps={STEPS}
          style={worldVars(THEME_WORLDS[0]) as CSSProperties}
          aria-label="Theme worlds, one by one"
        >
          {THEME_WORLDS.map((w, i) => (
            <World key={w.slug} w={w} i={i} active={!pinned || i === now} design={designs[w.slug]} />
          ))}
          {pinned && (
            <nav ref={rail} className="liquid-glass th-rail" style={worldVars(world) as CSSProperties} aria-label="Jump to a world">
              {THEME_WORLDS.map((w, i) => (
                <button
                  key={w.slug}
                  type="button"
                  className={i === now ? 'is-active' : ''}
                  aria-current={i === now ? 'true' : undefined}
                  onClick={() => jumpTo(i)}
                >
                  <span className="th-rail__dot" aria-hidden />
                  <span className="liquid-glass th-rail__name">{getTheme(w.slug).name}</span>
                </button>
              ))}
              <span ref={live} className="visually-hidden" aria-live="polite">
                Showing {getTheme(world.slug).name}
              </span>
            </nav>
          )}
        </section>

        <section className="sec th-howto" data-snap aria-labelledby="howto-title">
          <div className="wrap">
            <div className="sec-head">
              <div>
                <p className="kicker">Buying</p>
                <h2 id="howto-title" className="display-lg" data-reveal="lines">
                  <span className="line-mask">
                    <span>Yours in about</span>
                  </span>
                  <span className="line-mask">
                    <span>
                      <em>two minutes.</em>
                    </span>
                  </span>
                </h2>
              </div>
              <p className="lede" data-reveal>
                Pay once, then take your time. Names, functions and photos can change right up to the wedding day.
              </p>
            </div>
            <ol className="th-steps" data-reveal="stagger">
              <li>
                <span>01</span>
                <h3>Choose a world</h3>
                <p>Try each one live first. The preview is the real invite, not a mock-up.</p>
              </li>
              <li>
                <span>02</span>
                <h3>Pay once</h3>
                <p>bKash, Nagad, card through SSLCommerz, or a bank transfer we confirm by hand.</p>
              </li>
              <li>
                <span>03</span>
                <h3>Make it yours</h3>
                <p>Names, functions, venues, photos and the RSVP form, in a private studio.</p>
              </li>
              <li>
                <span>04</span>
                <h3>Share one link</h3>
                <p>WhatsApp, Messenger or a QR on the printed card. Replies arrive counted.</p>
              </li>
            </ol>
            <div className="th-pick" data-reveal="stagger">
              {THEME_WORLDS.map((w) => {
                const d = designs[w.slug]
                return (
                  <Link
                    key={w.slug}
                    to={`/checkout?design=${w.slug}`}
                    className="liquid-glass liquid-glass--light th-pick__item"
                    style={worldVars(w) as CSSProperties}
                  >
                    <span className="th-pick__swatch" aria-hidden />
                    <span className="th-pick__name">{getTheme(w.slug).name}</span>
                    <span className="th-pick__price">{d ? money(d.price, d.currency) : 'Buy'}</span>
                    <Arrow />
                  </Link>
                )
              })}
            </div>
            <ul className="th-trust" data-reveal="stagger">
              <li>Secure checkout</li>
              <li>Edit until the wedding</li>
              <li>Live for 90 days after</li>
              <li>Refund before you publish</li>
            </ul>
          </div>
        </section>

        <section className="sec th-compare" data-snap aria-labelledby="compare-title">
          <div className="wrap">
            <div className="sec-head">
              <div>
                <p className="kicker">At a glance</p>
                <h2 id="compare-title" className="display-lg" data-reveal="lines">
                  <span className="line-mask">
                    <span>
                      Compare the <em>worlds</em>
                    </span>
                  </span>
                </h2>
              </div>
              <p className="lede" data-reveal>
                Every theme shares the same studio, RSVP and publishing. What changes is the experience.
              </p>
            </div>
            <div className="compare__scroll" role="region" aria-label="Theme comparison" tabIndex={0} data-reveal>
              <table className="compare__table">
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="visually-hidden">Attribute</span>
                    </th>
                    {THEME_WORLDS.map((w) => (
                      <th scope="col" key={w.slug} style={worldVars(w) as CSSProperties}>
                        <span className="compare__swatch" aria-hidden />
                        <span className="compare__index">{w.index}</span>
                        {getTheme(w.slug).name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ['Best for', (w: ThemeWorld) => w.bestFor],
                      ['Opening', (w: ThemeWorld) => w.hero],
                      ['Type', (w: ThemeWorld) => w.type],
                      ['Motion', (w: ThemeWorld) => w.motion],
                    ] as const
                  ).map(([label, get]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      {THEME_WORLDS.map((w) => (
                        <td key={w.slug}>{get(w)}</td>
                      ))}
                    </tr>
                  ))}
                  <tr className="compare__buy">
                    <th scope="row">Price</th>
                    {THEME_WORLDS.map((w) => {
                      const d = designs[w.slug]
                      return (
                        <td key={w.slug}>
                          {d && <strong className="compare__price">{money(d.price, d.currency)}</strong>}
                          <Link to={`/checkout?design=${w.slug}`} className="liquid-glass compare__buy-btn" style={worldVars(w) as CSSProperties}>
                            Buy
                            <Arrow />
                          </Link>
                        </td>
                      )
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </SiteShell>
  )
}
