import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiError } from '../../lib/api'
import {
  adminOrderAction,
  adminOrderNote,
  deleteAdminCoupon,
  fetchAdminCoupons,
  fetchAdminCustomers,
  fetchAdminDesigns,
  fetchAdminOrder,
  fetchAdminOrders,
  fetchAdminSupport,
  money,
  ORDER_STATUS,
  saveAdminCoupon,
  saveAdminDesignCommerce,
  setAdminCustomerStatus,
  setAdminSupportStatus,
  shortDate,
  type Coupon,
  type Customer,
  type Design,
  type Order,
  type SupportMessage,
} from '../../lib/commerce'
import './commerce-admin.css'

function Status({ value }: { value: string }) {
  const s = ORDER_STATUS[value] || { label: value, tone: 'muted' }
  return <span className={`c-pill c-pill--${s.tone}`}>{s.label}</span>
}

function useFlash() {
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => {
    if (!flash) return
    const t = window.setTimeout(() => setFlash(null), 4500)
    return () => window.clearTimeout(t)
  }, [flash])
  const node = flash ? (
    <p className={`c-flash${flash.ok ? '' : ' c-flash--bad'}`} role={flash.ok ? 'status' : 'alert'}>
      {flash.text}
    </p>
  ) : null
  return { setFlash, node }
}

/* ——— Orders ——— */

const ORDER_FILTERS = ['', 'awaiting_verification', 'pending_payment', 'fulfilled', 'payment_failed', 'refunded', 'cancelled']

export function OrdersAdminPage() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<Order[] | null>(null)
  const [meta, setMeta] = useState({ total: 0, page: 1, last_page: 1 })
  const [open, setOpen] = useState<string | null>(params.get('order'))
  const { setFlash, node } = useFlash()

  const load = useCallback(async () => {
    const res = await fetchAdminOrders({ status: status || undefined, q: q || undefined, page })
    setRows(res.data)
    setMeta(res.meta)
  }, [status, q, page])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="admin-page c-page">
      <header className="admin-page__head">
        <div>
          <h1>Orders</h1>
          <p>{meta.total} orders. Approve manual payments, refund, and follow each purchase to its invitation.</p>
        </div>
      </header>
      {node}
      <div className="c-toolbar">
        <div className="c-chips" role="tablist" aria-label="Filter by status">
          {ORDER_FILTERS.map((f) => (
            <button
              key={f || 'all'}
              type="button"
              role="tab"
              aria-selected={status === f}
              className={status === f ? 'is-on' : ''}
              onClick={() => {
                setPage(1)
                setParams(f ? { status: f } : {}, { replace: true })
              }}
            >
              {f ? ORDER_STATUS[f].label : 'All'}
            </button>
          ))}
        </div>
        <form
          className="c-search"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            void load()
          }}
        >
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order number, name or email" aria-label="Search orders" />
        </form>
      </div>

      <div className="c-table" role="table" aria-label="Orders">
        <div className="c-row c-row--head" role="row">
          <span role="columnheader">Order</span>
          <span role="columnheader">Customer</span>
          <span role="columnheader">Design</span>
          <span role="columnheader">Payment</span>
          <span role="columnheader">Status</span>
          <span role="columnheader" className="num">
            Total
          </span>
        </div>
        {rows?.map((o) => {
          const p = o.payments[o.payments.length - 1]
          return (
            <button key={o.number} type="button" className="c-row" role="row" onClick={() => setOpen(o.number)}>
              <span role="cell">
                <strong>{o.number}</strong>
                <small>{shortDate(o.placed_at)}</small>
              </span>
              <span role="cell">
                {o.customer?.name}
                <small>{o.customer?.email}</small>
              </span>
              <span role="cell">{o.design?.name}</span>
              <span role="cell">
                {p?.gateway}
                {p?.payer_reference && <small>{p.payer_reference}</small>}
              </span>
              <span role="cell">
                <Status value={o.status} />
              </span>
              <span role="cell" className="num">
                {money(o.total, o.currency)}
              </span>
            </button>
          )
        })}
        {rows && rows.length === 0 && <p className="c-empty">No orders match.</p>}
        {!rows && <p className="c-empty">Loading…</p>}
      </div>

      {meta.last_page > 1 && (
        <div className="c-pager">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>
            Page {meta.page} of {meta.last_page}
          </span>
          <button type="button" disabled={page >= meta.last_page} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}

      {open && (
        <OrderDrawer
          number={open}
          onClose={() => setOpen(null)}
          onChanged={(text) => {
            setFlash({ ok: true, text })
            void load()
          }}
          onError={(text) => setFlash({ ok: false, text })}
        />
      )}
    </div>
  )
}

