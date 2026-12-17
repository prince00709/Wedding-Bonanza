import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Drawer } from '../ui/overlay'
import { confirm, toast } from '../ui/feedback'
import { Avatar, Badge, CopyButton, EmptyState, ErrorState, PageHeader, Pagination, Skeleton, Stat, Tabs } from '../ui/kit'
import { BulkBar, DateFilter, ExportMenu, FilterBar, FilterSelect, SearchInput } from '../ui/filters'
import { DataTable, type Column } from '../ui/DataTable'
import { apiError, getData, getList, send, type ListMeta } from '../lib/http'
import { ago, date, dateTime, money, num } from '../lib/format'
import { useListState, useResource, useSelection } from '../lib/hooks'
import { CUSTOMER_STATUS, INVITATION_STATUS, ORDER_STATUS, TICKET_STATUS, gatewayLabel, statusOf } from '../lib/status'
import { useBreadcrumb, usePermissions } from '../shell/nav'

interface CustomerRow {
  id: number
  name: string
  email: string
  phone: string | null
  email_verified: boolean
  created_at: string
  status: 'active' | 'suspended'
  orders_count: number
  paid_orders_count: number
  total_spent: number
  invitations_count: number
  last_login_at: string | null
}

type CustomerMeta = ListMeta & { counts?: Record<string, number>; summary?: { new_30d: number; buyers: number; active_30d: number } }

interface CustomerDetail extends CustomerRow {
  orders: { number: string; status: string; status_label: string; total: number; design: string | null; gateway: string | null; placed_at: string; paid_at: string | null }[]
  invitations: { id: number; title: string; slug: string; status: string; lifecycle: string | null; theme: string | null; rsvps: number; created_at: string }[]
  tickets: { id: number; ticket: string; subject: string; status: string; at: string }[]
  timeline: { at: string; title: string; detail: string | null; tone: string }[]
}

const FILTER_KEYS = ['q', 'verified', 'orders', 'activity', 'from', 'to']

