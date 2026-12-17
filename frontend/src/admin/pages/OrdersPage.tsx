import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Drawer, Modal } from '../ui/overlay'
import { confirm, toast } from '../ui/feedback'
import { Avatar, Badge, Card, EmptyState, ErrorState, Field, InlineNotice, Input, PageHeader, Pagination, Skeleton, Stat, Tabs, Textarea } from '../ui/kit'
import { BulkBar, DateFilter, ExportMenu, FilterBar, FilterSelect, RangePicker, SearchInput } from '../ui/filters'
import { DataTable, type Column } from '../ui/DataTable'
import { BarList, CHART, Distribution, TrendChart } from '../ui/charts'
import { apiError, download, getData, getList, send, type ListMeta } from '../lib/http'
import { ago, dateTime, money, num } from '../lib/format'
import { useListState, usePersistentState, useResource, useSelection } from '../lib/hooks'
import { ORDER_STATUS, ORDER_STATUS_COLOR, PAYMENT_STATUS, gatewayLabel, statusOf } from '../lib/status'
import { useBreadcrumb, usePermissions } from '../shell/nav'

interface OrderRow {
  id: number
  number: string
  status: string
  status_label: string
  currency: string
  subtotal: number
  discount_total: number
  total: number
  coupon_code: string | null
  items_count: number
  design: { id: number; name: string; slug: string } | null
  customer: { id: number; name: string; email: string } | null
  payment: { gateway: string; status: string; method: string | null; reference: string | null } | null
  invitation: { id: number; slug: string; lifecycle: string } | null
  placed_at: string
  paid_at: string | null
}

type OrderMeta = ListMeta & {
  counts?: Record<string, number>
  summary?: { orders: number; paid: number; revenue: number; discounts: number; average: number }
  gateways?: string[]
}

interface OrderDetail {
  id: number
  number: string
  status: string
  status_label: string
  currency: string
  subtotal: number
  discount_total: number
  total: number
  coupon_code: string | null
  notes: string | null
  design: { id: number; slug: string; name: string; cover: string | null } | null
  items: { type: string; name: string; unit_price: number; quantity: number; total: number }[]
  payments: { id: number; gateway: string; status: string; amount: number; method: string | null; payer_reference: string | null; gateway_txn_id: string | null; failure_reason: string | null; paid_at: string | null; created_at: string }[]
  invitation: { id: number; slug: string; lifecycle: string } | null
  customer: { id: number; name: string; email: string; phone: string | null; email_verified: boolean; status: string; orders_count: number; total_spent: number } | null
  allowed_actions: ('approve' | 'reject' | 'refund' | 'cancel')[]
  timeline: { at: string; title: string; detail: string | null; tone: string }[]
  placed_at: string | null
  paid_at: string | null
}

interface Analytics {
  from: string
  to: string
  bucket: string
  series: { date: string; revenue: number; orders: number }[]
  by_status: { status: string; label: string; count: number; total: number }[]
  by_gateway: { gateway: string; count: number; total: number }[]
}

const FILTER_KEYS = ['q', 'gateway', 'payment_status', 'theme_id', 'customer_id', 'coupon', 'min', 'max', 'from', 'to', 'paid_from', 'paid_to']

const TABS = [
  { value: 'all', label: 'All', statuses: [] as string[] },
  { value: 'awaiting_verification', label: 'To verify', statuses: ['awaiting_verification'] },
  { value: 'pending_payment', label: 'Awaiting payment', statuses: ['pending_payment'] },
  { value: 'paid,fulfilled', label: 'Paid', statuses: ['paid', 'fulfilled'] },
  { value: 'payment_failed', label: 'Failed', statuses: ['payment_failed'] },
  { value: 'refunded', label: 'Refunded', statuses: ['refunded'] },
  { value: 'cancelled', label: 'Cancelled', statuses: ['cancelled'] },
]