function OrderDrawer({ number, onClose, onChanged, onError }: { number: string; onClose: () => void; onChanged: (t: string) => void; onError: (t: string) => void }) {
  const [order, setOrder] = useState<Awaited<ReturnType<typeof fetchAdminOrder>> | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => setOrder(await fetchAdminOrder(number)), [number])
  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const act = async (action: 'approve' | 'reject' | 'refund' | 'cancel', ask?: string) => {
    let payload: Record<string, unknown> = {}
    if (ask) {
      const reason = window.prompt(ask)
      if (!reason) return
      payload = { reason }
    } else if (!window.confirm(`${action[0].toUpperCase()}${action.slice(1)} order ${number}?`)) return
    setBusy(true)
    try {
      await adminOrderAction(number, action, payload)
      onChanged(`Order ${number}: ${action} done.`)
      await load()
    } catch (err) {
      onError(apiError(err))
    } finally {
      setBusy(false)
    }
  }

  const saveNote = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    try {
      await adminOrderNote(number, String(new FormData(e.currentTarget).get('notes') || ''))
      onChanged('Note saved.')
    } catch (err) {
      onError(apiError(err))
    }
  }

  const frontend = window.location.origin

  return (
    <div className="c-drawer" role="dialog" aria-modal="true" aria-label={`Order ${number}`}>
      <button type="button" className="c-drawer__scrim" aria-label="Close" onClick={onClose} />
      <aside className="c-drawer__panel">
        <header>
          <div>
            <h2>{number}</h2>
            {order && <Status value={order.status} />}
          </div>
          <button type="button" className="studio-btn studio-btn--ghost" onClick={onClose}>
            Close
          </button>
        </header>
        {!order ? (
          <p className="c-empty">Loading…</p>
        ) : (
          <>
            <section>
              <h3>Customer</h3>
              <p>
                {order.customer?.name} · {order.customer?.email}
                {order.customer?.phone && ` · ${order.customer.phone}`}
              </p>
            </section>
            <section>
              <h3>Items</h3>
              <dl className="c-sum">
                {order.items.map((i) => (
                  <div key={i.name}>
                    <dt>{i.name}</dt>
                    <dd>{money(i.total, order.currency)}</dd>
                  </div>
                ))}
                {!!order.discount_total && (
                  <div>
                    <dt>Discount {order.coupon_code}</dt>
                    <dd>−{money(order.discount_total, order.currency)}</dd>
                  </div>
                )}
                <div className="is-total">
                  <dt>Total</dt>
                  <dd>{money(order.total, order.currency)}</dd>
                </div>
              </dl>
            </section>
            <section>
              <h3>Payments</h3>
              {order.payments.map((p) => (
                <p key={p.id} className="c-line">
                  <strong>{p.gateway}</strong> · {p.status} · {money(p.amount, order.currency)}
                  {p.method && ` · ${p.method}`}
                  {p.payer_reference && ` · ref ${p.payer_reference}`}
                  {p.gateway_txn_id && ` · txn ${p.gateway_txn_id}`}
                  {p.failure_reason && ` · ${p.failure_reason}`}
                </p>
              ))}
            </section>
            {order.invitation && (
              <section>
                <h3>Invitation</h3>
                <p className="c-line">
                  <a href={`${frontend}/i/${order.invitation.slug}`} target="_blank" rel="noreferrer">
                    /i/{order.invitation.slug}
                  </a>{' '}
                  · {order.invitation.lifecycle} ·{' '}
                  <a href={`/admin/invitations/${order.invitation.id}`}>Open in editor</a>
                </p>
              </section>
            )}
            <div className="c-actions">
              {order.status === 'awaiting_verification' && (
                <>
                  <button type="button" className="studio-btn studio-btn--primary" disabled={busy} onClick={() => void act('approve')}>
                    Approve payment
                  </button>
                  <button type="button" className="studio-btn studio-btn--ghost" disabled={busy} onClick={() => void act('reject', 'Why is this payment rejected? The customer will see this.')}>
                    Reject
                  </button>
                </>
              )}
              {['paid', 'fulfilled'].includes(order.status) && (
                <button type="button" className="studio-btn studio-btn--ghost c-danger" disabled={busy} onClick={() => void act('refund', 'Refund reason (internal):')}>
                  Mark refunded
                </button>
              )}
              {['pending_payment', 'payment_failed', 'awaiting_verification'].includes(order.status) && (
                <button type="button" className="studio-btn studio-btn--ghost" disabled={busy} onClick={() => void act('cancel')}>
                  Cancel order
                </button>
              )}
            </div>
            <form onSubmit={saveNote} className="c-note">
              <label>
                Internal note
                <textarea name="notes" defaultValue={order.notes || ''} rows={3} />
              </label>
              <button className="studio-btn studio-btn--ghost">Save note</button>
            </form>
            {order.events.length > 0 && (
              <section>
                <h3>Gateway events</h3>
                {order.events.map((e, i) => (
                  <p key={i} className="c-line">
                    {shortDate(e.at)} · {e.type} {e.verified ? '· verified' : ''}
                  </p>
                ))}
              </section>
            )}
          </>
        )}
      </aside>
    </div>
  )
}