export function CustomersPage() {
  const list = useListState({ sort: 'created_at', dir: 'desc' }, ['customer'])
  const res = useResource((signal) => getList<CustomerRow, CustomerMeta>('/admin/customers', list.query, signal), [list.key])
  const rows = res.data?.data
  const meta = res.data?.meta
  const counts = meta?.counts ?? {}
  const summary = meta?.summary
  const sel = useSelection((rows ?? []).map((r) => r.id))
  const openId = Number(list.get('customer')) || null
  const status = list.get('status')
  const activeFilters = FILTER_KEYS.filter((k) => list.get(k)).length

  const columns: Column<CustomerRow>[] = [
    {
      key: 'name',
      header: 'Customer',
      sortKey: 'name',
      primary: true,
      render: (c) => (
        <span className="a-cell">
          <Avatar name={c.name} size={32} />
          <span className="a-cell__text">
            <strong>{c.name}</strong>
            <small>
              {c.email}
              {!c.email_verified && ' · unverified'}
            </small>
          </span>
        </span>
      ),
    },
    { key: 'phone', header: 'Phone', hideOnMobile: true, render: (c) => (c.phone ? <span className="a-nowrap">{c.phone}</span> : <span className="a-faint">—</span>) },
    {
      key: 'orders',
      header: 'Orders',
      sortKey: 'orders_count',
      align: 'end',
      render: (c) => (
        <span className="a-num" title={`${c.paid_orders_count} paid of ${c.orders_count}`}>
          {num(c.paid_orders_count)}
          <span className="a-faint"> / {num(c.orders_count)}</span>
        </span>
      ),
    },
    { key: 'spent', header: 'Spent', sortKey: 'total_spent', align: 'end', render: (c) => <span className="a-num">{c.total_spent ? money(c.total_spent) : <span className="a-faint">—</span>}</span> },
    { key: 'invitations', header: 'Invitations', align: 'end', hideOnMobile: true, render: (c) => <span className="a-num">{num(c.invitations_count)}</span> },
    { key: 'seen', header: 'Last seen', sortKey: 'last_login_at', hideOnMobile: true, render: (c) => <span className="a-faint a-nowrap">{c.last_login_at ? ago(c.last_login_at) : 'Never'}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (c) => {
        const s = statusOf(CUSTOMER_STATUS, c.status)
        return <Badge tone={s.tone}>{s.label}</Badge>
      },
    },
  ]

  return (
    <div className="a-page">
      <PageHeader title="Customers" description="People with an account. See what they bought, their invitations and support history, and suspend access when needed." actions={<ExportMenu url="/admin/customers/export" params={list.query} />} />

      <div className="a-stats a-stats--compact">
        <Stat label="Customers" value={num(counts.all)} loading={res.initial} />
        <Stat label="New in 30 days" value={num(summary?.new_30d)} loading={res.initial} />
        <Stat label="Have paid" value={num(summary?.buyers)} sub={counts.all ? `${Math.round(((summary?.buyers ?? 0) / counts.all) * 100)}% of customers` : undefined} loading={res.initial} />
        <Stat label="Active in 30 days" value={num(summary?.active_30d)} sub="Signed in recently" loading={res.initial} />
      </div>

      <Tabs
        label="Account status"
        value={status || 'all'}
        onChange={(v) => list.set({ status: v === 'all' ? null : v })}
        items={[
          { value: 'all', label: 'All', count: counts.all },
          { value: 'active', label: 'Active', count: counts.active ?? 0 },
          { value: 'suspended', label: 'Suspended', count: counts.suspended ?? 0 },
        ]}
      />

      <FilterBar active={activeFilters} onClear={() => list.clear(FILTER_KEYS)}>
        <SearchInput value={list.get('q')} onChange={(v) => list.set({ q: v })} placeholder="Name, email, phone or ID" />
        <FilterSelect
          label="Orders"
          value={list.get('orders')}
          onChange={(v) => list.set({ orders: v })}
          options={[
            { value: 'paid', label: 'Has paid' },
            { value: 'repeat', label: 'Repeat buyer' },
            { value: 'any', label: 'Any order' },
            { value: 'none', label: 'No orders' },
          ]}
        />
        <FilterSelect
          label="Activity"
          value={list.get('activity')}
          onChange={(v) => list.set({ activity: v })}
          options={[
            { value: 'active_7d', label: 'Active in 7 days' },
            { value: 'active_30d', label: 'Active in 30 days' },
            { value: 'dormant_90d', label: 'Inactive 90+ days' },
            { value: 'never', label: 'Never signed in' },
          ]}
        />
        <FilterSelect
          label="Email"
          value={list.get('verified')}
          onChange={(v) => list.set({ verified: v })}
          options={[
            { value: '1', label: 'Verified' },
            { value: '0', label: 'Unverified' },
          ]}
        />
        <DateFilter label="Registered" from={list.get('from')} to={list.get('to')} onChange={(from, to) => list.set({ from, to })} />
      </FilterBar>

      <BulkBar count={sel.count} onClear={sel.clear}>
        <ExportMenu url="/admin/customers/export" params={list.query} selectedIds={sel.ids} label="Export selected" />
      </BulkBar>

      <DataTable
        caption="Customers"
        columns={columns}
        rows={rows}
        rowKey={(c) => c.id}
        loading={res.loading}
        initial={res.initial}
        error={res.error}
        onRetry={res.reload}
        sort={list.get('sort')}
        dir={list.get('dir')}
        onSort={list.toggleSort}
        selection={sel}
        onRowClick={(c) => list.set({ customer: c.id }, { keepPage: true })}
        activeKey={openId}
        empty={
          <EmptyState
            icon="users"
            title={activeFilters || status ? 'No customers match' : 'No customers yet'}
            action={
              (activeFilters > 0 || status) && (
                <button type="button" className="a-btn a-btn--secondary" onClick={() => list.clear([...FILTER_KEYS, 'status'])}>
                  Clear filters
                </button>
              )
            }
          >
            {activeFilters || status ? 'Search by part of the name, the full email address or a phone number.' : 'Customers appear here when someone creates an account at checkout or on the sign-up page.'}
          </EmptyState>
        }
      />

      {meta && meta.total > 0 && <Pagination page={meta.page} lastPage={meta.last_page} total={meta.total} from={meta.from} to={meta.to} onPage={(page) => list.set({ page }, { keepPage: true })} perPage={meta.per_page} onPerPage={(n) => list.set({ per_page: n })} perPageOptions={[25, 50, 100]} />}

      <CustomerDrawer
        id={openId}
        onClose={() => list.set({ customer: null }, { keepPage: true })}
        onChanged={(c) => res.setData((prev) => (prev ? { ...prev, data: prev.data.map((r) => (r.id === c.id ? { ...r, status: c.status } : r)) } : prev))}
      />
    </div>
  )
}