export function OrdersPage() {
  const list = useListState({ sort: 'created_at', dir: 'desc' }, ['order', 'range'])
  const [showAnalytics, setShowAnalytics] = usePersistentState('wb_admin_orders_analytics', false)
  const res = useResource((signal) => getList<OrderRow, OrderMeta>('/admin/orders', list.query, signal), [list.key])
  const themes = useResource((signal) => getList<{ id: number; name: string }>('/admin/themes', { sort: 'name', dir: 'asc' }, signal), [])
  const rows = res.data?.data
  const meta = res.data?.meta
  const counts = meta?.counts ?? {}
  const summary = meta?.summary
  const sel = useSelection((rows ?? []).map((r) => r.id))
  const status = list.get('status')
  const openNumber = list.get('order') || null
  const activeFilters = FILTER_KEYS.filter((k) => list.get(k)).length

  const columns: Column<OrderRow>[] = [
    {
      key: 'number',
      header: 'Order',
      sortKey: 'number',
      primary: true,
      render: (o) => (
        <span className="a-cell__text">
          <strong className="a-mono">{o.number}</strong>
          <small title={o.placed_at}>{ago(o.placed_at)}</small>
        </span>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (o) =>
        o.customer ? (
          <span className="a-cell__text">
            <strong>{o.customer.name}</strong>
            <small>{o.customer.email}</small>
          </span>
        ) : (
          <span className="a-faint">Guest</span>
        ),
    },
    { key: 'design', header: 'Design', hideOnMobile: true, render: (o) => o.design?.name ?? <span className="a-faint">—</span> },
    {
      key: 'payment',
      header: 'Payment',
      hideOnMobile: true,
      render: (o) =>
        o.payment ? (
          <span className="a-cell__text">
            <strong>{gatewayLabel(o.payment.gateway)}</strong>
            <small>{o.payment.reference ? `Ref ${o.payment.reference}` : statusOf(PAYMENT_STATUS, o.payment.status).label}</small>
          </span>
        ) : (
          <span className="a-faint">Not started</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (o) => {
        const s = statusOf(ORDER_STATUS, o.status)
        return <Badge tone={s.tone}>{s.label}</Badge>
      },
    },
    {
      key: 'total',
      header: 'Total',
      sortKey: 'total',
      align: 'end',
      render: (o) => (
        <span className="a-cell__text a-cell__text--end">
          <strong className="a-num">{money(o.total)}</strong>
          {o.discount_total > 0 && <small>{o.coupon_code ? `${o.coupon_code} −${money(o.discount_total)}` : `−${money(o.discount_total)}`}</small>}
        </span>
      ),
    },
  ]

  const chip = (key: string, label: string) =>
    list.get(key) && (
      <button type="button" className="a-chip" onClick={() => list.set({ [key]: null })}>
        {label}
        <Icon name="x" size={12} />
      </button>
    )

  return (
    <div className="a-page">
      <PageHeader
        title="Orders"
        description="Every purchase from checkout to delivered invitation. Verify manual payments, refund, and follow an order to its invitation."
        actions={
          <>
            <button type="button" className={`a-btn a-btn--secondary${showAnalytics ? ' is-on' : ''}`} aria-pressed={showAnalytics} onClick={() => setShowAnalytics((v) => !v)}>
              <Icon name="layers" />
              {showAnalytics ? 'Hide analytics' : 'Analytics'}
            </button>
            <ExportMenu url="/admin/orders/export" params={list.query} />
          </>
        }
      />

      {showAnalytics && <OrdersAnalytics range={list.get('range') || '30d'} onRange={(range) => list.set({ range }, { keepPage: true })} />}

      <div className="a-stats a-stats--compact">
        <Stat label="Orders" value={num(summary?.orders)} sub={activeFilters || status ? 'Matching filters' : 'All time'} loading={res.initial} />
        <Stat label="Paid revenue" value={money(summary?.revenue)} sub={`${num(summary?.paid)} paid orders`} loading={res.initial} />
        <Stat label="Average order" value={money(summary?.average)} loading={res.initial} />
        <Stat label="Discounts given" value={money(summary?.discounts)} loading={res.initial} />
      </div>

      <Tabs
        label="Order status"
        value={status || 'all'}
        onChange={(v) => list.set({ status: v === 'all' ? null : v })}
        items={TABS.map((t) => ({ value: t.value, label: t.label, count: t.statuses.length ? t.statuses.reduce((s, k) => s + (counts[k] ?? 0), 0) : counts.all }))}
      />

      <FilterBar active={activeFilters} onClear={() => list.clear(FILTER_KEYS)}>
        <SearchInput value={list.get('q')} onChange={(v) => list.set({ q: v })} placeholder="Order number, name, email or phone" />
        <FilterSelect label="Method" value={list.get('gateway')} onChange={(v) => list.set({ gateway: v })} options={(meta?.gateways ?? []).map((g) => ({ value: g, label: gatewayLabel(g) }))} />
        <FilterSelect label="Payment" value={list.get('payment_status')} onChange={(v) => list.set({ payment_status: v })} options={Object.entries(PAYMENT_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
        <FilterSelect label="Design" value={list.get('theme_id')} onChange={(v) => list.set({ theme_id: v })} options={(themes.data?.data ?? []).map((t) => ({ value: String(t.id), label: t.name }))} />
        <DateFilter label="Placed" from={list.get('from')} to={list.get('to')} onChange={(from, to) => list.set({ from, to })} />
        <AmountFilter min={list.get('min')} max={list.get('max')} onChange={(min, max) => list.set({ min, max })} />
        {chip('customer_id', `Customer #${list.get('customer_id')}`)}
        {chip('coupon', `Coupon ${list.get('coupon')}`)}
      </FilterBar>

      <BulkBar count={sel.count} onClear={sel.clear}>
        <ExportMenu url="/admin/orders/export" params={list.query} selectedIds={sel.ids} label="Export selected" />
      </BulkBar>

      <DataTable
        caption="Orders"
        columns={columns}
        rows={rows}
        rowKey={(o) => o.id}
        loading={res.loading}
        initial={res.initial}
        error={res.error}
        onRetry={res.reload}
        sort={list.get('sort')}
        dir={list.get('dir')}
        onSort={list.toggleSort}
        selection={sel}
        onRowClick={(o) => list.set({ order: o.number }, { keepPage: true })}
        activeKey={rows?.find((r) => r.number === openNumber)?.id ?? null}
        empty={
          <EmptyState
            icon="cart"
            title={activeFilters || status ? 'No orders match' : 'No orders yet'}
            action={
              (activeFilters > 0 || status) && (
                <button type="button" className="a-btn a-btn--secondary" onClick={() => list.clear([...FILTER_KEYS, 'status'])}>
                  Clear filters
                </button>
              )
            }
          >
            {status === 'awaiting_verification'
              ? 'No manual payments are waiting. New bKash, Nagad and bank transfers land here for you to check.'
              : activeFilters || status
                ? 'Search by order number (WB-…), the customer’s email or phone.'
                : 'Orders appear when a customer checks out a design from the store.'}
          </EmptyState>
        }
      />

      {meta && meta.total > 0 && <Pagination page={meta.page} lastPage={meta.last_page} total={meta.total} from={meta.from} to={meta.to} onPage={(page) => list.set({ page }, { keepPage: true })} perPage={meta.per_page} onPerPage={(n) => list.set({ per_page: n })} />}

      <OrderDrawer number={openNumber} onClose={() => list.set({ order: null }, { keepPage: true })} onChanged={res.reload} />
    </div>
  )
}

function AmountFilter({ min, max, onChange }: { min: string; max: string; onChange: (min: string, max: string) => void }) {
  const [lo, setLo] = useState(min)
  const [hi, setHi] = useState(max)
  useEffect(() => {
    setLo(min)
    setHi(max)
  }, [min, max])
  const commit = () => {
    if (lo !== min || hi !== max) onChange(lo, hi)
  }
  return (
    <div className="a-range-inputs" role="group" aria-label="Order total in taka">
      <Input type="number" min={0} inputMode="numeric" placeholder="Min ৳" value={lo} onChange={(e) => setLo(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} aria-label="Minimum total" />
      <span aria-hidden>–</span>
      <Input type="number" min={0} inputMode="numeric" placeholder="Max ৳" value={hi} onChange={(e) => setHi(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} aria-label="Maximum total" />
    </div>
  )
}

function OrdersAnalytics({ range, onRange }: { range: string; onRange: (r: string) => void }) {
  const res = useResource((signal) => getData<Analytics>('/admin/orders/analytics', { range }, signal), [range])
  const a = res.data
  const paidTotal = a?.series.reduce((s, p) => s + p.revenue, 0) ?? 0
  const paidCount = a?.series.reduce((s, p) => s + p.orders, 0) ?? 0

  return (
    <Card
      title="Sales analytics"
      description={a ? `${a.from} to ${a.to} · ${num(paidCount)} paid orders · ${money(paidTotal)}` : undefined}
      actions={<RangePicker range={range} from="" to="" onChange={(v) => onRange(v.range === 'custom' ? '30d' : v.range)} />}
    >
      {res.error && !a ? (
        <ErrorState message={res.error} onRetry={res.reload} />
      ) : !a ? (
        <Skeleton h={220} w="100%" r={10} />
      ) : (
        <div className="a-analytics">
          <TrendChart
            data={a.series}
            bucket={a.bucket}
            summary="Paid revenue and orders over the selected period"
            series={[
              { key: 'revenue', label: 'Revenue', color: CHART.burgundy, format: (v) => money(v) },
              { key: 'orders', label: 'Orders', color: CHART.gold, format: (v) => num(v) },
            ]}
          />
          <div className="a-analytics__side">
            <section>
              <h4>Orders by status</h4>
              <Distribution items={a.by_status.map((s) => ({ key: s.status, label: statusOf(ORDER_STATUS, s.status).label, value: s.count, color: ORDER_STATUS_COLOR[s.status] ?? CHART.muted }))} format={num} />
            </section>
            <section>
              <h4>Paid by method</h4>
              <BarList items={a.by_gateway.map((g) => ({ key: g.gateway, label: gatewayLabel(g.gateway), value: g.total, hint: `${num(g.count)} payments` }))} format={(v) => money(v)} empty="No paid payments in this period" />
            </section>
          </div>
        </div>
      )}
    </Card>
  )
}

type ReasonAction = 'reject' | 'refund'

function OrderDrawer({ number, onClose, onChanged }: { number: string | null; onClose: () => void; onChanged: () => void }) {
  const res = useResource((signal) => (number ? getData<OrderDetail>(`/admin/orders/${encodeURIComponent(number)}`, {}, signal) : Promise.resolve(undefined)), [number])
  const order = res.data && res.data.number === number ? res.data : undefined
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState<ReasonAction | null>(null)
  const [note, setNote] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const { can } = usePermissions()
  useBreadcrumb(number)

  useEffect(() => {
    setNote(order?.notes ?? '')
  }, [order?.number, order?.notes])

  const act = async (action: 'approve' | 'cancel' | ReasonAction, body: Record<string, string> = {}) => {
    if (!order) return
    setBusy(true)
    try {
      const out = await send('post', `/admin/orders/${encodeURIComponent(order.number)}/${action}`, body)
      toast.success(
        {
          approve: 'Payment approved',
          reject: 'Payment rejected',
          refund: 'Marked as refunded',
          cancel: 'Order cancelled',
        }[action],
        out.message && !/list|detail/i.test(out.message) ? out.message : order.number,
      )
      setReason(null)
      res.reload()
      onChanged()
    } catch (e) {
      toast.error('Action failed', apiError(e))
    } finally {
      setBusy(false)
    }
  }

  const saveNote = async () => {
    if (!order) return
    setSavingNote(true)
    try {
      await send('put', `/admin/orders/${encodeURIComponent(order.number)}/notes`, { notes: note || null })
      toast.success('Note saved')
      res.setData((prev) => (prev ? { ...prev, notes: note } : prev))
      res.reload()
    } catch (e) {
      toast.error('Note not saved', apiError(e))
    } finally {
      setSavingNote(false)
    }
  }

  const s = order ? statusOf(ORDER_STATUS, order.status) : null
  const actions = order?.allowed_actions ?? []

  return (
    <Drawer
      open={number !== null}
      onClose={onClose}
      width="lg"
      title={<span className="a-mono">{number}</span>}
      subtitle={
        order &&
        s && (
          <>
            <Badge tone={s.tone}>{s.label}</Badge>
            <span>Placed {dateTime(order.placed_at)}</span>
          </>
        )
      }
      actions={
        order && (
          <button
            type="button"
            className="a-btn a-btn--ghost a-btn--sm"
            onClick={() =>
              void download(`/admin/orders/${encodeURIComponent(order.number)}/invoice`)
                .then(() => res.reload())
                .catch((e) => toast.error('Invoice failed', (e as Error).message))
            }
          >
            <Icon name="receipt" />
            Invoice
          </button>
        )
      }
      footer={
        order &&
        actions.length > 0 && (
          <>
            {actions.includes('cancel') && (
              <button
                type="button"
                className="a-btn a-btn--danger-ghost"
                disabled={busy}
                onClick={async () => {
                  const ok = await confirm({ title: `Cancel ${order.number}?`, body: 'The customer can no longer pay for this order. Start a new order if they still want the design.', confirmLabel: 'Cancel order', tone: 'danger' })
                  if (ok) void act('cancel')
                }}
              >
                Cancel order
              </button>
            )}
            {actions.includes('refund') && (
              <button type="button" className="a-btn a-btn--danger-ghost" disabled={busy} onClick={() => setReason('refund')}>
                Mark refunded
              </button>
            )}
            <span style={{ flex: 1 }} />
            {actions.includes('reject') && (
              <button type="button" className="a-btn a-btn--secondary" disabled={busy} onClick={() => setReason('reject')}>
                Reject payment
              </button>
            )}
            {actions.includes('approve') && (
              <button
                type="button"
                className="a-btn a-btn--primary"
                disabled={busy}
                onClick={async () => {
                  const ok = await confirm({ title: `Approve payment for ${order.number}?`, body: `Confirm you received ${money(order.total)} from the reference shown. The customer’s invitation is unlocked immediately.`, confirmLabel: 'Approve payment' })
                  if (ok) void act('approve')
                }}
              >
                <Icon name="check" />
                Approve payment
              </button>
            )}
          </>
        )
      }
    >
      {res.error && !order ? (
        <ErrorState message={res.error} onRetry={res.reload} />
      ) : !order ? (
        <div className="a-stack">
          <Skeleton h={64} r={12} />
          <Skeleton h={140} r={12} />
          <Skeleton h={100} r={12} />
        </div>
      ) : (
        <div className="a-stack a-stack--lg">
          {order.status === 'awaiting_verification' && (
            <InlineNotice tone="wait">
              The customer says they paid by {gatewayLabel(order.payments[0]?.gateway)}
              {order.payments[0]?.payer_reference ? (
                <>
                  {' '}
                  with reference <strong className="a-mono">{order.payments[0].payer_reference}</strong>
                </>
              ) : null}
              . Check your statement for {money(order.total)}, then approve or reject.
            </InlineNotice>
          )}

          {order.customer && (
            <section className="a-section">
              <h3>Customer</h3>
              <div className="a-person">
                <Avatar name={order.customer.name} size={40} />
                <div className="a-cell__text">
                  <strong>{order.customer.name}</strong>
                  <small>
                    {order.customer.email}
                    {order.customer.phone ? ` · ${order.customer.phone}` : ''}
                  </small>
                </div>
                {can('customers') && (
                  <Link className="a-btn a-btn--ghost a-btn--sm" to={`/admin/customers?customer=${order.customer.id}`}>
                    Profile
                  </Link>
                )}
              </div>
              <div className="a-row a-faint">
                <span>{plural(order.customer.orders_count, 'order')}</span>
                <span>·</span>
                <span>{money(order.customer.total_spent)} spent</span>
                {order.customer.status === 'suspended' && <Badge tone="bad">Suspended</Badge>}
              </div>
            </section>
          )}

          <section className="a-section">
            <h3>Items</h3>
            <dl className="a-dl a-dl--money">
              {order.items.map((i, idx) => (
                <div key={`${i.name}-${idx}`}>
                  <dt>
                    {i.name}
                    {i.quantity > 1 ? ` × ${i.quantity}` : ''}
                    {i.type !== 'design' && <small> · add-on</small>}
                  </dt>
                  <dd className="a-num">{money(i.total)}</dd>
                </div>
              ))}
              {order.discount_total > 0 && (
                <div>
                  <dt>
                    Discount
                    {order.coupon_code && (
                      <>
                        {' '}
                        <Link className="a-link a-mono" to={`/admin/coupons?q=${encodeURIComponent(order.coupon_code)}`}>
                          {order.coupon_code}
                        </Link>
                      </>
                    )}
                  </dt>
                  <dd className="a-num">−{money(order.discount_total)}</dd>
                </div>
              )}
              <div className="is-total">
                <dt>Total</dt>
                <dd className="a-num">{money(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="a-section">
            <h3>Payments</h3>
            {order.payments.length ? (
              <ul className="a-plist">
                {order.payments.map((p) => {
                  const ps = statusOf(PAYMENT_STATUS, p.status)
                  return (
                    <li key={p.id}>
                      <div className="a-row a-row--between">
                        <strong>
                          {gatewayLabel(p.gateway)}
                          {p.method ? <span className="a-faint"> · {p.method}</span> : null}
                        </strong>
                        <span className="a-row a-row--tight">
                          <span className="a-num">{money(p.amount)}</span>
                          <Badge tone={ps.tone}>{ps.label}</Badge>
                        </span>
                      </div>
                      <small className="a-faint">
                        {[p.payer_reference && `Ref ${p.payer_reference}`, p.gateway_txn_id && `Txn ${p.gateway_txn_id}`, p.paid_at ? `Paid ${dateTime(p.paid_at)}` : `Started ${dateTime(p.created_at)}`].filter(Boolean).join(' · ')}
                      </small>
                      {p.failure_reason && <small className="a-bad-text">{p.failure_reason}</small>}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="a-muted">The customer hasn’t started paying yet.</p>
            )}
          </section>

          <section className="a-section">
            <h3>Invitation</h3>
            {order.invitation ? (
              <div className="a-row a-row--between">
                <span className="a-cell__text">
                  <strong>{order.design?.name ?? 'Invitation'}</strong>
                  <small>/i/{order.invitation.slug}</small>
                </span>
                <span className="a-row a-row--tight">
                  <a className="a-btn a-btn--ghost a-btn--sm" href={`/i/${order.invitation.slug}`} target="_blank" rel="noreferrer">
                    <Icon name="external" />
                    Open
                  </a>
                  {can('invitations') && (
                    <Link className="a-btn a-btn--ghost a-btn--sm" to={`/admin/invitations/${order.invitation.id}`}>
                      <Icon name="edit" />
                      Edit
                    </Link>
                  )}
                </span>
              </div>
            ) : (
              <p className="a-muted">Created automatically once the payment is confirmed.</p>
            )}
          </section>

          <section className="a-section">
            <h3>Internal note</h3>
            <Field label="Only visible to the studio team" counter={{ value: note.length, max: 2000 }}>
              <Textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Called the customer, payment confirmed by phone" />
            </Field>
            <div className="a-row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="a-btn a-btn--secondary a-btn--sm" disabled={savingNote || note === (order.notes ?? '')} onClick={() => void saveNote()}>
                {savingNote ? 'Saving…' : 'Save note'}
              </button>
            </div>
          </section>

          <section className="a-section">
            <h3>History</h3>
            <ol className="a-timeline">
              {[...order.timeline].reverse().map((t, i) => (
                <li key={`${t.at}-${i}`} className={`is-${t.tone}`}>
                  <strong>{t.title}</strong>
                  <small>{dateTime(t.at)}</small>
                  {t.detail && <p>{t.detail}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}

      <ReasonModal action={reason} busy={busy} number={order?.number ?? ''} onClose={() => setReason(null)} onSubmit={(text) => reason && void act(reason, { reason: text })} />
    </Drawer>
  )
}

function plural(n: number, word: string) {
  return `${num(n)} ${n === 1 ? word : `${word}s`}`
}

function ReasonModal({ action, busy, number, onClose, onSubmit }: { action: ReasonAction | null; busy: boolean; number: string; onClose: () => void; onSubmit: (reason: string) => void }) {
  const [text, setText] = useState('')
  useEffect(() => {
    if (action) setText('')
  }, [action])
  const copy =
    action === 'reject'
      ? { title: `Reject payment for ${number}`, body: 'The order returns to “Payment failed” and the customer can try again.', label: 'Reason shown to the customer', placeholder: 'e.g. We couldn’t find this reference on our bKash statement.', cta: 'Reject payment' }
      : { title: `Refund ${number}`, body: 'Record a refund you’ve already sent. The invitation is archived and stops being visible to guests.', label: 'Reason (internal)', placeholder: 'e.g. Customer cancelled the wedding', cta: 'Mark refunded' }
  return (
    <Modal
      open={action !== null}
      onClose={onClose}
      size="sm"
      title={copy.title}
      description={copy.body}
      footer={
        <>
          <button type="button" className="a-btn a-btn--secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="a-btn a-btn--danger" disabled={busy || !text.trim()} onClick={() => onSubmit(text.trim())}>
            {busy ? 'Working…' : copy.cta}
          </button>
        </>
      }
    >
      <Field label={copy.label} counter={{ value: text.length, max: 200 }}>
        <Textarea rows={3} maxLength={200} value={text} onChange={(e) => setText(e.target.value)} placeholder={copy.placeholder} autoFocus />
      </Field>
    </Modal>
  )
}
