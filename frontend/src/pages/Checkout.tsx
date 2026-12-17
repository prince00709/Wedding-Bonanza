import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { SiteShell } from '../site/SiteShell'
import { usePageMeta } from '../site/usePageMeta'
import { apiError } from '../lib/api'
import { fetchCheckoutOptions, fetchQuote, money, placeOrder, type CheckoutOptions, type Quote } from '../lib/commerce'
import { useCustomerStore } from '../store/customerStore'
import { useReveals } from '../site/useReveals'
import { worldFor, worldVars } from '../site/siteData'
import './account/portal.css'
import './checkout.css'

const GATEWAY_COPY: Record<string, string> = {
  sslcommerz: 'bKash, Nagad, Rocket, Visa, Mastercard or internet banking through SSLCommerz.',
  manual: 'Send money by bKash or bank transfer and enter the transaction ID. We confirm within a few hours.',
  test: 'Local development only. Simulates a successful or failed payment.',
}

function newKey() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function InlineAccount() {
  const [mode, setMode] = useState<'register' | 'login'>('register')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { login, register } = useCustomerStore()

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      if (mode === 'login') {
        await login(String(fd.get('email')), String(fd.get('password')))
      } else {
        await register({
          name: String(fd.get('name')),
          email: String(fd.get('email')),
          phone: String(fd.get('phone') || '') || undefined,
          password: String(fd.get('password')),
          password_confirmation: String(fd.get('password')),
        })
      }
    } catch (err) {
      setError(apiError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="glass" onSubmit={submit} aria-labelledby="acct-h">
      <div className="glass__head">
        <h2 id="acct-h">1 · Your account</h2>
        <button type="button" className="site-btn site-btn--quiet" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Sign in'}
        </button>
      </div>
      {mode === 'register' && (
        <div className="field-row">
          <label className="field">
            Your name
            <input name="name" required autoComplete="name" maxLength={120} />
          </label>
          <label className="field">
            Phone <small>(for payment questions)</small>
            <input name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={32} />
          </label>
        </div>
      )}
      <div className="field-row" style={{ marginTop: mode === 'register' ? '1rem' : 0 }}>
        <label className="field">
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label className="field">
          Password
          <input name="password" type="password" required minLength={mode === 'register' ? 8 : 1} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
        </label>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button className="site-btn site-btn--gold" aria-busy={busy}>
          {busy ? 'One moment…' : mode === 'login' ? 'Sign in and continue' : 'Create account and continue'}
        </button>
      </div>
    </form>
  )
}

