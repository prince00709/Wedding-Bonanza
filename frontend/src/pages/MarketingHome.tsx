import { Suspense, lazy, useCallback, useEffect, useRef, useState, type ComponentType, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { fetchSite, fetchSitePreview } from '../lib/api'
import { listThemes } from '../themes/registry'
import { SiteShell } from '../site/SiteShell'
import { RichHeadline } from '../site/RichHeadline'
import { scrollToY } from '../site/useSmoothScroll'
import { CallScene, RingScene, RsvpScene, TerraceScene } from '../site/JourneyScenes'
import { GUEST_JOURNEY, SAMPLE_INVITES, THEME_WORLDS, sampleForTheme, worldFor, worldVars, type SampleInvite } from '../site/siteData'
import { InviteCardFront } from '../site/InviteCard'
import { useSectionPager } from '../site/useSectionPager'
import { useReveals } from '../site/useReveals'
import { EASE, ensureGsap, getMotionPref, prefersReducedMotion, setMotionPref } from '../site/motion'
import { usePageMeta } from '../site/usePageMeta'
import { loadDesignsOnce, money, type Design } from '../lib/commerce'
import './home.css'

function useDesigns() {
  const [designs, setDesigns] = useState<Design[]>([])
  useEffect(() => {
    void loadDesignsOnce().then(setDesigns)
  }, [])
  return designs
}

type SiteSection = {
  id?: number
  theme_section_type: string
  enabled: boolean
  content?: Record<string, any>
}

const FALLBACK: Record<string, Record<string, any>> = {
  hero: {
    headline: 'Invitations that open|*like a film.*',
    subcopy:
      'An incoming wedding call, a palace terrace, an RSVP in one tap. Design it, preview it and publish it from one studio.',
    cta_label: 'View a sample invite',
    cta_href: '/samples',
  },
  value_props: {
    headline: 'Made for the evening,|*not the inbox.*',
    items: [
      { title: 'Theme worlds', body: 'Royal Palace, Midnight Palace, Garden and Minimal each have their own light, type, motion and scenes.' },
      { title: 'Draft, preview, publish', body: 'Edit privately, share a signed preview link, publish a snapshot and roll back in one click.' },
      { title: 'RSVP inside the invite', body: 'Guests reply where they read. Attending and pending counts land in your studio.' },
    ],
  },
  theme_showcase: {
    headline: 'Four worlds|to begin with',
    body: 'Each theme is its own composition. Choose one per celebration, then make it yours.',
  },
  how_it_works: {
    headline: 'From blank page|to *guest list*',
    steps: [
      { title: 'Choose a world', body: 'Royal Palace, Midnight Palace, Garden Soirée or Modern Minimal.' },
      { title: 'Compose the story', body: 'Couple, functions, gallery and RSVP. Reorder and hide sections freely.' },
      { title: 'Send the link', body: 'Publish to /invite/your-names and share it anywhere.' },
    ],
  },
  pricing_or_cta: {
    headline: 'Your guests are waiting|for *the call.*',
    cta_label: 'Open the Studio',
    cta_href: '/admin',
  },
  footer: { text: 'The invitation studio for celebrations that deserve an entrance.' },
}

function ArrowIcon() {
  return (
    <svg className="arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 8h11M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SmartLink({ to, className, children }: { to: string; className?: string; children: React.ReactNode }) {
  if (/^https?:/.test(to)) {
    return (
      <a href={to} className={className}>
        {children}
      </a>
    )
  }
  return (
    <Link to={to} className={className} viewTransition data-magnetic={className?.includes('site-btn--gold') ? '' : undefined}>
      {children}
    </Link>
  )
}

function useReducedMotion() {
  const [reduced] = useState(prefersReducedMotion)
  return reduced
}

/* ——— Hero: a scroll-driven film through the palace ——— */
const PalaceFilm = lazy(() => import('../site/PalaceFilm'))

type Chapter = { in: [number, number]; out: [number, number] }
const CHAPTERS: Chapter[] = [
  { in: [-2, -1], out: [0.035, 0.09] },
  { in: [0.12, 0.16], out: [0.27, 0.31] },
  { in: [0.36, 0.4], out: [0.5, 0.54] },
  { in: [0.6, 0.64], out: [0.76, 0.8] },
  { in: [0.86, 0.92], out: [2, 3] },
]

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const span = (p: number, [a, b]: [number, number]) => clamp01((p - a) / (b - a))

function supportsWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

function FilmHero({ content }: { content: Record<string, any> }) {
  const root = useRef<HTMLElement>(null)
  const progress = useRef(0)
  const reduced = useReducedMotion()
  const [webgl] = useState(supportsWebGL)
  const [ready, setReady] = useState(false)
  const [inView, setInView] = useState(true)
  const onReady = useCallback(() => setReady(true), [])
  const cinematic = !reduced && webgl

  useEffect(() => {
    const el = root.current
    if (!el || !cinematic) return
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: '200px' })
    io.observe(el)
    const { gsap } = ensureGsap()
    const chapters = gsap.utils.toArray<HTMLElement>('.film__chapter', el)
    const rail = el.querySelector<HTMLElement>('.film__rail span')
    const scrim = el.querySelector<HTMLElement>('.film__scrim')
    const proxy = { p: 0 }
    const apply = () => {
      const p = proxy.p
      progress.current = p
      chapters.forEach((node, i) => {
        const c = CHAPTERS[i]
        const o = span(p, c.in) * (1 - span(p, c.out))
        node.style.opacity = o.toFixed(3)
        node.style.transform = `translate3d(0, ${((1 - o) * (p < c.out[0] ? 24 : -24)).toFixed(1)}px, 0)`
        node.style.visibility = o < 0.01 ? 'hidden' : 'visible'
        node.style.pointerEvents = o > 0.6 ? 'auto' : 'none'
      })
      if (rail) rail.style.transform = `scaleY(${p.toFixed(4)})`
      if (scrim) scrim.style.opacity = (clamp01((p - 0.5) / 0.2) * 0.85).toFixed(3)
    }
    apply()
    const ctx = gsap.context(() => {
      gsap.to(proxy, {
        p: 1,
        ease: 'none',
        onUpdate: apply,
        scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.8 },
      })
      gsap.from('.film__chapter--intro .line-mask > span', { yPercent: 110, duration: 1.3, stagger: 0.1, ease: EASE.out, delay: 0.1 })
      gsap.from('.film__chapter--intro .lede, .film__chapter--intro .film__ctas', { opacity: 0, y: 14, duration: 1, stagger: 0.08, ease: EASE.out, delay: 0.45 })
    }, el)
    return () => {
      io.disconnect()
      ctx.revert()
    }
  }, [cinematic])

  const jumpTo = (p: number) => {
    const el = root.current
    if (!el) return
    scrollToY(el.offsetTop + (el.offsetHeight - window.innerHeight) * p, 2.6)
  }

  return (
    <section
      ref={root}
      className={`film${cinematic ? '' : ' is-static'}${ready ? ' is-ready' : ''}`}
      data-snap
      data-snap-steps={cinematic ? '0,0.215,0.45,0.7,1' : undefined}
      aria-labelledby="hero-title"
    >
      <div className="film__frame">
        <div className="film__poster" aria-hidden />
        {cinematic && (
          <Suspense fallback={null}>
            <PalaceFilm sample={SAMPLE_INVITES[0]} progress={progress} active={inView} onReady={onReady} />
          </Suspense>
        )}
        <div className="film__scrim" aria-hidden />

        <div className="wrap film__stage">
          <div className="film__chapter film__chapter--intro">
            <RichHeadline as="h1" id="hero-title" className="display-xl" text={content.headline} />
            <p className="lede">{content.subcopy}</p>
            <div className="film__ctas">
              <SmartLink to={content.cta_href || '/samples'} className="site-btn site-btn--gold site-btn--lg">
                {content.cta_label || 'View a sample invite'}
                <ArrowIcon />
              </SmartLink>
              <SmartLink to="/themes" className="site-btn site-btn--line site-btn--lg">
                Explore themes
              </SmartLink>
            </div>
            {reduced && webgl && getMotionPref() === 'system' && (
              <p className="film__motion-note">
                Your device asks for reduced motion, so the 3D film is paused.{' '}
                <button type="button" onClick={() => setMotionPref('full')}>
                  Play the full film
                </button>
              </p>
            )}
          </div>

          {cinematic && (
            <>
              <div className="film__chapter film__chapter--caption" aria-hidden>
                <p className="film__line">
                  A seal that <em>breaks.</em>
                </p>
                <p className="film__sub">Wax, foil and a lined envelope, opened by your guest's own scroll.</p>
              </div>
              <div className="film__chapter film__chapter--caption" aria-hidden>
                <p className="film__line">
                  Every line of the evening, <em>on the card.</em>
                </p>
                <p className="film__sub">Names, date, venue and each function, set in your theme's type.</p>
              </div>
              <div className="film__chapter film__chapter--caption" aria-hidden>
                <p className="film__line">
                  Then the doors open <em>onto the celebration.</em>
                </p>
                <p className="film__sub">Your guests follow the card through the arch, into the invitation itself.</p>
              </div>
              <div className="film__chapter film__chapter--final">
                <p className="film__line film__line--final">
                  Your evening, <em>opened like a film.</em>
                </p>
                <div className="film__ctas">
                  <SmartLink to="/themes" className="site-btn site-btn--gold site-btn--lg">
                    Choose your theme
                    <ArrowIcon />
                  </SmartLink>
                  <SmartLink to="/samples" className="site-btn site-btn--line site-btn--lg">
                    Open a sample
                  </SmartLink>
                </div>
              </div>
            </>
          )}
        </div>

        {cinematic && (
          <>
            <button type="button" className="film__hint" onClick={() => jumpTo(0.3)}>
              <span className="film__hint-line" aria-hidden />
              Scroll to break the seal
            </button>
            <div className="film__rail" aria-hidden>
              <span />
            </div>
            <button type="button" className="film__skip" onClick={() => jumpTo(1.04)}>
              Skip the film
            </button>
          </>
        )}
      </div>
    </section>
  )
}

