import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { SiteShell } from '../site/SiteShell'
import { usePageMeta } from '../site/usePageMeta'
import { apiError } from '../lib/api'
import {
  cancelOrder,
  completeTestPayment,
  fetchAccountOrder,
  fetchCheckoutOptions,
  money,
  ORDER_STATUS,
  retryOrder,
  shortDate,
  submitManualProof,
  type CheckoutOptions,
  type Order,
} from '../lib/commerce'
import { useCustomerGuard } from './account/AccountLayout'
import { StatusPill } from './account/AccountDashboard'
import './account/portal.css'

const POLL_MS = 4000
const POLL_LIMIT = 45

export function CheckoutResult() {
  usePageMeta('Your order', undefined, { noindex: true })
  const [params] = useSearchParams()
  const number = params.get('order') || ''
  const { checked, signedIn } = useCustomerGuard()
  const [order, setOrder] = useState<Order | null>(null)
  const [options, setOptions] = useState<CheckoutOptions | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [polls, setPolls] = useState(0)

  const load = useCallback(async () => {
    try {
      setOrder(await fetchAccountOrder(number))
    } catch {
      setFailed(true)
    }
  }, [number])

  useEffect(() => {
    if (!checked || !signedIn || !number) return
    void load()
    void fetchCheckoutOptions().then(setOptions).catch(() => undefined)
  }, [checked, signedIn, number, load])

  const latest = order?.payments[order.payments.length - 1]
  const waitingOnGateway = order?.status === 'pending_payment' && latest?.gateway === 'sslcommerz'

  useEffect(() => {
    if (!waitingOnGateway || polls >= POLL_LIMIT) return
    const t = window.setTimeout(() => {
      setPolls((n) => n + 1)
      void load()
    }, POLL_MS)
    return () => window.clearTimeout(t)
  }, [waitingOnGateway, polls, load])

  if (checked && !signedIn) return <Navigate to={`/account/login?next=${encodeURIComponent(`/checkout/result?order=${number}`)}`} replace />

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true)
    setMsg(null)
    try {
      await fn()
      if (ok) setMsg({ ok: true, text: ok })
      await load()
    } catch (err) {
      setMsg({ ok: false, text: apiError(err) })
    } finally {
      setBusy(false)
    }
  }

  const retry = async (gateway: string) => {
    setBusy(true)
    try {
      const res = await retryOrder(number, gateway)
      if ('redirect_url' in res.next) {
        window.location.assign(res.next.redirect_url)
        return
      }
      await load()
    } catch (err) {
      setMsg({ ok: false, text: apiError(err) })
    } finally {
      setBusy(false)
    }
  }

  const sendProof = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    void run(() => submitManualProof(number, { method: String(fd.get('method')), reference: String(fd.get('reference')).trim() }), 'Thank you. We will confirm your payment shortly.')
  }

  const done = order && ['paid', 'fulfilled'].includes(order.status)
  const gatewaysForRetry = options?.gateways || []

  return (
    <SiteShell>
      <div className="pt">
        <div className="wrap" style={{ maxWidth: '62rem' }}>
          <Link to="/account/orders" className="pt-back">
            ← Your orders
          </Link>

          {failed && <p className="notice notice--bad">We could not find that order in your account.</p>}
          {!order && !failed && <div className="skeleton" aria-busy="true" />}

          {order && (
            <>
              <div className="pt-head">
                <div>
                  <span className="kicker">Order {order.number}</span>
                  <h1 className="pt-title">
                    {done ? (
                      <>
                        Your invitation is <em>ready</em>
                      </>
                    ) : order.status === 'awaiting_verification' ? (
                      <>
                        We're <em>confirming</em> your payment
                      </>
                    ) : order.status === 'payment_failed' ? (
                      <>
                        The payment <em>didn't</em> go through
                      </>
                    ) : order.status === 'pending_payment' ? (
                      <>
                        One step <em>left</em>
                      </>
                    ) : (
                      ORDER_STATUS[order.status]?.label
                    )}
                  </h1>
                  <p className="lede">
                    {done
                      ? 'Add your names, dates and photos, preview it, then publish and share your link.'
                      : order.status === 'awaiting_verification'
                        ? 'This usually takes a few hours during the day. We will email you as soon as it is confirmed.'
                        : order.status === 'payment_failed'
                          ? 'You have not been charged. Try again or choose another way to pay.'
                          : order.status === 'pending_payment'
                            ? 'Complete the payment to unlock your invitation.'
                            : ''}
                  </p>
                </div>
                <StatusPill map={ORDER_STATUS} value={order.status} />
              </div>

              {msg && (
                <p className={`notice ${msg.ok ? 'notice--ok' : 'notice--bad'}`} role={msg.ok ? 'status' : 'alert'}>
                  {msg.text}
                </p>
              )}

              <div className="pt-grid">
                <div>
                  {done && order.invitation && (
                    <section className="glass">
                      <ol className="steps">
                        <li>
                          <span>
                            <strong>Customise.</strong> Names, date, events, venues and gallery.
                          </span>
                        </li>
                        <li>
                          <span>
                            <strong>Confirm your email</strong> so you can publish.
                          </span>
                        </li>
                        <li>
                          <span>
                            <strong>Publish and share</strong> your link on WhatsApp or Messenger.
                          </span>
                        </li>
                      </ol>
                      <div className="form-actions">
                        <Link to={`/account/invitations/${order.invitation.id}/studio`} className="site-btn site-btn--gold site-btn--lg" data-magnetic>
                          Start customising
                        </Link>
                        <Link to={`/account/invitations/${order.invitation.id}`} className="site-btn site-btn--line">
                          Invitation & sharing
                        </Link>
                      </div>
                    </section>
                  )}

                  {order.status === 'pending_payment' && latest?.gateway === 'manual' && (
                    <form className="glass" onSubmit={sendProof}>
                      <div className="glass__head">
                        <h2>Pay by bKash or bank</h2>
                      </div>
                      <ol className="steps">
                        <li>
                          <span>
                            Send <strong>{money(order.total, order.currency)}</strong>
                            {options?.manual.bkash_number ? (
                              <>
                                {' '}
                                to bKash <strong>{options.manual.bkash_number}</strong> (Send Money)
                              </>
                            ) : (
                              ' using the details below'
                            )}
                            .
                          </span>
                        </li>
                        <li>
                          <span>
                            Use <strong>{order.number}</strong> as the reference.
                          </span>
                        </li>
                        <li>
                          <span>Enter the transaction ID you receive.</span>
                        </li>
                      </ol>
                      {options?.manual.bank_details && (
                        <p className="notice" style={{ marginTop: '1.25rem', whiteSpace: 'pre-line' }}>
                          {options.manual.bank_details}
                        </p>
                      )}
                      <div className="field-row" style={{ marginTop: '1.25rem' }}>
                        <label className="field">
                          Paid with
                          <select name="method" defaultValue="bkash">
                            <option value="bkash">bKash</option>
                            <option value="nagad">Nagad</option>
                            <option value="rocket">Rocket</option>
                            <option value="bank">Bank transfer</option>
                          </select>
                        </label>
                        <label className="field">
                          Transaction ID
                          <input name="reference" required minLength={4} maxLength={80} autoComplete="off" />
                        </label>
                      </div>
                      <div className="form-actions">
                        <button className="site-btn site-btn--gold" aria-busy={busy}>
                          I've paid
                        </button>
                      </div>
                    </form>
                  )}

                  {order.status === 'pending_payment' && latest?.gateway === 'test' && (
                    <section className="glass">
                      <div className="glass__head">
                        <h2>Test payment</h2>
                        <p>Development only</p>
                      </div>
                      <p style={{ color: 'var(--muted)' }}>No money moves. Choose how this payment should end.</p>
                      <div className="form-actions">
                        <button type="button" className="site-btn site-btn--gold" aria-busy={busy} onClick={() => void run(() => completeTestPayment(number, 'success'))}>
                          Simulate success
                        </button>
                        <button type="button" className="site-btn site-btn--line" aria-busy={busy} onClick={() => void run(() => completeTestPayment(number, 'fail'))}>
                          Simulate failure
                        </button>
                      </div>
                    </section>
                  )}

                  {waitingOnGateway && (
                    <section className="glass">
                      <p style={{ color: 'var(--muted)' }}>
                        {polls < POLL_LIMIT ? 'Waiting for the payment gateway to confirm…' : 'Still waiting. If you completed the payment, it will appear shortly.'}
                      </p>
                      <div className="form-actions">
                        <button type="button" className="site-btn site-btn--line" aria-busy={busy} onClick={() => void retry('sslcommerz')}>
                          Open the payment page again
                        </button>
                      </div>
                    </section>
                  )}

                  {order.status === 'payment_failed' && (
                    <section className="glass">
                      <div className="glass__head">
                        <h2>Try again</h2>
                      </div>
                      {latest?.failure_reason && <p style={{ color: 'var(--muted)' }}>Reason: {latest.failure_reason}</p>}
                      <div className="form-actions">
                        {gatewaysForRetry.map((g) => (
                          <button key={g.key} type="button" className="site-btn site-btn--line" aria-busy={busy} onClick={() => void retry(g.key)}>
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {['pending_payment', 'payment_failed'].includes(order.status) && (
                    <p style={{ marginTop: '1rem' }}>
                      <button
                        type="button"
                        className="site-btn site-btn--quiet"
                        onClick={() => {
                          if (window.confirm('Cancel this order?')) void run(() => cancelOrder(number), 'Order cancelled.')
                        }}
                      >
                        Cancel order
                      </button>
                    </p>
                  )}
                </div>

                <aside>
                  <section className="glass">
                    <div className="glass__head">
                      <h2>Receipt</h2>
                      <p>{shortDate(order.placed_at)}</p>
                    </div>
                    <dl className="sum">
                      {order.items.map((i) => (
                        <div key={i.name}>
                          <dt>{i.name}</dt>
                          <dd>{money(i.total, order.currency)}</dd>
                        </div>
                      ))}
                      {!!order.discount_total && (
                        <div className="is-discount">
                          <dt>Discount {order.coupon_code ? `(${order.coupon_code})` : ''}</dt>
                          <dd>−{money(order.discount_total, order.currency)}</dd>
                        </div>
                      )}
                      <div className="sum__total">
                        <dt>Total</dt>
                        <dd>{money(order.total, order.currency)}</dd>
                      </div>
                    </dl>
                    {order.paid_at && <p style={{ marginTop: '1rem', color: 'var(--muted)', fontSize: '0.84rem' }}>Paid {shortDate(order.paid_at)}</p>}
                  </section>
                </aside>
              </div>
            </>
          )}
        </div>
      </div>
    </SiteShell>
  )
}
