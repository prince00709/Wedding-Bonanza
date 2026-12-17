import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Avatar, Badge, Card, EmptyState, ErrorState, PageHeader, Skeleton, Stat } from '../ui/kit'
import { RangePicker } from '../ui/filters'
import { BarList, CHART, Distribution, TrendChart } from '../ui/charts'
import { getData } from '../lib/http'
import { ago, bytes, delta, money, moneyCompact, num } from '../lib/format'
import { useListState, useResource } from '../lib/hooks'
import { INVITATION_STATUS, ORDER_STATUS, ORDER_STATUS_COLOR, PRIORITY, TICKET_STATUS, statusOf } from '../lib/status'
import { usePermissions } from '../shell/nav'
import { useAuthStore } from '../../store/authStore'

interface Dashboard {
  range: { preset: string; from: string; to: string; bucket: string }
  site_status: string
  kpis: Record<string, number>
  recent_orders?: { number: string; status: string; status_label: string; total: number; customer: string | null; design: string | null; at: string }[]
  top_designs?: { id: number; name: string; slug: string; orders: number; revenue: number }[]
  order_status?: { status: string; label: string; count: number }[]
  recent_customers?: { id: number; name: string; email: string; orders: number; at: string }[]
  recent_support?: { id: number; ticket: string; subject: string; name: string; status: string; priority: string; at: string }[]
  recent_invitations?: { id: number; title: string; slug: string; status: string; theme: string | null; customer: string | null; at: string }[]
  popular_themes: { id: number; name: string; slug: string; status: string; invitations: number; orders: number; image: string | null }[]
  series: { date: string; revenue: number; orders: number; invitations: number }[]
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const PERIOD: Record<string, string> = {
  today: 'yesterday',
  '7d': 'previous 7 days',
  '30d': 'previous 30 days',
  this_month: 'same days last month',
  last_month: 'month before',
  '90d': 'previous 90 days',
  '12m': 'previous 12 months',
  custom: 'previous period',
}

export function OverviewPage() {
  const list = useListState({ range: '30d' })
  const user = useAuthStore((s) => s.user)
  const { can } = usePermissions()
  const res = useResource((signal) => getData<Dashboard>('/admin/dashboard', list.query, signal), [list.key])
  const d = res.data
  const k = d?.kpis ?? {}
  const loading = res.initial
  const vs = `vs ${PERIOD[d?.range.preset ?? '30d'] ?? 'previous period'}`
  const sales = can('sales')

  const firstName = (user?.name || '').split(' ')[0]

  return (
    <div className="a-page a-overview">
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
        description={
          d ? (
            <>
              {d.range.from === d.range.to ? `Showing ${d.range.from}` : `Showing ${d.range.from} to ${d.range.to}`}
              {' · '}Marketing site is{' '}
              <Badge tone={d.site_status === 'published' ? 'ok' : 'wait'}>{d.site_status === 'published' ? 'live' : 'in draft'}</Badge>
            </>
          ) : (
            'Loading your studio…'
          )
        }
        actions={
          <>
            <RangePicker range={list.get('range')} from={list.get('from')} to={list.get('to')} onChange={(v) => list.set({ range: v.range, from: v.from || null, to: v.to || null })} />
            <a href="/invite/demo" target="_blank" rel="noreferrer" className="a-btn a-btn--secondary">
              <Icon name="eye" />
              Preview demo invite
            </a>
          </>
        }
      />

      {res.error && !d ? (
        <ErrorState message={res.error} onRetry={res.reload} />
      ) : (
        <>
          <div className="a-stats">
            {sales && <Stat label="Revenue" value={money(k.revenue)} delta={d ? delta(k.revenue, k.revenue_prev) : undefined} sub={vs} loading={loading} to="/admin/orders?status=paid,fulfilled" />}
            {sales && <Stat label="Orders" value={num(k.orders_range)} delta={d ? delta(k.orders_range, k.orders_range_prev) : undefined} sub={`${num(k.orders_completed)} completed`} loading={loading} to="/admin/orders" />}
            {can('customers') && <Stat label="New customers" value={num(k.customers_new)} delta={d ? delta(k.customers_new, k.customers_new_prev) : undefined} sub={`${num(k.customers)} total`} loading={loading} to="/admin/customers" />}
            <Stat label="New invitations" value={num(k.invitations_new)} delta={d ? delta(k.invitations_new, k.invitations_new_prev) : undefined} sub={`${num(k.published)} published · ${num(k.drafts)} drafts`} loading={loading} to={can('invitations') ? '/admin/invitations' : undefined} />
            {sales && (
              <Stat
                label="Payments to verify"
                value={num(k.orders_awaiting)}
                sub={k.orders_awaiting ? 'Manual transfers waiting' : 'Nothing waiting'}
                tone={k.orders_awaiting ? 'alert' : undefined}
                loading={loading}
                to="/admin/orders?status=awaiting_verification"
              />
            )}
            {can('support') && (
              <Stat label="Open tickets" value={num(k.support_open)} sub={`${num(k.support_pending)} pending reply`} tone={k.support_open ? 'alert' : undefined} loading={loading} to="/admin/support" />
            )}
            {!sales && <Stat label="RSVPs" value={num(k.rsvps)} sub={`${num(k.attending)} attending`} loading={loading} />}
            {can('catalog', 'content', 'invitations') && (
              <Stat label="Active themes" value={num(k.active_themes)} sub={`${num(k.themes)} in catalog`} loading={loading} to="/admin/themes" />
            )}
            {can('content', 'catalog', 'invitations', 'support') && (
              <Stat label="Media assets" value={num(k.media)} sub={bytes(k.media_bytes)} loading={loading} to="/admin/media" />
            )}
            {sales && (
              <Stat label="Active coupons" value={num(k.coupons_active)} sub={`${num(k.coupon_uses)} uses · ${money(k.coupon_discount)} off`} loading={loading} to="/admin/coupons" />
            )}
          </div>

          <div className="a-split">
            <Card title={sales ? 'Revenue and orders' : 'New invitations'} description={d ? `${d.range.bucket === 'day' ? 'Daily' : d.range.bucket === 'week' ? 'Weekly' : 'Monthly'} totals` : undefined}>
              {loading ? (
                <Skeleton h={220} r={10} w="100%" />
              ) : (
                <TrendChart
                  data={d?.series ?? []}
                  bucket={d?.range.bucket}
                  summary={sales ? 'Revenue and orders over the selected period' : 'Invitations created over the selected period'}
                  series={
                    sales
                      ? [
                          { key: 'revenue', label: 'Revenue', color: CHART.burgundy, format: (v) => money(v) },
                          { key: 'orders', label: 'Orders', color: CHART.gold, format: (v) => num(v) },
                        ]
                      : [{ key: 'invitations', label: 'Invitations', color: CHART.burgundy, format: (v) => num(v) }]
                  }
                />
              )}
              {sales && d && (
                <div className="a-overview__totals">
                  <span>
                    All-time revenue <strong>{money(k.revenue_all)}</strong>
                  </span>
                  <span>
                    Coupon discounts <strong>{money(k.coupon_discount)}</strong> across {num(k.coupon_uses)} orders
                  </span>
                </div>
              )}
            </Card>

            {sales ? (
              <div className="a-stack">
                <Card title="Order status" description="Orders placed in this period">
                  {loading ? (
                    <Skeleton h={90} w="100%" />
                  ) : (
                    <Distribution
                      items={(d?.order_status ?? []).map((s) => ({ key: s.status, label: statusOf(ORDER_STATUS, s.status).label, value: s.count, color: ORDER_STATUS_COLOR[s.status] ?? CHART.muted }))}
                      format={num}
                    />
                  )}
                </Card>
                <Card title="Top designs" actions={<Link to="/admin/designs" className="a-link">Pricing</Link>}>
                  {loading ? (
                    <Skeleton h={90} w="100%" />
                  ) : (
                    <BarList
                      items={(d?.top_designs ?? []).map((t) => ({ key: t.id, label: t.name, value: t.revenue, hint: `${num(t.orders)} ${t.orders === 1 ? 'order' : 'orders'}` }))}
                      format={moneyCompact}
                      empty="No paid orders in this period."
                    />
                  )}
                </Card>
              </div>
            ) : (
              <Card title="Library">
                <dl className="a-dl">
                  <div>
                    <dt>Themes</dt>
                    <dd>
                      {num(k.active_themes)} published of {num(k.themes)}
                    </dd>
                  </div>
                  <div>
                    <dt>Media</dt>
                    <dd>
                      {num(k.media)} files · {bytes(k.media_bytes)}
                    </dd>
                  </div>
                  <div>
                    <dt>RSVPs</dt>
                    <dd>{num(k.rsvps)}</dd>
                  </div>
                </dl>
              </Card>
            )}
          </div>

          <div className="a-overview__lists">
            {d?.recent_orders !== undefined && (
              <Card flush title="Latest orders" actions={<Link to="/admin/orders" className="a-link">View all</Link>}>
                {d.recent_orders.length ? (
                  <ul className="a-list">
                    {d.recent_orders.map((o) => (
                      <li key={o.number}>
                        <Link to={`/admin/orders?order=${o.number}`} className="a-list__item">
                          <span className="a-cell__text">
                            <strong className="a-mono">{o.number}</strong>
                            <small>
                              {o.customer ?? 'Guest'} · {o.design ?? '—'}
                            </small>
                          </span>
                          <span className="a-list__meta">
                            <strong>{money(o.total)}</strong>
                            <Badge tone={statusOf(ORDER_STATUS, o.status).tone}>{statusOf(ORDER_STATUS, o.status).label}</Badge>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState icon="cart" title="No orders yet">
                    Orders appear here as soon as a customer checks out.
                  </EmptyState>
                )}
              </Card>
            )}

            {d?.recent_invitations !== undefined && (
              <Card flush title="Latest invitations" actions={<Link to="/admin/invitations" className="a-link">View all</Link>}>
                {d.recent_invitations.length ? (
                  <ul className="a-list">
                    {d.recent_invitations.map((i) => (
                      <li key={i.id}>
                        <Link to={`/admin/invitations/${i.id}`} className="a-list__item">
                          <span className="a-cell__text">
                            <strong>{i.title}</strong>
                            <small>
                              {i.customer ?? 'Studio'} · {i.theme ?? 'No theme'}
                            </small>
                          </span>
                          <span className="a-list__meta">
                            <Badge tone={statusOf(INVITATION_STATUS, i.status).tone}>{statusOf(INVITATION_STATUS, i.status).label}</Badge>
                            <span>{ago(i.at)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState icon="invite" title="No invitations yet" />
                )}
              </Card>
            )}

            {d?.recent_customers !== undefined && (
              <Card flush title="New customers" actions={<Link to="/admin/customers" className="a-link">View all</Link>}>
                {d.recent_customers.length ? (
                  <ul className="a-list">
                    {d.recent_customers.map((c) => (
                      <li key={c.id}>
                        <Link to={`/admin/customers?customer=${c.id}`} className="a-list__item">
                          <Avatar name={c.name} />
                          <span className="a-cell__text">
                            <strong>{c.name}</strong>
                            <small>{c.email}</small>
                          </span>
                          <span className="a-list__meta">
                            <strong>{num(c.orders)}</strong>
                            <span>{ago(c.at)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState icon="users" title="No customers yet" />
                )}
              </Card>
            )}

            {d?.recent_support !== undefined && (
              <Card flush title="Support" actions={<Link to="/admin/support" className="a-link">Open inbox</Link>}>
                {d.recent_support.length ? (
                  <ul className="a-list">
                    {d.recent_support.map((t) => (
                      <li key={t.id}>
                        <Link to={`/admin/support?ticket=${t.id}`} className="a-list__item">
                          <span className="a-cell__text">
                            <strong>{t.subject}</strong>
                            <small>
                              {t.ticket} · {t.name}
                            </small>
                          </span>
                          <span className="a-list__meta">
                            <Badge tone={statusOf(TICKET_STATUS, t.status).tone}>{statusOf(TICKET_STATUS, t.status).label}</Badge>
                            {t.priority !== 'normal' && <span>{statusOf(PRIORITY, t.priority).label}</span>}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState icon="chat" title="Inbox zero">
                    Messages from the contact form land here.
                  </EmptyState>
                )}
              </Card>
            )}
          </div>

          <Card title="Themes" description="Invitations and paid orders per theme" actions={can('catalog', 'content', 'invitations') && <Link to="/admin/themes" className="a-link">Manage themes</Link>}>
            {loading ? (
              <Skeleton h={120} w="100%" />
            ) : (
              <div className="a-theme-strip">
                {(d?.popular_themes ?? []).map((t) => (
                  <Link key={t.id} to={`/admin/themes?theme=${t.id}`} className="a-theme-strip__item">
                    {t.image ? <img src={t.image} alt="" loading="lazy" /> : <span className="a-theme-strip__ph" />}
                    <span className="a-cell__text">
                      <strong>{t.name}</strong>
                      <small>
                        {num(t.invitations)} invitations · {num(t.orders)} sold
                      </small>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