/* ——— Guest journey: four live moments inside the phone ——— */
const SCENES: ComponentType<{ active: boolean; sample: SampleInvite }>[] = [RingScene, CallScene, TerraceScene, RsvpScene]

function Journey() {
  const root = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const reduced = useReducedMotion()
  const sample = SAMPLE_INVITES[0]

  useEffect(() => {
    const el = root.current
    if (!el || reduced) return
    const { gsap, ScrollTrigger } = ensureGsap()
    const n = GUEST_JOURNEY.length
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          el.style.setProperty('--journey-p', self.progress.toFixed(4))
          setActive(Math.min(n - 1, Math.floor(self.progress * n * 0.999)))
        },
      })
    }, el)
    return () => ctx.revert()
  }, [reduced])

  return (
    <section
      ref={root}
      className={`journey${reduced ? ' is-static' : ''}`}
      data-snap
      data-snap-steps={reduced ? undefined : '0,0.375,0.625,0.9'}
      aria-labelledby="journey-title"
      style={{ ['--journey-n' as string]: GUEST_JOURNEY.length }}
    >
      <div className="journey__pin">
        <div className="journey__ambient" aria-hidden>
          {GUEST_JOURNEY.map((s, i) => (
            <img key={s.key} src={s.image} alt="" className={i === active ? 'is-active' : ''} loading="lazy" />
          ))}
        </div>
        <div className="wrap journey__grid">
          <div className="journey__copy">
            <h2 id="journey-title" className="display-md journey__title">
              Four moments between <em>the link</em> and the yes.
            </h2>
            <ol className="journey__steps">
              {GUEST_JOURNEY.map((s, i) => (
                <li key={s.key} className={i === active ? 'is-active' : i < active ? 'is-past' : ''}>
                  <span className="journey__num">{i + 1}</span>
                  <div>
                    <h3>{s.label}</h3>
                    <p className="journey__step-title">{s.title}</p>
                    <p className="journey__step-body">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="journey__hint">Try it: every screen in the phone works.</p>
            <div className="journey__progress" aria-hidden>
              <span />
            </div>
          </div>
          <div className="journey__device-wrap">
            <div className="journey__device">
              <div className="journey__screen">
                {SCENES.map((Scene, i) => (
                  <div
                    key={GUEST_JOURNEY[i].key}
                    className={`journey__layer${i === active ? ' is-active' : i < active ? ' is-past' : ''}`}
                    inert={!reduced && i !== active}
                  >
                    <Scene active={reduced || i === active} sample={sample} />
                  </div>
                ))}
              </div>
              <span className="journey__notch" aria-hidden />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ——— Value props ——— */
function Values({ content }: { content: Record<string, any> }) {
  const root = useRef<HTMLElement>(null)
  const items: { title: string; body: string }[] = content.items || []
  useReveals(root, [], { bounce: true, replay: true })
  return (
    <section ref={root} className="sec sec--paper values" data-snap aria-labelledby="values-title">
      <div className="wrap values__grid">
        <figure className="values__visual" data-reveal>
          <div className="values__arch photo-frame">
            <img src="/invitation/stage-source.jpg" alt="A floral wedding stage with a gold settee and chandeliers" loading="lazy" />
          </div>
        </figure>
        <div className="values__copy">
          <div data-reveal="lines">
            <RichHeadline id="values-title" className="display-lg" text={content.headline || FALLBACK.value_props.headline} />
          </div>
          <ul className="values__list" data-reveal="stagger" data-reveal-delay="0.15">
            {items.map((item, i) => (
              <li key={i} className="liquid-glass liquid-glass--light">
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

/* ——— Theme worlds: horizontal travel driven by vertical scroll ——— */
function Worlds({ content }: { content: Record<string, any> }) {
  const catalog = listThemes()
  const designs = useDesigns()
  const prices = Object.fromEntries(designs.map((d) => [d.slug, money(d.price, d.currency)]))
  const root = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const [wide] = useState(() => window.matchMedia('(min-width: 761px)').matches)
  useReveals(root, [], { bounce: true, replay: true })

  useEffect(() => {
    const el = root.current
    const rail = track.current
    if (!el || !rail || reduced) return
    const { gsap, ScrollTrigger } = ensureGsap()
    const mm = gsap.matchMedia()
    mm.add('(min-width: 761px)', () => {
      const distance = () => Math.max(0, rail.scrollWidth - rail.clientWidth)
      const travel = gsap.to(rail, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top top',
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
        },
      })
      // Flat cards only: a 3D swing lets a card's near edge grow over its neighbour and, mid-scrub, fill the screen.
      gsap.utils.toArray<HTMLElement>('.worlds__card, .worlds__end', el).forEach((card) => {
        const along = { trigger: card, containerAnimation: travel, start: 'left right', end: 'right left', scrub: true }
        gsap.to(card, {
          keyframes: { scale: [0.9, 1, 0.9], opacity: [0.55, 1, 0.55], easeEach: 'sine.inOut' },
          ease: 'none',
          scrollTrigger: along,
        })
        ScrollTrigger.create({
          trigger: card,
          containerAnimation: travel,
          start: 'left 62%',
          end: 'right 38%',
          toggleClass: 'is-center',
        })
        const img = card.querySelector('.worlds__img img')
        if (img) gsap.fromTo(img, { xPercent: -7 }, { xPercent: 7, ease: 'none', scrollTrigger: along })
        const float = card.querySelector('.worlds__float')
        if (float) gsap.fromTo(float, { xPercent: 40, rotation: 6 }, { xPercent: -40, rotation: -4, ease: 'none', scrollTrigger: along })
        const meta = card.querySelector('.worlds__meta')
        if (meta) gsap.fromTo(meta, { xPercent: 6 }, { xPercent: -4, ease: 'none', scrollTrigger: along })
      })
    })
    return () => mm.revert()
  }, [reduced])

  return (
    <section
      ref={root}
      className={`worlds${reduced ? ' is-static' : ''}`}
      aria-labelledby="worlds-title"
      id="themes"
      data-snap
      data-snap-steps={!reduced && wide ? '0,0.25,0.5,0.75,1' : undefined}
    >
      <div className="wrap worlds__head">
        <div data-reveal="lines">
          <RichHeadline id="worlds-title" className="display-lg" text={content.headline || FALLBACK.theme_showcase.headline} />
        </div>
        <p className="lede" data-reveal data-reveal-delay="0.1">
          {content.body}
        </p>
      </div>
      <div ref={track} className="worlds__track">
        {THEME_WORLDS.map((w) => {
          const def = catalog.find((t) => t.slug === w.slug)
          return (
            <article
              key={w.slug}
              className={`worlds__card worlds__card--${w.palette.tone}`}
              style={worldVars(w) as CSSProperties}
              data-cursor="View"
            >
              <div className="worlds__img">
                <img src={w.scene} alt="" loading="lazy" decoding="async" />
              </div>
              <div className="worlds__shade" aria-hidden />
              <div className="worlds__sweep" aria-hidden />
              <div className="worlds__float" aria-hidden>
                <InviteCardFront sample={sampleForTheme(w.slug)} />
              </div>
              <div className="liquid-glass worlds__meta">
                <p className="worlds__index">
                  {w.index} / {String(THEME_WORLDS.length).padStart(2, '0')}
                </p>
                <h3>{def?.name}</h3>
                <p className="worlds__mood">{w.mood}</p>
                <p className="worlds__best">Best for {w.bestFor.charAt(0).toLowerCase() + w.bestFor.slice(1)}</p>
                {prices[w.slug] && <p className="worlds__price">{prices[w.slug]}</p>}
                <div className="worlds__links">
                  <Link to={`/themes/${w.slug}`} className="site-btn site-btn--gold" viewTransition data-magnetic>
                    Explore the design
                    <ArrowIcon />
                  </Link>
                  <Link to={`/invite/demo?theme=${w.slug}`} className="site-btn site-btn--line">
                    Preview live
                  </Link>
                </div>
              </div>
            </article>
          )
        })}
        <Link to="/themes" className="liquid-glass worlds__end" viewTransition>
          <span className="worlds__end-title">See every theme in detail</span>
          <span className="worlds__end-arrow">
            <ArrowIcon />
          </span>
        </Link>
      </div>
    </section>
  )
}

/* ——— How it works ——— */
function Steps({ content }: { content: Record<string, any> }) {
  const root = useRef<HTMLElement>(null)
  const steps: { title: string; body: string }[] = content.steps || []
  const reduced = useReducedMotion()
  useReveals(root, [], { bounce: true, replay: true })

  useEffect(() => {
    const el = root.current
    if (!el || reduced) return
    const { gsap } = ensureGsap()
    const ctx = gsap.context(() => {
      gsap.from('.steps__line', {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 1.6,
        ease: EASE.inOut,
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 20%', toggleActions: 'restart none restart none' },
      })
    }, el)
    return () => ctx.revert()
  }, [reduced])

  return (
    <section ref={root} className="sec sec--paper steps" data-snap aria-labelledby="steps-title">
      <div className="wrap">
        <div className="sec-head">
          <div data-reveal="lines">
            <RichHeadline id="steps-title" className="display-lg" text={content.headline || FALLBACK.how_it_works.headline} />
          </div>
          <p className="lede" data-reveal data-reveal-delay="0.1">
            Most hosts publish their first invitation in an afternoon.
          </p>
        </div>
        <div className="steps__line" aria-hidden />
        <ol className="steps__list" data-reveal="stagger" data-reveal-delay="0.2">
          {steps.map((s, i) => (
            <li key={i} className="liquid-glass liquid-glass--light">
              <span className="steps__numeral">{['i', 'ii', 'iii', 'iv', 'v'][i] || i + 1}.</span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ——— Pricing ——— */
function PriceStrip() {
  const designs = useDesigns()
  const root = useRef<HTMLElement>(null)
  useReveals(root, [designs.length], { bounce: true, replay: true })

  if (!designs.length) return null

  return (
    <section ref={root} className="sec prices" data-snap aria-labelledby="prices-title">
      <div className="wrap">
        <div className="sec-head">
          <div data-reveal>
            <p className="kicker">Pricing</p>
            <h2 id="prices-title" className="display-lg">
              One payment. <em>Yours to share.</em>
            </h2>
          </div>
          <p className="lede" data-reveal data-reveal-delay="0.1">
            No subscription. Edit as often as you like and keep the link live until 90 days after the wedding.
          </p>
        </div>
        <div className="prices__grid" data-reveal="stagger" data-reveal-delay="0.15">
          {designs.map((d) => {
            const w = worldFor(d.slug)
            return (
            <Link
              key={d.slug}
              to={`/themes/${d.slug}`}
              className={`prices__card prices__card--${w.palette.tone}`}
              style={worldVars(w) as CSSProperties}
              data-cursor="View"
              viewTransition
            >
              <img src={d.art?.card || w.tall} alt="" loading="lazy" decoding="async" />
              <span className="prices__shade" aria-hidden />
              <span className="prices__sheen" aria-hidden />
              <span className="liquid-glass prices__body">
                <span className="prices__index">{w.index}</span>
                <span className="prices__name">{d.name}</span>
                <span className="prices__tag">{d.tagline}</span>
                <span className="prices__amount">
                  {money(d.price, d.currency)}
                  {d.compare_at_price && <s>{money(d.compare_at_price, d.currency)}</s>}
                </span>
              </span>
            </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ——— Finale: walk through the palace arch ——— */
function Finale({ content }: { content: Record<string, any> }) {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const el = root.current
    if (!el || reduced) return
    const { gsap } = ensureGsap()
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 1 },
      })
      tl.fromTo('.finale__sky', { scale: 1.28, yPercent: 4 }, { scale: 1.06, yPercent: 0, duration: 1 }, 0)
        .fromTo('.finale__couple', { scale: 0.78, yPercent: 14, opacity: 0.4 }, { scale: 1, yPercent: 0, opacity: 1, duration: 0.7, ease: 'power2.out' }, 0.05)
        .fromTo('.finale__lantern--a', { yPercent: 60 }, { yPercent: -180, duration: 1 }, 0)
        .fromTo('.finale__lantern--b', { yPercent: 120 }, { yPercent: -260, duration: 1 }, 0)
        .fromTo('.finale__lantern--c', { yPercent: 80 }, { yPercent: -140, duration: 1 }, 0)
        .fromTo('.finale__birds', { xPercent: -30, yPercent: 20 }, { xPercent: 60, yPercent: -40, duration: 1 }, 0)
        .fromTo('.finale__shade', { opacity: 0.2 }, { opacity: 1, duration: 0.4 }, 0.5)
        .fromTo('.finale__copy .line-mask > span', { yPercent: 110 }, { yPercent: 0, duration: 0.25, stagger: 0.06, ease: 'power3.out' }, 0.55)
        .fromTo('.finale__ctas', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.2 }, 0.75)
    }, el)
    return () => ctx.revert()
  }, [reduced])

  return (
    <section ref={root} className={`finale${reduced ? ' is-static' : ''}`} data-snap data-snap-steps={reduced ? undefined : '1'} aria-labelledby="finale-title">
      <div className="finale__frame">
        <img className="finale__sky" src="/invitation/royal/Sunset-Terrace.webp" alt="" loading="lazy" decoding="async" />
        <img className="finale__birds" src="/invitation/royal/Pink-Birds.webp" alt="" loading="lazy" />
        <img className="finale__lantern finale__lantern--a" src="/invitation/royal/fanush-lantern.png" alt="" loading="lazy" />
        <img className="finale__lantern finale__lantern--b" src="/invitation/royal/fanush-lantern.png" alt="" loading="lazy" />
        <img className="finale__lantern finale__lantern--c" src="/invitation/royal/fanush-lantern.png" alt="" loading="lazy" />
        <img className="finale__couple" src="/invitation/couple-cutout.png" alt="" loading="lazy" decoding="async" />
        <div className="finale__shade" aria-hidden />
        <div className="wrap finale__copy">
          <RichHeadline id="finale-title" className="display-xl" text={content.headline || FALLBACK.pricing_or_cta.headline} />
          <div className="finale__ctas">
            <SmartLink to="/themes" className="site-btn site-btn--gold site-btn--lg">
              Choose your theme
              <ArrowIcon />
            </SmartLink>
            {content.cta_href && !String(content.cta_href).startsWith('/admin') ? (
              <SmartLink to={content.cta_href} className="site-btn site-btn--line site-btn--lg">
                {content.cta_label}
              </SmartLink>
            ) : (
              <SmartLink to="/pricing" className="site-btn site-btn--line site-btn--lg">
                See pricing
              </SmartLink>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

type SiteMeta = {
  seo?: { title?: string; description?: string; image?: string }
  social?: Record<string, string>
}

export function MarketingHome() {
  const [preview] = useState(() => new URLSearchParams(window.location.search).has('preview') && !!localStorage.getItem('wb_admin_token'))
  const [sections, setSections] = useState<SiteSection[] | null>(null)
  const [meta, setMeta] = useState<SiteMeta>({})
  usePageMeta(meta.seo?.title || undefined, meta.seo?.description || undefined, { image: meta.seo?.image || undefined, noindex: preview })
  useSectionPager(!!sections)

  useEffect(() => {
    let alive = true
    void (preview ? fetchSitePreview() : fetchSite())
      .then((site) => {
        if (!alive) return
        setSections((site.sections || []).filter((s: SiteSection) => s.enabled))
        setMeta(site.settings?.meta || {})
      })
      .catch(() => {
        if (alive) setSections([])
      })
    return () => {
      alive = false
    }
  }, [preview])

  useEffect(() => {
    if (!preview) return
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      if (e.data?.type === 'wb-site-draft') {
        setSections((e.data.sections || []).filter((s: SiteSection) => s.enabled))
        setMeta(e.data.meta || {})
      } else if (e.data?.type === 'wb-site-focus') {
        const target = String(e.data.target || '')
        if (target === 'top') return scrollToY(0, 0.8)
        const el = target === 'footer' ? document.querySelector('.site-footer') : document.getElementById(target)?.closest('section')
        if (el) scrollToY(el.getBoundingClientRect().top + window.scrollY, 0.8)
      }
    }
    window.addEventListener('message', onMessage)
    window.parent?.postMessage({ type: 'wb-site-preview-ready' }, window.location.origin)
    return () => window.removeEventListener('message', onMessage)
  }, [preview])

  // Pinned sections measure themselves; re-measure once fonts and images have settled.
  useEffect(() => {
    if (!sections) return
    const { ScrollTrigger } = ensureGsap()
    const refresh = () => ScrollTrigger.refresh()
    void document.fonts?.ready.then(refresh)
    window.addEventListener('load', refresh)
    const t = window.setTimeout(refresh, 600)
    return () => {
      window.removeEventListener('load', refresh)
      window.clearTimeout(t)
    }
  }, [sections])

  const content = (type: string) => {
    const fromCms = sections?.find((s) => s.theme_section_type === type)?.content
    return { ...FALLBACK[type], ...(fromCms || {}) }
  }
  const enabled = (type: string) => !sections || sections.length === 0 || sections.some((s) => s.theme_section_type === type)

  if (!sections) {
    return (
      <SiteShell>
        <section className="film film--boot" aria-busy="true" />
      </SiteShell>
    )
  }

  return (
    <SiteShell footerNote={content('footer').text} social={meta.social}>
      {enabled('hero') && <FilmHero content={content('hero')} />}
      <Journey />
      {enabled('value_props') && <Values content={content('value_props')} />}
      {enabled('theme_showcase') && <Worlds content={content('theme_showcase')} />}
      {enabled('how_it_works') && <Steps content={content('how_it_works')} />}
      <PriceStrip />
      {enabled('pricing_or_cta') && <Finale content={content('pricing_or_cta')} />}
    </SiteShell>
  )
}