export function Checkout() {
  usePageMeta('Checkout', undefined, { noindex: true })
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const design = params.get('design') || 'royal'
  const { customer, hydrate } = useCustomerStore()
  const [options, setOptions] = useState<CheckoutOptions | null>(null)
  const [addons, setAddons] = useState<string[]>(() => (params.get('addons') || '').split(',').filter(Boolean))
  const [couponInput, setCouponInput] = useState(params.get('coupon') || '')
  const [coupon, setCoupon] = useState(params.get('coupon') || '')
  const [quote, setQuote] = useState<Quote | null>(null)
  const [quoteError, setQuoteError] = useState('')
  const [gateway, setGateway] = useState('')
  const [terms, setTerms] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const key = useRef(newKey())
  const page = useRef<HTMLDivElement>(null)
  const world = worldFor(design)
  useReveals(page, [], { bounce: true })

  useEffect(() => {
    hydrate()
  }, [hydrate])

  useEffect(() => {
    fetchCheckoutOptions()
      .then((o) => {
        setOptions(o)
        setGateway((g) => g || o.gateways[0]?.key || '')
      })
      .catch(() => setError('Checkout is unavailable right now. Please try again shortly.'))
  }, [])

  useEffect(() => {
    let live = true
    setQuoteError('')
    fetchQuote({ design, addons, coupon: coupon || undefined })
      .then((q) => live && setQuote(q))
      .catch((err) => live && setQuoteError(apiError(err, 'That design is not available.')))
    key.current = newKey()
    return () => {
      live = false
    }
  }, [design, addons, coupon])

  const cover = quote?.design.art?.cover || '/invitation/royal/Dreamy-Pink-Palace-Lake-Terrace.webp'
  const canPay = !!customer && !!quote && !!gateway && terms && !busy
  const sortedAddons = useMemo(() => options?.addons || [], [options])

  const toggleAddon = (k: string) => setAddons((list) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]))

  const pay = async () => {
    if (!quote) return
    setBusy(true)
    setError('')
    try {
      const res = await placeOrder({ design, addons, coupon: coupon || undefined, gateway, accept_terms: terms }, key.current)
      if ('redirect_url' in res.next) {
        window.location.assign(res.next.redirect_url)
        return
      }
      navigate(`/checkout/result?order=${res.order.number}`)
    } catch (err) {
      setError(apiError(err, 'We could not place your order.'))
      key.current = newKey()
    } finally {
      setBusy(false)
    }
  }

  return (
    <SiteShell>
      <div ref={page} className="pt co" style={worldVars(world) as CSSProperties}>
        <div className="co-bg" aria-hidden>
          <img src={world.scene} alt="" data-parallax="0.06" />
        </div>
        <div className="wrap">
          <Link to={`/themes/${design}`} className="pt-back">
            ← Back to the design
          </Link>
          <div className="pt-head" data-reveal>
            <div>
              <span className="kicker">Checkout</span>
              <h1 className="pt-title">
                Make it <em>yours</em>
              </h1>
              <p className="lede">One payment. You customise everything afterwards and share one link with every guest.</p>
            </div>
          </div>

          {quoteError && <p className="notice notice--bad">{quoteError}</p>}

          <div className="pt-grid">
            <div data-reveal="stagger">
              {customer ? (
                <section className="glass">
                  <div className="glass__head">
                    <h2>1 · Your account</h2>
                  </div>
                  <p style={{ color: 'var(--muted)' }}>
                    Signed in as <strong style={{ color: 'var(--ivory)', fontWeight: 500 }}>{customer.email}</strong>. Your invitation will appear in your account.
                  </p>
                </section>
              ) : (
                <InlineAccount />
              )}

              <section className="glass" aria-labelledby="extras-h">
                <div className="glass__head">
                  <h2 id="extras-h">2 · Extras</h2>
                  <p>Optional</p>
                </div>
                <div className="opt-list">
                  {sortedAddons.map((a) => (
                    <label key={a.key} className="opt">
                      <input type="checkbox" checked={addons.includes(a.key)} onChange={() => toggleAddon(a.key)} />
                      <span>
                        <strong>{a.name}</strong>
                        {a.description && <small>{a.description}</small>}
                      </span>
                      <span className="opt__price">+{money(a.price)}</span>
                    </label>
                  ))}
                  {!options && <div className="skeleton" style={{ minHeight: '8rem' }} />}
                </div>
              </section>

              <section className="glass" aria-labelledby="pay-h">
                <div className="glass__head">
                  <h2 id="pay-h">3 · Payment</h2>
                </div>
                <div className="opt-list" role="radiogroup" aria-labelledby="pay-h">
                  {options?.gateways.map((g) => (
                    <label key={g.key} className="opt">
                      <input type="radio" name="gateway" value={g.key} checked={gateway === g.key} onChange={() => setGateway(g.key)} />
                      <span>
                        <strong>{g.label}</strong>
                        <small>{GATEWAY_COPY[g.key]}</small>
                      </span>
                      <span />
                    </label>
                  ))}
                  {options && options.gateways.length === 0 && (
                    <p className="notice notice--warn">Online payment is being set up. Please contact us to complete your order.</p>
                  )}
                </div>
                <label className="check" style={{ marginTop: '1.25rem' }}>
                  <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
                  <span>
                    I agree to the <Link to="/terms">terms</Link> and <Link to="/refund-policy">refund policy</Link>. My invitation link stays live until 90 days after
                    the wedding date.
                  </span>
                </label>
              </section>
            </div>

            <aside>
              <section className="glass co-summary" aria-labelledby="sum-h" data-reveal data-reveal-delay="0.15">
                <h2 id="sum-h" className="visually-hidden">
                  Order summary
                </h2>
                <div className="design-mini">
                  <img src={cover} alt="" />
                  <div>
                    <h3>{quote?.design.name || '…'}</h3>
                    <p>{quote?.design.tagline}</p>
                  </div>
                </div>
                <dl className="sum">
                  {quote?.lines.map((l) => (
                    <div key={l.key}>
                      <dt>{l.name}</dt>
                      <dd>{money(l.total, quote.currency)}</dd>
                    </div>
                  ))}
                  {!!quote?.discount_total && (
                    <div className="is-discount">
                      <dt>Discount {quote.coupon ? `(${quote.coupon.code})` : ''}</dt>
                      <dd>−{money(quote.discount_total, quote.currency)}</dd>
                    </div>
                  )}
                  <div className="sum__total">
                    <dt>Total</dt>
                    <dd>{quote ? money(quote.total, quote.currency) : '—'}</dd>
                  </div>
                </dl>

                <form
                  style={{ display: 'flex', gap: '0.5rem', marginTop: '1.25rem' }}
                  onSubmit={(e) => {
                    e.preventDefault()
                    setCoupon(couponInput.trim())
                  }}
                >
                  <label className="field" style={{ flex: 1 }}>
                    <span className="visually-hidden">Coupon code</span>
                    <input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Coupon code" autoCapitalize="characters" maxLength={40} />
                  </label>
                  <button className="site-btn site-btn--line" style={{ minHeight: '3rem' }}>
                    Apply
                  </button>
                </form>
                {quote?.coupon_error && coupon && (
                  <p className="form-error" role="alert">
                    {quote.coupon_error}
                  </p>
                )}

                {error && (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                )}
                <button
                  type="button"
                  className="site-btn site-btn--gold site-btn--lg"
                  style={{ width: '100%', marginTop: '1.5rem' }}
                  disabled={!canPay}
                  aria-busy={busy}
                  data-magnetic
                  onClick={() => void pay()}
                >
                  {busy ? 'Placing order…' : quote ? `Pay ${money(quote.total, quote.currency)}` : 'Pay'}
                </button>
                {!customer && <p style={{ marginTop: '0.8rem', color: 'var(--muted)', fontSize: '0.82rem' }}>Create an account or sign in to continue.</p>}
                {customer && !terms && <p style={{ marginTop: '0.8rem', color: 'var(--muted)', fontSize: '0.82rem' }}>Tick the agreement to continue.</p>}
              </section>
            </aside>
          </div>
        </div>
      </div>
    </SiteShell>
  )
}
