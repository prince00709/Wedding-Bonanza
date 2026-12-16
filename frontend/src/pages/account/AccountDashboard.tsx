import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchAccountDashboard, LIFECYCLE, money, ORDER_STATUS, shortDate, type InvitationCard, type Order } from '../../lib/commerce'
import { usePageMeta } from '../../site/usePageMeta'

const FALLBACK_ART = '/invitation/royal/Dreamy-Pink-Palace-Lake-Terrace.webp'

export function StatusPill({ map, value }: { map: typeof LIFECYCLE; value: string }) {
  const s = map[value] || { label: value, tone: 'muted' as const }
  return <span className={`pill pill--${s.tone}`}>{s.label}</span>
}

export function AccountDashboard() {
  usePageMeta('Your invitations', undefined, { noindex: true })
  const [data, setData] = useState<{ invitations: InvitationCard[]; orders: Order[] } | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    fetchAccountDashboard()
      .then(setData)
      .catch(() => setError(true))
  }, [])

  if (error) return <p className="notice notice--bad">We could not load your account. Refresh the page to try again.</p>
  if (!data) return <div className="skeleton" aria-busy="true" />

  const pending = data.orders.filter((o) => ['pending_payment', 'awaiting_verification', 'payment_failed'].includes(o.status))

  return (
    <>
      {pending.map((o) => (
        <p key={o.number} className="notice notice--warn">
          <span>
            Order <strong>{o.number}</strong> for {o.design?.name}: {ORDER_STATUS[o.status]?.label.toLowerCase()}.
          </span>
          <Link to={`/checkout/result?order=${o.number}`} className="text-link">
            {o.status === 'awaiting_verification' ? 'View status' : 'Complete payment'}
          </Link>
        </p>
      ))}

      {data.invitations.length ? (
        <div className="inv-grid">
          {data.invitations.map((inv) => (
            <article key={inv.id} className="inv-card">
              <div className="inv-card__art">
                <img src={inv.design?.art?.cover || FALLBACK_ART} alt="" loading="lazy" />
                <StatusPill map={LIFECYCLE} value={inv.lifecycle} />
              </div>
              <div className="inv-card__body">
                <h3>{inv.names || inv.title}</h3>
                <p>
                  {inv.design?.name || 'Invitation'} · {inv.wedding_date ? shortDate(inv.wedding_date) : 'Date not set'} · {inv.rsvps_count} RSVP
                  {inv.rsvps_count === 1 ? '' : 's'}
                </p>
                <div className="inv-card__actions">
                  <Link to={`/account/invitations/${inv.id}`} className="site-btn site-btn--gold">
                    Manage & share
                  </Link>
                  <Link to={`/account/invitations/${inv.id}/studio`} className="site-btn site-btn--line">
                    Customise
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="glass empty">
          <span className="kicker">No invitations yet</span>
          <h2>Choose the world your guests will step into.</h2>
          <p>Pick a design, make it yours in the studio and send one link to everyone you love.</p>
          <Link to="/themes" className="site-btn site-btn--gold site-btn--lg" data-magnetic>
            Browse designs
          </Link>
        </div>
      )}

      {data.orders.length > 0 && (
        <section className="glass" style={{ marginTop: '1.5rem' }}>
          <div className="glass__head">
            <h2>Recent orders</h2>
            <Link to="/account/orders" className="text-link">
              All orders
            </Link>
          </div>
          <OrderRows orders={data.orders} />
        </section>
      )}
    </>
  )
}

export function OrderRows({ orders }: { orders: Order[] }) {
  return (
    <div className="olist">
      {orders.map((o) => (
        <Link key={o.number} to={`/checkout/result?order=${o.number}`} className="olist__row">
          <strong>{o.number}</strong>
          <span>{o.design?.name}</span>
          <span>{shortDate(o.placed_at)}</span>
          <StatusPill map={ORDER_STATUS} value={o.status} />
          <span className="num">{money(o.total, o.currency)}</span>
        </Link>
      ))}
    </div>
  )
}