/* ——— Customers ——— */

export function CustomersAdminPage() {
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<(Customer & { orders_count?: number; invitations_count?: number })[] | null>(null)
  const { setFlash, node } = useFlash()

  const load = useCallback(async () => setRows((await fetchAdminCustomers({ q: q || undefined })).data), [q])
  useEffect(() => {
    void load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = async (c: Customer) => {
    const next = c.status === 'suspended' ? 'active' : 'suspended'
    if (!window.confirm(next === 'suspended' ? `Suspend ${c.email}? They will be signed out.` : `Reactivate ${c.email}?`)) return
    try {
      await setAdminCustomerStatus(c.id, next)
      setFlash({ ok: true, text: `${c.email} is now ${next}.` })
      await load()
    } catch (err) {
      setFlash({ ok: false, text: apiError(err) })
    }
  }

  return (
    <div className="admin-page c-page">
      <header className="admin-page__head">
        <div>
          <h1>Customers</h1>
          <p>People who created an account to buy an invitation.</p>
        </div>
      </header>
      {node}
      <div className="c-toolbar">
        <form
          className="c-search"
          onSubmit={(e) => {
            e.preventDefault()
            void load()
          }}
        >
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or phone" aria-label="Search customers" />
        </form>
      </div>
      <div className="c-table c-table--customers">
        <div className="c-row c-row--head">
          <span>Customer</span>
          <span>Phone</span>
          <span>Orders</span>
          <span>Invitations</span>
          <span>Status</span>
          <span />
        </div>
        {rows?.map((c) => (
          <div key={c.id} className="c-row">
            <span>
              <strong>{c.name}</strong>
              <small>
                {c.email} {c.email_verified ? '· verified' : '· unverified'}
              </small>
            </span>
            <span>{c.phone || '—'}</span>
            <span>{c.orders_count ?? 0}</span>
            <span>{c.invitations_count ?? 0}</span>
            <span>
              <span className={`c-pill c-pill--${c.status === 'suspended' ? 'bad' : 'ok'}`}>{c.status || 'active'}</span>
            </span>
            <span className="num">
              <button type="button" className="studio-btn studio-btn--ghost" onClick={() => void toggle(c)}>
                {c.status === 'suspended' ? 'Reactivate' : 'Suspend'}
              </button>
            </span>
          </div>
        ))}
        {rows && rows.length === 0 && <p className="c-empty">No customers yet.</p>}
      </div>
    </div>
  )
}

/* ——— Coupons ——— */

const toMinor = (v: FormDataEntryValue | null) => (v === null || v === '' ? null : Math.round(Number(v) * 100))

export function CouponsAdminPage() {
  const [rows, setRows] = useState<Coupon[]>([])
  const [editing, setEditing] = useState<Coupon | 'new' | null>(null)
  const { setFlash, node } = useFlash()

  const load = async () => setRows(await fetchAdminCoupons())
  useEffect(() => {
    void load()
  }, [])

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const type = String(fd.get('type')) as Coupon['type']
    const value = Number(fd.get('value'))
    try {
      await saveAdminCoupon(
        {
          code: String(fd.get('code')).trim(),
          type,
          value: type === 'fixed' ? Math.round(value * 100) : Math.round(value),
          max_discount: toMinor(fd.get('max_discount')),
          min_subtotal: toMinor(fd.get('min_subtotal')),
          usage_limit: fd.get('usage_limit') ? Number(fd.get('usage_limit')) : null,
          per_customer_limit: fd.get('per_customer_limit') ? Number(fd.get('per_customer_limit')) : null,
          starts_at: (fd.get('starts_at') as string) || null,
          ends_at: (fd.get('ends_at') as string) || null,
          is_active: fd.get('is_active') === 'on',
        },
        editing && editing !== 'new' ? editing.id : undefined,
      )
      setFlash({ ok: true, text: 'Coupon saved.' })
      setEditing(null)
      await load()
    } catch (err) {
      setFlash({ ok: false, text: apiError(err) })
    }
  }

  const c = editing && editing !== 'new' ? editing : null

  return (
    <div className="admin-page c-page">
      <header className="admin-page__head">
        <div>
          <h1>Coupons</h1>
          <p>Discount codes customers enter at checkout.</p>
        </div>
        <button type="button" className="studio-btn studio-btn--primary" onClick={() => setEditing('new')}>
          New coupon
        </button>
      </header>
      {node}
      {editing && (
        <form className="admin-form c-card" onSubmit={save} key={c?.id || 'new'}>
          <label>
            Code
            <input name="code" defaultValue={c?.code} required maxLength={40} pattern="[A-Za-z0-9_-]+" />
          </label>
          <label>
            Type
            <select name="type" defaultValue={c?.type || 'percent'}>
              <option value="percent">Percent off</option>
              <option value="fixed">Fixed amount off (৳)</option>
            </select>
          </label>
          <label>
            Value (percent or ৳)
            <input name="value" type="number" min={1} step="any" required defaultValue={c ? (c.type === 'fixed' ? c.value / 100 : c.value) : ''} />
          </label>
          <label>
            Max discount (৳)
            <input name="max_discount" type="number" min={0} step="any" defaultValue={c?.max_discount != null ? c.max_discount / 100 : ''} />
          </label>
          <label>
            Minimum order (৳)
            <input name="min_subtotal" type="number" min={0} step="any" defaultValue={c?.min_subtotal ? c.min_subtotal / 100 : ''} />
          </label>
          <label>
            Total uses
            <input name="usage_limit" type="number" min={1} defaultValue={c?.usage_limit ?? ''} />
          </label>
          <label>
            Uses per customer
            <input name="per_customer_limit" type="number" min={1} defaultValue={c?.per_customer_limit ?? ''} />
          </label>
          <label>
            Starts
            <input name="starts_at" type="date" defaultValue={c?.starts_at?.slice(0, 10) || ''} />
          </label>
          <label>
            Ends
            <input name="ends_at" type="date" defaultValue={c?.ends_at?.slice(0, 10) || ''} />
          </label>
          <label className="c-check">
            <input name="is_active" type="checkbox" defaultChecked={c ? c.is_active : true} /> Active
          </label>
          <div className="admin-actions">
            <button className="primary">Save coupon</button>
            <button type="button" onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="c-table c-table--coupons">
        <div className="c-row c-row--head">
          <span>Code</span>
          <span>Discount</span>
          <span>Used</span>
          <span>Window</span>
          <span>Status</span>
          <span />
        </div>
        {rows.map((r) => (
          <div key={r.id} className="c-row">
            <span>
              <strong>{r.code}</strong>
            </span>
            <span>
              {r.type === 'percent' ? `${r.value}%` : money(r.value)}
              {r.max_discount ? <small>max {money(r.max_discount)}</small> : null}
            </span>
            <span>
              {r.used_count}
              {r.usage_limit ? ` / ${r.usage_limit}` : ''}
            </span>
            <span>
              {r.starts_at ? shortDate(r.starts_at) : 'Now'} – {r.ends_at ? shortDate(r.ends_at) : 'no end'}
            </span>
            <span>
              <span className={`c-pill c-pill--${r.is_active ? 'ok' : 'muted'}`}>{r.is_active ? 'Active' : 'Off'}</span>
            </span>
            <span className="num c-row__btns">
              <button type="button" className="studio-btn studio-btn--ghost" onClick={() => setEditing(r)}>
                Edit
              </button>
              <button
                type="button"
                className="studio-btn studio-btn--ghost"
                onClick={async () => {
                  if (!window.confirm(`Remove ${r.code}? Used coupons are switched off instead.`)) return
                  await deleteAdminCoupon(r.id)
                  await load()
                }}
              >
                Remove
              </button>
            </span>
          </div>
        ))}
        {rows.length === 0 && <p className="c-empty">No coupons yet.</p>}
      </div>
    </div>
  )
}

/* ——— Design pricing ——— */

export function DesignsCommercePage() {
  const [rows, setRows] = useState<(Design & { status: string; sort_order?: number; orders?: number })[]>([])
  const { setFlash, node } = useFlash()

  const load = async () => setRows(await fetchAdminDesigns())
  useEffect(() => {
    void load()
  }, [])

  const save = async (e: FormEvent<HTMLFormElement>, d: Design & { sort_order?: number }) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    try {
      await saveAdminDesignCommerce(d.id, {
        tagline: String(fd.get('tagline') || '') || null,
        category: String(fd.get('category') || '') || null,
        price: Math.round(Number(fd.get('price')) * 100),
        compare_at_price: fd.get('compare_at_price') ? Math.round(Number(fd.get('compare_at_price')) * 100) : null,
        is_purchasable: fd.get('is_purchasable') === 'on',
        featured: fd.get('featured') === 'on',
        sort_order: Number(fd.get('sort_order') || 0),
        includes: String(fd.get('includes') || '')
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      })
      setFlash({ ok: true, text: `${d.name} saved. Price changes are recorded in the price history.` })
      await load()
    } catch (err) {
      setFlash({ ok: false, text: apiError(err) })
    }
  }

  return (
    <div className="admin-page c-page">
      <header className="admin-page__head">
        <div>
          <h1>Designs & pricing</h1>
          <p>What customers see in the shop. Prices are in taka.</p>
        </div>
      </header>
      {node}
      {rows.map((d) => (
        <form key={d.id} className="admin-form c-card c-design" onSubmit={(e) => void save(e, d)}>
          <div className="c-design__head full">
            <img src={d.art?.cover || ''} alt="" />
            <div>
              <h2>{d.name}</h2>
              <p>
                {d.slug} · {d.status} · {d.orders ?? 0} paid orders
              </p>
            </div>
          </div>
          <label>
            Price (৳)
            <input name="price" type="number" min={0} step="1" required defaultValue={d.price / 100} />
          </label>
          <label>
            Compare-at price (৳)
            <input name="compare_at_price" type="number" min={0} step="1" defaultValue={d.compare_at_price ? d.compare_at_price / 100 : ''} />
          </label>
          <label>
            Category
            <input name="category" defaultValue={d.category || ''} maxLength={60} />
          </label>
          <label>
            Sort order
            <input name="sort_order" type="number" min={0} defaultValue={d.sort_order ?? 0} />
          </label>
          <label className="full">
            Tagline
            <input name="tagline" defaultValue={d.tagline || ''} maxLength={160} />
          </label>
          <label className="full">
            What's included (one per line)
            <textarea name="includes" defaultValue={(d.includes || []).join('\n')} rows={4} />
          </label>
          <label className="c-check">
            <input name="is_purchasable" type="checkbox" defaultChecked={d.is_purchasable} /> On sale
          </label>
          <label className="c-check">
            <input name="featured" type="checkbox" defaultChecked={d.featured} /> Featured
          </label>
          <div className="admin-actions full">
            <button className="primary">Save {d.name}</button>
          </div>
        </form>
      ))}
    </div>
  )
}

/* ——— Support ——— */

export function SupportAdminPage() {
  const [status, setStatus] = useState('open')
  const [rows, setRows] = useState<SupportMessage[]>([])

  const load = useCallback(async () => setRows(await fetchAdminSupport({ status })), [status])
  useEffect(() => {
    void load()
  }, [load])

  const visible = rows.filter((r) => !status || r.status === status)

  return (
    <div className="admin-page c-page">
      <header className="admin-page__head">
        <div>
          <h1>Support inbox</h1>
          <p>Messages from the contact page.</p>
        </div>
      </header>
      <div className="c-toolbar">
        <div className="c-chips">
          {['open', 'closed', ''].map((s) => (
            <button key={s || 'all'} type="button" className={status === s ? 'is-on' : ''} onClick={() => setStatus(s)}>
              {s ? s[0].toUpperCase() + s.slice(1) : 'All'}
            </button>
          ))}
        </div>
      </div>
      <div className="c-messages">
        {visible.map((m) => (
          <article key={m.id} className="c-card">
            <header>
              <div>
                <h3>{m.subject}</h3>
                <p>
                  {m.name} · <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}>{m.email}</a> · {shortDate(m.created_at)}
                </p>
              </div>
              <button
                type="button"
                className="studio-btn studio-btn--ghost"
                onClick={async () => {
                  await setAdminSupportStatus(m.id, m.status === 'open' ? 'closed' : 'open')
                  await load()
                }}
              >
                {m.status === 'open' ? 'Mark done' : 'Reopen'}
              </button>
            </header>
            <p className="c-body">{m.body}</p>
          </article>
        ))}
        {visible.length === 0 && <p className="c-empty">Nothing here.</p>}
      </div>
    </div>
  )
}
