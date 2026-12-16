import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SiteShell } from '../site/SiteShell'
import { InviteCardFront } from '../site/InviteCard'
import { InviteOpening, type InviteOpeningHandle, type OpeningState } from '../site/InviteOpening'
import { SAMPLE_INVITES } from '../site/siteData'
import { getTheme } from '../themes/registry'
import { loadDesignsOnce, money, type Design } from '../lib/commerce'
import { usePageMeta } from '../site/usePageMeta'
import { EASE, ensureGsap, prefersReducedMotion } from '../site/motion'
import { useReveals } from '../site/useReveals'
import { useSectionPager } from '../site/useSectionPager'
import './samples.css'

function Arrow({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      className="arrow"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path d="M2 8h11M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const RECEIVE = [
  {
    title: 'An opening worth waiting for',
    body: 'A ring box, a wedding call or a single line of type. The first ten seconds set the tone of the evening.',
    image: '/invitation/call-hero-mobile.webp',
  },
  {
    title: 'Every function, in order',
    body: 'Mehndi to reception, each with its time, venue and a map. Guests never scroll a group chat again.',
    image: '/invitation/royal/event-wedding.webp',
  },
  {
    title: 'A reply in one tap',
    body: 'RSVP lives inside the invitation. Names, headcount and notes arrive in your studio as they come in.',
    image: '/invitation/royal/gallery-2.png',
  },
]

export function SampleInvites() {
  const [index, setIndex] = useState(0)
  const [state, setState] = useState<OpeningState>('closed')
  const opening = useRef<InviteOpeningHandle>(null)
  const sample = SAMPLE_INVITES[index]
  const [designs, setDesigns] = useState<Design[]>([])
  const design = designs.find((d) => d.slug === sample.theme)

  usePageMeta('Sample invitations', 'Open real sample wedding invitations: break the seal, unfold the card and step into the live celebration.')
  const page = useRef<HTMLDivElement>(null)
  useSectionPager()
  useReveals(page, [])

  useEffect(() => {
    const el = page.current
    if (!el || prefersReducedMotion()) return
    const { gsap } = ensureGsap()
    const ctx = gsap.context(() => {
      gsap
        .timeline({ defaults: { ease: EASE.out } })
        .from('.samples-meta__title .line-mask > span', { yPercent: 112, duration: 1.2, stagger: 0.1 }, 0.1)
        .from('.samples-meta__lede, .samples-meta__now, .samples-meta__controls, .samples-meta__ctas, .samples-buy', { opacity: 0, y: 24, duration: 1, stagger: 0.07 }, 0.4)
        .from('.samples-stage', { opacity: 0, y: 60, scale: 0.94, duration: 1.6 }, 0.2)
        .from('.samples-thumb', { opacity: 0, y: 40, duration: 1, stagger: 0.08 }, 0.7)
    }, el)
    return () => ctx.revert()
  }, [])

  useEffect(() => {
    let alive = true
    loadDesignsOnce()
      .then((list) => alive && setDesigns(list))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const go = useCallback((dir: 1 | -1) => {
    setState('closed')
    setIndex((i) => (i + dir + SAMPLE_INVITES.length) % SAMPLE_INVITES.length)
  }, [])

  const choose = (i: number) => {
    if (i === index) return
    setState('closed')
    setIndex(i)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  return (
    <SiteShell>
      <div ref={page}>
      <section className={`samples-hero samples-hero--${sample.theme}`} data-snap aria-labelledby="samples-title">
        <div className="wrap samples-hero__grid">
          <div className="samples-meta">
            <h1 id="samples-title" className="display-lg samples-meta__title">
              <span className="line-mask">
                <span>Break the seal.</span>
              </span>
              <span className="line-mask">
                <span>
                  <em>Open the evening.</em>
                </span>
              </span>
            </h1>
            <p className="lede samples-meta__lede">
              Every sample is a real theme with real content. Open the envelope, unfold the card, then step into the live
              invitation your guests would receive.
            </p>

            <div key={sample.id} className="samples-meta__now" aria-live="polite">
              <p className="samples-meta__count">
                <span>{String(index + 1).padStart(2, '0')}</span> / {String(SAMPLE_INVITES.length).padStart(2, '0')}
              </p>
              <h2 className="samples-meta__edition">{sample.edition}</h2>
              <p className="samples-meta__note">{sample.note}</p>
              <p className="samples-meta__facts">
                {sample.partnerA} &amp; {sample.partnerB} · {sample.dateLine.replace(/ /g, '')} · {sample.events.length}{' '}
                {sample.events.length === 1 ? 'event' : 'events'}
              </p>
            </div>

            <div className="samples-meta__controls">
              <button type="button" className="samples-round" onClick={() => go(-1)} aria-label="Previous sample">
                <Arrow flip />
              </button>
              <button type="button" className="samples-round" onClick={() => go(1)} aria-label="Next sample">
                <Arrow />
              </button>
              {state === 'closed' ? (
                <button type="button" className="site-btn site-btn--line" onClick={() => opening.current?.open()}>
                  Open this invitation
                </button>
              ) : state === 'opening' ? (
                <button type="button" className="site-btn site-btn--quiet" onClick={() => opening.current?.skip()}>
                  Skip the animation
                </button>
              ) : (
                <button type="button" className="site-btn site-btn--line" onClick={() => opening.current?.close()}>
                  Close it again
                </button>
              )}
            </div>

            <div className="samples-meta__ctas">
              <Link
                to={`/invite/demo?theme=${sample.theme}`}
                className={`site-btn site-btn--gold site-btn--lg${state === 'open' ? ' is-ready' : ''}`}
                viewTransition
              >
                Enter the celebration
                <Arrow />
              </Link>
              <Link to={`/themes/${sample.theme}`} className="text-link" viewTransition>
                About {getTheme(sample.theme).name}
              </Link>
            </div>

            {design && (
              <div className="samples-buy">
                <p className="samples-buy__price">
                  <strong>{money(design.price, design.currency)}</strong>
                  {design.compare_at_price ? <s>{money(design.compare_at_price, design.currency)}</s> : null}
                  <span>one payment · {design.name}</span>
                </p>
                <div className="samples-buy__ctas">
                  <Link to={`/checkout?design=${design.slug}`} className="site-btn site-btn--line" data-magnetic viewTransition>
                    Buy this design
                  </Link>
                  <Link to={`/themes/${design.slug}`} className="text-link" viewTransition>
                    What you can customise
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="samples-stage">
            <div key={sample.id} className="samples-stage__in">
              <InviteOpening ref={opening} sample={sample} mode="tap" onStateChange={setState} />
            </div>
          </div>
        </div>

        <div className="wrap samples-thumbs" role="group" aria-label="Choose a sample">
          {SAMPLE_INVITES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`samples-thumb${i === index ? ' is-active' : ''}`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => choose(i)}
            >
              <span className="samples-thumb__card" aria-hidden>
                <InviteCardFront sample={s} />
              </span>
              <span className="samples-thumb__label">
                <span>{String(i + 1).padStart(2, '0')}</span>
                {s.edition}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="sec sec--paper receive" data-snap aria-labelledby="receive-title">
        <div className="wrap">
          <div className="sec-head">
            <h2 id="receive-title" className="display-lg" data-reveal="lines">
              <span className="line-mask">
                <span>More than a card.</span>
              </span>
              <span className="line-mask">
                <span>
                  <em>An evening.</em>
                </span>
              </span>
            </h2>
            <p className="lede" data-reveal>
              One link opens the whole celebration on any phone. No app, no download, no login.
            </p>
          </div>
          <ol className="receive__list" data-reveal="stagger">
            {RECEIVE.map((r) => (
              <li key={r.title}>
                <div className="photo-frame receive__img">
                  <img src={r.image} alt="" loading="lazy" decoding="async" />
                </div>
                <h3>{r.title}</h3>
                <p>{r.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="sec samples-close" data-snap aria-labelledby="samples-close-title">
        <div className="wrap samples-close__inner">
          <h2 id="samples-close-title" className="display-lg" data-reveal="lines">
            <span className="line-mask">
              <span>
                Ready to write <em>your own?</em>
              </span>
            </span>
          </h2>
          <div className="samples-close__ctas" data-reveal>
            <Link to="/themes" className="site-btn site-btn--gold site-btn--lg" viewTransition>
              Choose a theme
              <Arrow />
            </Link>
            <Link to="/pricing" className="site-btn site-btn--line site-btn--lg" viewTransition>
              See pricing
            </Link>
          </div>
        </div>
      </section>
      </div>
    </SiteShell>
  )
}