function CustomerDrawer({ id, onClose, onChanged }: { id: number | null; onClose: () => void; onChanged: (c: { id: number; status: CustomerRow['status'] }) => void }) {
  const res = useResource((signal) => (id ? getData<CustomerDetail>(`/admin/customers/${id}`, {}, signal) : Promise.resolve(undefined)), [id])
  const c = res.data && res.data.id === id ? res.data : undefined
  const [tab, setTab] = useState<'orders' | 'invitations' | 'support' | 'activity'>('orders')
  const [busy, setBusy] = useState(false)
  const { can } = usePermissions()
  useBreadcrumb(c?.name)

  const toggle = async () => {
    if (!c) return
    const next = c.status === 'suspended' ? 'active' : 'suspended'
    const ok = await confirm(
      next === 'suspended'
        ? { title: `Suspend ${c.name}?`, body: 'They are signed out everywhere and can’t sign in or check out. Their published invitations stay online.', confirmLabel: 'Suspend account', tone: 'danger' }
        : { title: `Reactivate ${c.name}?`, body: 'They can sign in and buy again.', confirmLabel: 'Reactivate' },
    )
    if (!ok) return
    setBusy(true)
    try {
      await send('put', `/admin/customers/${c.id}/status`, { status: next })
      toast.success(next === 'suspended' ? 'Account suspended' : 'Account reactivated', c.email)
      res.setData((prev) => (prev ? { ...prev, status: next } : prev))
      onChanged({ id: c.id, status: next })
      res.reload()
    } catch (e) {
      toast.error('Status not changed', apiError(e))
    } finally {
      setBusy(false)
    }
  }

  const s = c ? statusOf(CUSTOMER_STATUS, c.status) : null

  return (
    <Drawer
      open={id !== null}
      onClose={onClose}
      width="lg"
      title={c?.name ?? 'Customer'}
      subtitle={
        c &&
        s && (
          <>
            <Badge tone={s.tone}>{s.label}</Badge>
            <span>Customer since {date(c.created_at)}</span>
          </>
        )
      }
      footer={
        c && (
          <>
            <a className="a-btn a-btn--secondary" href={`mailto:${c.email}`}>
              <Icon name="mail" />
              Email
            </a>
            {c.orders_count > 0 && can('sales') && (
              <Link className="a-btn a-btn--secondary" to={`/admin/orders?customer_id=${c.id}`}>
                All orders
              </Link>
            )}
            <span style={{ flex: 1 }} />
            <button type="button" className={c.status === 'suspended' ? 'a-btn a-btn--primary' : 'a-btn a-btn--danger-ghost'} disabled={busy} onClick={() => void toggle()}>
              {c.status === 'suspended' ? 'Reactivate account' : 'Suspend account'}
            </button>
          </>
        )
      }
    >
      {res.error && !c ? (
        <ErrorState message={res.error} onRetry={res.reload} />
      ) : !c ? (
        <div className="a-stack">
          <Skeleton h={72} r={12} />
          <Skeleton h={200} r={12} />
        </div>
      ) : (
        <div className="a-stack a-stack--lg">
          <div className="a-person a-person--lg">
            <Avatar name={c.name} size={52} />
            <dl className="a-contact">
              <div>
                <dt>Email</dt>
                <dd>
                  {c.email}
                  <Badge tone={c.email_verified ? 'ok' : 'wait'} dot={false}>
                    {c.email_verified ? 'Verified' : 'Unverified'}
                  </Badge>
                  <CopyButton value={c.email} label="Copy" />
                </dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{c.phone ? <a className="a-link" href={`tel:${c.phone}`}>{c.phone}</a> : <span className="a-faint">Not given</span>}</dd>
              </div>
              <div>
                <dt>Last seen</dt>
                <dd>{c.last_login_at ? dateTime(c.last_login_at) : 'Never signed in'}</dd>
              </div>
            </dl>
          </div>

          <div className="a-stats a-stats--compact a-stats--3">
            <Stat label="Spent" value={money(c.total_spent)} sub={`${num(c.paid_orders_count)} paid orders`} />
            <Stat label="Orders" value={num(c.orders_count)} />
            <Stat label="Invitations" value={num(c.invitations_count)} />
          </div>

          <Tabs
            label="Customer history"
            value={tab}
            onChange={setTab}
            items={[
              { value: 'orders', label: 'Orders', count: c.orders.length },
              { value: 'invitations', label: 'Invitations', count: c.invitations.length },
              { value: 'support', label: 'Support', count: c.tickets.length },
              { value: 'activity', label: 'Activity' },
            ]}
          />

          {tab === 'orders' &&
            (c.orders.length ? (
              <ul className="a-mini-list">
                {c.orders.map((o) => {
                  const os = statusOf(ORDER_STATUS, o.status)
                  return (
                    <li key={o.number}>
                      <Link to={`/admin/orders?order=${encodeURIComponent(o.number)}`} className="a-mini-list__main">
                        <strong className="a-mono">{o.number}</strong>
                        <small>
                          {[o.design, gatewayLabel(o.gateway), date(o.placed_at)].filter((x) => x && x !== '—').join(' · ')}
                        </small>
                      </Link>
                      <span className="a-num">{money(o.total)}</span>
                      <Badge tone={os.tone}>{os.label}</Badge>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="a-muted">No orders yet.</p>
            ))}

          {tab === 'invitations' &&
            (c.invitations.length ? (
              <ul className="a-mini-list">
                {c.invitations.map((i) => {
                  const is = statusOf(INVITATION_STATUS, i.status)
                  return (
                    <li key={i.id}>
                      <Link to={`/admin/invitations/${i.id}`} className="a-mini-list__main">
                        <strong>{i.title}</strong>
                        <small>
                          {[i.theme, `${num(i.rsvps)} RSVPs`, `/i/${i.slug}`].filter(Boolean).join(' · ')}
                        </small>
                      </Link>
                      <a className="a-iconbtn" href={`/i/${i.slug}`} target="_blank" rel="noreferrer" aria-label={`Open ${i.title}`}>
                        <Icon name="external" />
                      </a>
                      <Badge tone={is.tone}>{is.label}</Badge>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="a-muted">No invitations yet. One is created automatically when an order is paid.</p>
            ))}

          {tab === 'support' &&
            (c.tickets.length ? (
              <ul className="a-mini-list">
                {c.tickets.map((t) => {
                  const ts = statusOf(TICKET_STATUS, t.status)
                  return (
                    <li key={t.id}>
                      <Link to={`/admin/support?ticket=${t.id}`} className="a-mini-list__main">
                        <strong>{t.subject}</strong>
                        <small>
                          {t.ticket} · {ago(t.at)}
                        </small>
                      </Link>
                      <Badge tone={ts.tone}>{ts.label}</Badge>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="a-muted">They haven’t contacted support.</p>
            ))}

          {tab === 'activity' && (
            <ol className="a-timeline">
              {c.timeline.map((t, i) => (
                <li key={`${t.at}-${i}`} className={`is-${t.tone}`}>
                  <strong>{t.title}</strong>
                  <small>{dateTime(t.at)}</small>
                  {t.detail && <p>{t.detail}</p>}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Drawer>
  )
}
