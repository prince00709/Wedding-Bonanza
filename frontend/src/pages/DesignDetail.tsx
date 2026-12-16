import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { SiteShell } from '../site/SiteShell'
import { usePageMeta } from '../site/usePageMeta'
import { EASE, ensureGsap, prefersReducedMotion } from '../site/motion'
import { useSectionPager } from '../site/useSectionPager'
import { InviteCardBack, InviteCardFront } from '../site/InviteCard'
import { sampleForTheme, worldFor, worldVars } from '../site/siteData'
import { getTheme } from '../themes/registry'
import { fetchCheckoutOptions, fetchDesign, money, type Addon, type Design } from '../lib/commerce'
import './account/portal.css'
import './design-detail.css'

const FAQ: [string, string][] = [
  ['When do I pay?', 'Once, at checkout. There is no subscription. You can edit your invitation as often as you like afterwards.'],
  ['How do guests open it?', 'You get one link, for example weddingbonanza.com/i/nadia-arif. Guests tap it on WhatsApp or Messenger and the invitation opens in their browser. No app needed.'],
  ['How long does the link stay live?', 'Until 90 days after your wedding date, so guests can come back for photos. The extended validity extra keeps it live for a full year.'],
  ['Can I change the link?', 'Yes. Choose your own address from your account. The old link keeps forwarding to the new one.'],
  ['What if I need a refund?', 'If you have not published yet, ask within 7 days for a full refund. See the refund policy for details.'],
]

