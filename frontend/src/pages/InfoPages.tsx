import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SiteShell } from '../site/SiteShell'
import { usePageMeta } from '../site/usePageMeta'
import { useReveals } from '../site/useReveals'
import { useSectionPager } from '../site/useSectionPager'
import { THEME_WORLDS, worldFor, worldVars } from '../site/siteData'
import { apiError } from '../lib/api'
import { fetchCheckoutOptions, fetchDesigns, money, sendContact, type Addon, type Design } from '../lib/commerce'
import './account/portal.css'
import './info-pages.css'

const UPDATED = '17 December 2026'

const INCLUDED = [
  'Your names, date and every function in order',
  'RSVP with headcount and notes, counted for you',
  'A map and directions for each venue',
  'Photo gallery and your story',
  'One link for WhatsApp, Messenger and a printed QR',
  'Edit as often as you like until the wedding',
  'Live until 90 days after the wedding',
  'Opens on any phone. No app, no login',
]

export function Pricing() {
  usePageMeta('Pricing', 'One payment per wedding invitation design. Optional extras for music, a custom link, longer validity and no branding.')
  const [designs, setDesigns] = useState<Design[] | null>(null)
  const [addons, setAddons] = useState<Addon[]>([])
  const [lit, setLit] = useState(0)
  const [cardsReady, setCardsReady] = useState(false)
  const page = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  useSectionPager()
  useReveals(page, [addons.length > 0], { bounce: true, replay: true })

  useEffect(() => {
    const order = (slug: string) => {
      const i = THEME_WORLDS.findIndex((w) => w.slug === slug)
      return i < 0 ? 99 : i
    }
    fetchDesigns({ sort: 'price_desc' })
      .then((r) => setDesigns([...r.data].sort((a, b) => order(a.slug) - order(b.slug))))
      .catch(() => setDesigns([]))
    fetchCheckoutOptions()
      .then((o) => setAddons(o.addons))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    const grid = gridRef.current
    if (!grid || !designs) return
    let live = true
    const imgs = Array.from(grid.querySelectorAll('img'))
    const decoded = Promise.all(imgs.map((img) => img.decode().catch(() => undefined)))
    const timeout = new Promise((r) => setTimeout(r, 1400))
    Promise.race([decoded, timeout]).then(() => live && setCardsReady(true))
    return () => {
      live = false
    }
  }, [designs])

  return (
    <SiteShell>
      <div ref={page} className="pr">
        <section className="pr-hero" data-snap aria-labelledby="pricing-title">
          <div className="pr-hero__bg" aria-hidden>
            {THEME_WORLDS.map((w, i) => (
              <img key={w.slug} src={w.scene} alt="" className={i === lit ? 'is-lit' : ''} decoding="async" />
            ))}
          </div>
          <div className="wrap">
            <div className="pr-hero__head">
              <div>
                <span className="kicker">Pricing</span>
                <h1 id="pricing-title" className="display-xl">
                  <span className="line-mask">
                    <span>One payment.</span>
                  </span>
                  <span className="line-mask">
                    <span>
                      <em>No subscription.</em>
                    </span>
                  </span>
                </h1>
              </div>
              <p className="lede pr-hero__lede">
                Pay once for the world you love. Edit as often as you like, share with everyone, and keep it live until 90 days
                after the wedding.
              </p>
            </div>

            <div ref={gridRef} className={`pr-grid${cardsReady ? ' is-ready' : ''}`}>
              {(designs || []).map((d, i) => {
                const w = worldFor(d.slug)
                return (
                  <article
                    key={d.slug}
                    className={`pr-card pr-card--${w.palette.tone}${d.featured ? ' is-featured' : ''}`}
                    style={{ ...worldVars(w), '--i': i } as CSSProperties}
                    onPointerEnter={() => setLit(Math.max(0, THEME_WORLDS.indexOf(w)))}
                    onFocus={() => setLit(Math.max(0, THEME_WORLDS.indexOf(w)))}
                  >
                    <div className="pr-card__art" aria-hidden>
                      <img src={d.art?.card || w.tall} alt="" decoding="async" />
                    </div>
                    <div className="pr-card__shade" aria-hidden />
                    <div className="pr-card__sheen" aria-hidden />
                    {d.featured && <span className="pr-card__badge liquid-glass">Featured</span>}
                    <div className="pr-card__body liquid-glass">
                      <p className="pr-card__cat">
                        <span>{w.index}</span> {d.category}
                      </p>
                      <h2>{d.name}</h2>
                      <p className="pr-card__tag">{d.tagline}</p>
                      <p className="pr-card__price">
                        <strong>{money(d.price, d.currency)}</strong>
                        {d.compare_at_price && <s>{money(d.compare_at_price, d.currency)}</s>}
                      </p>
                      <ul>
                        {d.includes.slice(0, 4).map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                      <div className="pr-card__ctas">
                        <Link to={`/checkout?design=${d.slug}`} className="site-btn site-btn--gold" data-magnetic>
                          Buy now
                        </Link>
                        <Link to={`/themes/${d.slug}`} className="text-link" viewTransition>
                          Details
                        </Link>
                      </div>
                    </div>
                  </article>
                )
              })}
              {!designs && [0, 1, 2, 3].map((i) => <div key={i} className="skeleton pr-card" />)}
            </div>
          </div>
        </section>

        <section className="sec sec--paper pr-included" data-snap aria-labelledby="included-h">
          <div className="wrap pr-included__grid">
            <div>
              <p className="kicker">In every design</p>
              <h2 id="included-h" className="display-lg" data-reveal="lines">
                <span className="line-mask">
                  <span>Everything a guest</span>
                </span>
                <span className="line-mask">
                  <span>
                    needs, <em>included.</em>
                  </span>
                </span>
              </h2>
            </div>
            <ul className="pr-included__list liquid-glass liquid-glass--light" data-reveal="stagger">
              {INCLUDED.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        </section>

        {addons.length > 0 && (
          <section className="sec sec--paper pr-extras-sec" data-snap aria-labelledby="extras-h">
            <div className="wrap pr-extras">
              <div className="pr-extras__head">
                <p className="kicker">Make it yours</p>
                <h2 id="extras-h" className="display-lg" data-reveal="lines">
                  <span className="line-mask">
                    <span>
                      Add a little <em>extra.</em>
                    </span>
                  </span>
                </h2>
                <p data-reveal>Add any of these at checkout, or later from your studio.</p>
              </div>
              <ul className="pr-extras__list liquid-glass liquid-glass--light" data-reveal="stagger">
                {addons.map((a) => (
                  <li key={a.key}>
                    <span>
                      <strong>{a.name}</strong>
                      {a.description && <em>{a.description}</em>}
                    </span>
                    <b>+{money(a.price)}</b>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section className="sec pr-pay" data-snap aria-labelledby="pay-h">
          <div className="wrap pr-pay__inner">
            <h2 id="pay-h" className="display-lg" data-reveal="lines">
              <span className="line-mask">
                <span>
                  Pay the way <em>you already do.</em>
                </span>
              </span>
            </h2>
            <ul className="pr-pay__methods" data-reveal="stagger">
              {['bKash', 'Nagad', 'Rocket', 'Visa & Mastercard', 'Bank transfer'].map((m) => (
                <li key={m} className="liquid-glass">
                  {m}
                </li>
              ))}
            </ul>
            <p className="pr-pay__note" data-reveal>
              Prices are in Bangladeshi taka and include VAT where it applies. Card payments run through SSLCommerz; we never
              see your card. Not published yet? A full refund within 7 days. Questions?{' '}
              <Link to="/contact" className="text-link">
                Contact us
              </Link>
            </p>
            <div className="pr-pay__ctas" data-reveal>
              <Link to="/themes" className="site-btn site-btn--gold site-btn--lg" viewTransition>
                Choose your world
              </Link>
              <Link to="/samples" className="site-btn site-btn--line site-btn--lg" viewTransition>
                Open a sample first
              </Link>
            </div>
          </div>
        </section>
      </div>
    </SiteShell>
  )
}

export function Contact() {
  usePageMeta('Contact', 'Questions about designs, payments or your invitation? Write to Wedding Bonanza. We reply within one working day.')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState('')
  const [error, setError] = useState('')

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      setSent(
        await sendContact({
          name: String(fd.get('name')),
          email: String(fd.get('email')),
          subject: String(fd.get('subject')),
          body: String(fd.get('body')),
        }),
      )
    } catch (err) {
      setError(apiError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SiteShell>
      <div className="pt">
        <div className="wrap pt-grid">
          <div>
            <span className="kicker">Contact</span>
            <h1 className="pt-title" style={{ marginTop: '1rem' }}>
              We're <em>here</em> to help
            </h1>
            <p className="lede" style={{ marginTop: '1rem' }}>
              Payment questions, a design you can't find, or help publishing your invitation. Write to us and we reply within one working day.
            </p>
          </div>
          <form className="glass" onSubmit={submit}>
            {sent ? (
              <p className="notice notice--ok" role="status">
                {sent}
              </p>
            ) : (
              <>
                <div className="field-row">
                  <label className="field">
                    Name
                    <input name="name" required maxLength={120} autoComplete="name" />
                  </label>
                  <label className="field">
                    Email
                    <input name="email" type="email" required autoComplete="email" />
                  </label>
                </div>
                <label className="field" style={{ marginTop: '1rem' }}>
                  Subject
                  <input name="subject" required maxLength={160} />
                </label>
                <label className="field">
                  Message
                  <textarea name="body" required maxLength={4000} />
                </label>
                {error && (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                )}
                <div className="form-actions">
                  <button className="site-btn site-btn--gold" aria-busy={busy}>
                    {busy ? 'Sending…' : 'Send message'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      </div>
    </SiteShell>
  )
}

function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  usePageMeta(title, intro)
  return (
    <SiteShell>
      <div className="pt">
        <div className="wrap">
          <span className="kicker">Policies</span>
          <h1 className="pt-title" style={{ margin: '1rem 0' }}>
            {title}
          </h1>
          <p style={{ color: 'var(--muted-2)', fontSize: '0.86rem' }}>Last updated {UPDATED}</p>
          <div className="prose" style={{ marginTop: '2rem' }}>
            <p>{intro}</p>
            {children}
          </div>
        </div>
      </div>
    </SiteShell>
  )
}

export function Terms() {
  return (
    <LegalPage title="Terms of service" intro="These terms cover buying and using a Wedding Bonanza digital invitation. By placing an order you agree to them.">
      <h2>What you buy</h2>
      <p>
        Each order gives you one digital invitation in the design you chose, plus any extras you selected. You can edit it as often as you like and share it through
        one web link. Invitations are personal and may not be resold.
      </p>
      <h2>Your account</h2>
      <p>Keep your password private. You are responsible for what is published from your account. Confirm your email address before publishing.</p>
      <h2>Your content</h2>
      <p>
        You keep ownership of the names, photos and text you add. You give us permission to host and display them to people who open your link. Do not upload
        anything you do not have the right to share, or anything unlawful or hateful. We may pause an invitation that breaks these rules.
      </p>
      <h2>How long your link stays live</h2>
      <p>
        Your link stays live until 90 days after the wedding date you set, or one year after publishing if no date is set. The extended validity extra keeps it live
        for a full year after the wedding. After that the invitation is archived and guests see a closing message.
      </p>
      <h2>Payments</h2>
      <p>
        Prices are shown in Bangladeshi taka. Online payments are processed by SSLCommerz; we never see or store your card details. Manual payments by bKash or bank
        transfer are confirmed by our team, usually within a few hours.
      </p>
      <h2>Availability</h2>
      <p>We work to keep invitations available at all times but cannot promise uninterrupted service. Scheduled maintenance is done at quiet hours.</p>
      <h2>Liability</h2>
      <p>To the extent the law allows, our total liability for any order is limited to the amount you paid for it.</p>
      <h2>Contact</h2>
      <p>
        Questions about these terms? <Link to="/contact">Contact us</Link>.
      </p>
    </LegalPage>
  )
}

export function Privacy() {
  return (
    <LegalPage title="Privacy policy" intro="This explains what we collect, why, and how you stay in control of it.">
      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Account details:</strong> your name, email, phone number and a securely hashed password.
        </li>
        <li>
          <strong>Order details:</strong> what you bought, the amount and the payment reference. Card details are handled by the payment gateway, not by us.
        </li>
        <li>
          <strong>Invitation content:</strong> the names, dates, venues, photos and messages you add.
        </li>
        <li>
          <strong>RSVPs:</strong> the name, contact details and reply each guest submits.
        </li>
        <li>
          <strong>Visit counts:</strong> how many times your invitation is opened per day. We do not track individual guests.
        </li>
      </ul>
      <h2>Who can see it</h2>
      <p>
        Your invitation is visible to anyone who has the link. RSVPs are visible only to you and to our support staff when you ask for help. Guest invitations are
        hidden from search engines.
      </p>
      <h2>How long we keep it</h2>
      <p>
        Invitations are archived when they expire. Order records are kept for accounting as the law requires. If you delete your account, we remove your personal
        details and keep anonymised order totals only.
      </p>
      <h2>Your choices</h2>
      <p>
        You can update your profile at any time, download your RSVPs, pause your invitation, or ask us to delete your account through the <Link to="/contact">contact page</Link>.
      </p>
    </LegalPage>
  )
}

export function RefundPolicy() {
  return (
    <LegalPage title="Refund policy" intro="We want you to love your invitation. If something is not right, here is how refunds work.">
      <h2>Before you publish</h2>
      <p>If you have not published your invitation yet, you can ask for a full refund within 7 days of payment.</p>
      <h2>After you publish</h2>
      <p>
        Once an invitation has been published and shared, it has been delivered, so we cannot refund it. If something is not working, contact us and we will fix it
        or help you set it up.
      </p>
      <h2>Payment problems</h2>
      <p>If you were charged twice or charged for an order that failed, we refund the extra amount in full as soon as we confirm it.</p>
      <h2>How refunds are paid</h2>
      <p>
        Refunds go back to the original payment method. Card and wallet refunds usually arrive within 7 to 10 working days, depending on your bank or provider. When an
        order is refunded, its invitation is archived.
      </p>
      <h2>How to ask</h2>
      <p>
        Send your order number through the <Link to="/contact">contact page</Link>. We reply within one working day.
      </p>
    </LegalPage>
  )
}

export function CookiePolicy() {
  return (
    <LegalPage title="Cookie policy" intro="We keep this short because we keep very little. There are no advertising or tracking cookies on Wedding Bonanza.">
      <h2>What we store in your browser</h2>
      <ul>
        <li>
          <strong>Sign-in:</strong> when you sign in to your account or the studio, your browser keeps a sign-in token so you stay signed in. Signing out removes it.
        </li>
        <li>
          <strong>Remembered email:</strong> on the studio sign-in page, &ldquo;Remember me&rdquo; saves your email address on this device only.
        </li>
        <li>
          <strong>Motion preference:</strong> whether you chose full or reduced motion.
        </li>
        <li>
          <strong>This visit only:</strong> small markers, such as whether you have already seen an opening, that are cleared when you close the tab.
        </li>
      </ul>
      <h2>Payments</h2>
      <p>
        When you pay online you are taken to SSLCommerz, which may set its own cookies to process the payment securely. Their policy covers those cookies.
      </p>
      <h2>Clearing it</h2>
      <p>You can clear all of this at any time from your browser settings. You will be signed out and your motion preference will reset.</p>
      <h2>Questions</h2>
      <p>
        Ask us anything through the <Link to="/contact">contact page</Link>. See also our <Link to="/privacy">privacy policy</Link>.
      </p>
    </LegalPage>
  )
}

export function Accessibility() {
  return (
    <LegalPage title="Accessibility" intro="Every guest should be able to open an invitation, read it and reply, however they use the web.">
      <h2>What we do</h2>
      <ul>
        <li>Every page has a clear heading structure, and images that carry meaning have text alternatives.</li>
        <li>Links, buttons and forms can be reached and used with a keyboard, with a visible focus outline.</li>
        <li>
          Motion follows your device&rsquo;s reduced-motion setting, and you can switch between full and reduced motion yourself.
        </li>
        <li>Invitations, RSVP forms and the studio work on phones as well as computers.</li>
      </ul>
      <h2>Where we are</h2>
      <p>
        We aim to meet WCAG 2.2 AA. We have not yet completed a full audit with screen readers, so some parts may still be harder to use than they should be.
      </p>
      <h2>Tell us</h2>
      <p>
        If anything gets in your way, please <Link to="/contact">contact us</Link> with the page and what happened. We reply within one working day and treat
        accessibility problems as bugs.
      </p>
    </LegalPage>
  )
}