export function DesignDetail() {
  const { slug = '' } = useParams()
  const [design, setDesign] = useState<Design | null>(null)
  const [addons, setAddons] = useState<Addon[]>([])
  const [missing, setMissing] = useState(false)
  const [step, setStep] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  usePageMeta(design ? `${design.name} wedding invitation` : 'Design', design?.description || undefined, { image: design?.art?.cover })
  useSectionPager(!!design)

  const world = worldFor(slug)
  const theme = getTheme(slug)
  const sample = sampleForTheme(slug)

  useEffect(() => {
    setDesign(null)
    setMissing(false)
    fetchDesign(slug)
      .then(setDesign)
      .catch(() => setMissing(true))
    fetchCheckoutOptions()
      .then((o) => setAddons(o.addons))
      .catch(() => undefined)
  }, [slug])

  useEffect(() => {
    const el = root.current
    if (!el || !design || prefersReducedMotion()) return
    const { gsap } = ensureGsap()
    const ctx = gsap.context(() => {
      gsap
        .timeline({ defaults: { ease: EASE.out } })
        .from('.dd-hero .line-mask > span', { yPercent: 112, duration: 1.2, stagger: 0.09 }, 0.05)
        .from('.dd-hero__meta > *', { opacity: 0, y: 18, duration: 0.95, stagger: 0.07 }, 0.35)
        .from('.dd-hero__card', { opacity: 0, yPercent: 16, rotation: 5, duration: 1.6 }, 0.25)
      gsap.fromTo('.dd-hero__art img', { scale: 1.16 }, { scale: 1.02, ease: 'none', scrollTrigger: { trigger: '.dd-hero', start: 'top top', end: 'bottom top', scrub: true } })
      gsap.to('.dd-hero__art', { yPercent: 16, ease: 'none', scrollTrigger: { trigger: '.dd-hero', start: 'top top', end: 'bottom top', scrub: true } })
      gsap.to('.dd-hero__card', { yPercent: -18, ease: 'none', scrollTrigger: { trigger: '.dd-hero', start: 'top top', end: 'bottom top', scrub: true } })

      // Showcase: the card turns over while the three notes change.
      const show = el.querySelector<HTMLElement>('.dd-show')
      if (show) {
        const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } })
        tl.to('.dd-show__flip', { rotationY: 180, duration: 1 }, 0.1)
          .fromTo('.dd-show__backdrop img', { scale: 1.2, yPercent: 6 }, { scale: 1, yPercent: -6, duration: 2, ease: 'none' }, 0)
          .to('.dd-show__card', { scale: 0.86, xPercent: -8, duration: 0.8 }, 1.1)
          .from('.dd-show__chip', { opacity: 0, scale: 0.4, y: 30, duration: 0.6, stagger: 0.08, ease: 'back.out(1.6)' }, 1.25)
          .set({}, {}, 2)
        gsap.timeline({
          scrollTrigger: {
            trigger: show,
            start: 'top top',
            end: () => `+=${window.innerHeight * 2}`,
            pin: true,
            scrub: 0.7,
            invalidateOnRefresh: true,
            onUpdate: (self) => setStep(Math.min(2, Math.round(self.progress * 2))),
          },
        }).add(tl)
      }

      gsap.utils.toArray<HTMLElement>('.dd-reveal').forEach((node) => {
        gsap.from(node, { opacity: 0, y: 40, duration: 1.1, ease: EASE.out, scrollTrigger: { trigger: node, start: 'top 86%', once: true } })
      })
      gsap.utils.toArray<HTMLElement>('.dd-stagger').forEach((node) => {
        gsap.from(node.children, { opacity: 0, y: 36, duration: 1, ease: EASE.out, stagger: { each: 0.1, ease: 'power1.in' }, scrollTrigger: { trigger: node, start: 'top 86%', once: true } })
      })
      gsap.fromTo('.dd-scene', { clipPath: 'inset(12% 10% 12% 10% round 24px)' }, { clipPath: 'inset(0% 0% 0% 0% round 24px)', duration: 1.5, ease: EASE.inOut, scrollTrigger: { trigger: '.dd-scene', start: 'top 82%', once: true } })
      gsap.fromTo('.dd-scene img', { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.dd-scene', start: 'top bottom', end: 'bottom top', scrub: true } })
    }, el)
    return () => ctx.revert()
  }, [design])

  if (missing) {
    return (
      <SiteShell>
        <div className="pt">
          <div className="wrap glass empty">
            <h1 className="pt-title">That design isn't available</h1>
            <p>It may have been retired. Have a look at the current worlds.</p>
            <Link to="/themes" className="site-btn site-btn--gold">
              See all designs
            </Link>
          </div>
        </div>
      </SiteShell>
    )
  }

  const cover = design?.art?.cover || world.scene
  const tall = design?.art?.card || world.tall
  const preview = `/invite/${design?.demo_slug || 'demo'}?theme=${slug}`
  const saving = design?.compare_at_price ? design.compare_at_price - design.price : 0
  const notes: [string, string][] = [
    ['The opening', world.hero],
    ['The type', world.type],
    ['The motion', world.motion],
  ]
  const swatches = [theme.tokens.color.brand, theme.tokens.color.accent, theme.tokens.color.surface, theme.tokens.color.ink, theme.tokens.color.blush]

  return (
    <SiteShell>
      <div ref={root} className={`dd world-tone world-tone--${world.palette.tone}`} style={worldVars(world) as CSSProperties}>
        <section className="dd-hero" data-snap aria-labelledby="dd-title">
          <div className="dd-hero__art" aria-hidden="true">
            <picture>
              <source media="(max-width: 700px)" srcSet={tall} />
              <img src={cover} alt="" />
            </picture>
          </div>
          <div className="wrap dd-hero__inner">
            <div className="dd-hero__copy">
              <Link to={`/themes?world=${slug}`} className="pt-back" viewTransition>
                ← All worlds
              </Link>
              <p className="kicker">
                {world.index} · {design?.category || 'Design'}
              </p>
              <h1 id="dd-title" className="display-xl">
                <span className="line-mask">
                  <span>{design?.name || '\u00a0'}</span>
                </span>
                {design?.tagline && (
                  <span className="line-mask">
                    <span>
                      <em>{design.tagline}</em>
                    </span>
                  </span>
                )}
              </h1>
              {design && (
                <div className="dd-hero__meta">
                  <p className="dd-price">
                    <strong>{money(design.price, design.currency)}</strong>
                    {design.compare_at_price && <s>{money(design.compare_at_price, design.currency)}</s>}
                    {saving > 0 && <span>Save {money(saving, design.currency)}</span>}
                  </p>
                  <div className="dd-ctas">
                    {design.is_purchasable ? (
                      <Link to={`/checkout?design=${design.slug}`} className="site-btn site-btn--gold site-btn--lg" data-magnetic>
                        Buy this design
                      </Link>
                    ) : (
                      <span className="site-btn site-btn--line site-btn--lg" aria-disabled="true">
                        Coming soon
                      </span>
                    )}
                    <a href={preview} target="_blank" rel="noreferrer" className="site-btn site-btn--line site-btn--lg">
                      Open the live preview
                    </a>
                  </div>
                </div>
              )}
            </div>
            <div className="dd-hero__card" aria-hidden>
              <InviteCardFront sample={sample} priority />
            </div>
          </div>
        </section>

        <section className="dd-show" data-snap data-snap-steps="0,0.5,1" aria-labelledby="dd-show-title">
          <div className="dd-show__backdrop" aria-hidden>
            <img src={tall} alt="" loading="lazy" decoding="async" />
          </div>
          <div className="wrap dd-show__inner">
            <div className="dd-show__copy">
              <p className="kicker">Inside {theme.name}</p>
              <h2 id="dd-show-title" className="display-lg">
                Turn it over, <em>read it slowly.</em>
              </h2>
              <ol className="dd-show__notes">
                {notes.map(([label, text], i) => (
                  <li key={label} className={i === step ? 'is-on' : ''}>
                    <span>{label}</span>
                    <p>{text}</p>
                  </li>
                ))}
              </ol>
            </div>
            <div className="dd-show__stage" aria-hidden>
              <div className="dd-show__card">
                <div className="dd-show__flip">
                  <div className="dd-show__face">
                    <InviteCardFront sample={sample} />
                  </div>
                  <div className="dd-show__face dd-show__face--back">
                    <InviteCardBack sample={sample} />
                  </div>
                </div>
              </div>
              <ul className="dd-show__chips">
                {swatches.map((hex, i) => (
                  <li key={`${hex}-${i}`} className="dd-show__chip" style={{ background: hex }} />
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="sec dd-get" data-snap>
          <div className="wrap dd-grid">
            <div>
              <p className="kicker dd-reveal">What you get</p>
              <h2 className="display-md dd-reveal">
                Everything your guests <em>need</em>, in one link
              </h2>
              <p className="lede dd-reveal" style={{ marginTop: '1.25rem' }}>
                {design?.description}
              </p>
              <ul className="dd-includes dd-stagger">
                {(design?.includes || []).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <figure className="dd-scene">
              <img src={tall} alt={`${design?.name || 'Design'} scene`} loading="lazy" />
            </figure>
          </div>
        </section>

        {addons.length > 0 && (
          <section className="sec sec--paper" data-snap>
            <div className="wrap">
              <div className="sec-head dd-reveal">
                <div>
                  <p className="kicker">Extras</p>
                  <h2 className="display-lg">
                    Add at <em>checkout</em>
                  </h2>
                </div>
                <p className="lede">All optional. Pick them when you buy, or skip them entirely.</p>
              </div>
              <div className="dd-addons dd-stagger">
                {addons.map((a) => (
                  <article key={a.key} className="dd-addon">
                    <h3>{a.name}</h3>
                    <p>{a.description}</p>
                    <strong>+{money(a.price)}</strong>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="sec dd-how" data-snap>
          <div className="wrap dd-grid dd-grid--how">
            <div className="dd-reveal">
              <p className="kicker">How it works</p>
              <h2 className="display-md">
                From checkout to <em>first RSVP</em> in an evening
              </h2>
            </div>
            <ol className="steps dd-stagger">
              <li>
                <span>
                  <strong>Buy the design.</strong> Pay by bKash, card or bank. Your invitation is ready instantly.
                </span>
              </li>
              <li>
                <span>
                  <strong>Customise it.</strong> Names, date, events, venues, family and photos, with a live preview.
                </span>
              </li>
              <li>
                <span>
                  <strong>Publish and share.</strong> Send your link on WhatsApp or Messenger, or print the QR code.
                </span>
              </li>
              <li>
                <span>
                  <strong>Watch the replies.</strong> RSVPs and guest counts arrive in your account.
                </span>
              </li>
            </ol>
          </div>
        </section>

        <section className="sec sec--paper" data-snap>
          <div className="wrap dd-faq">
            <div className="dd-reveal">
              <p className="kicker">Questions</p>
              <h2 className="display-md">Good to know</h2>
            </div>
            <div className="dd-reveal">
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {design?.is_purchasable && (
          <section className="sec dd-final" data-snap>
            <div className="dd-final__art" aria-hidden>
              <img src={cover} alt="" loading="lazy" decoding="async" />
            </div>
            <div className="wrap dd-reveal">
              <h2 className="display-lg">
                Ready when <em>you</em> are
              </h2>
              <Link to={`/checkout?design=${design.slug}`} className="site-btn site-btn--gold site-btn--lg" data-magnetic>
                Buy {design.name} · {money(design.price, design.currency)}
              </Link>
            </div>
          </section>
        )}
      </div>
    </SiteShell>
  )
}
