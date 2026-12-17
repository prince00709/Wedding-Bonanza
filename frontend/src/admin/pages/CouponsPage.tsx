import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Drawer, Menu } from '../ui/overlay'
import { confirm, toast } from '../ui/feedback'
import { Badge, Card, Checkbox, CopyButton, EmptyState, ErrorState, Field, Input, PageHeader, Pagination, Segmented, Skeleton, Switch, Tabs } from '../ui/kit'
import { ExportMenu, FilterBar, FilterSelect, RangePicker, SearchInput } from '../ui/filters'
import { DataTable, type Column } from '../ui/DataTable'
import { BarList, CHART, TrendChart } from '../ui/charts'
import { apiError, getData, getList, send, type ListMeta } from '../lib/http'
import { ago, date, money, num } from '../lib/format'
import { useListState, useResource } from '../lib/hooks'
import { COUPON_STATE, statusOf } from '../lib/status'
import { useBreadcrumb } from '../shell/nav'

interface Coupon {
  id: number
  code: string
  description: string | null
  type: 'percent' | 'fixed'
  value: number
  min_subtotal: number | null
  max_discount: number | null
  starts_at: string | null
  ends_at: string | null
  usage_limit: number | null
  per_customer_limit: number | null
  used_count: number
  is_active: boolean
  state: string
  theme_ids: number[]
  applies_to: { id: number; name: string }[]
  discount_given: number
  customers: number
  created_at: string
}

interface CouponDetail extends Coupon {
  redemptions: { id: number; amount: number; order: string | null; order_total: number | null; customer: string | null; email: string | null; at: string }[]
}

interface CouponStats {
  redemptions: number
  discount: number
  customers: number
  all_time_discount: number
  top: { id: number; code: string; uses: number; discount: number }[]
  series: { date: string; uses: number; discount: number }[]
}

const FILTER_KEYS = ['q', 'type']
const STATES = ['active', 'scheduled', 'exhausted', 'expired', 'inactive'] as const

function discountLabel(c: Pick<Coupon, 'type' | 'value' | 'max_discount'>) {
  return c.type === 'percent' ? `${c.value}% off${c.max_discount ? `, up to ${money(c.max_discount)}` : ''}` : `${money(c.value)} off`
}

function windowLabel(c: Pick<Coupon, 'starts_at' | 'ends_at'>) {
  if (!c.starts_at && !c.ends_at) return 'No end date'
  return `${c.starts_at ? date(c.starts_at) : 'Now'} – ${c.ends_at ? date(c.ends_at) : 'no end'}`
}

export function CouponsPage() {
  const navigate = useNavigate()
  const list = useListState({ sort: 'created_at', dir: 'desc' }, ['coupon', 'range'])
  const range = list.get('range') || '30d'
  const res = useResource((signal) => getList<Coupon, ListMeta & { counts?: Record<string, number> }>('/admin/coupons', list.query, signal), [list.key])
  const stats = useResource((signal) => getData<CouponStats>('/admin/coupons/stats', { range }, signal), [range])
  const rows = res.data?.data
  const meta = res.data?.meta
  const counts = meta?.counts ?? {}
  const state = list.get('state')
  const openParam = list.get('coupon')
  const activeFilters = FILTER_KEYS.filter((k) => list.get(k)).length

  const remove = async (c: Coupon) => {
    const ok = await confirm({
      title: `Delete ${c.code}?`,
      body: c.used_count ? 'It has been used, so it will be switched off instead to keep order history intact.' : 'Customers can no longer use it.',
      confirmLabel: c.used_count ? 'Switch off' : 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    try {
      const out = await send('delete', `/admin/coupons/${c.id}`)
      toast.success(out.message ?? 'Done')
      if (openParam === String(c.id)) list.set({ coupon: null }, { keepPage: true })
      res.reload()
    } catch (e) {
      toast.error('Not deleted', apiError(e))
    }
  }

  const columns: Column<Coupon>[] = [
    {
      key: 'code',
      header: 'Code',
      sortKey: 'code',
      primary: true,
      render: (c) => (
        <span className="a-cell__text">
          <strong className="a-mono">{c.code}</strong>
          <small>{c.description || discountLabel(c)}</small>
        </span>
      ),
    },
    { key: 'discount', header: 'Discount', hideOnMobile: true, render: (c) => <span className="a-nowrap">{discountLabel(c)}</span> },
    {
      key: 'used',
      header: 'Uses',
      sortKey: 'used',
      render: (c) =>
        c.usage_limit ? (
          <span className="a-usage-meter" title={`${c.used_count} of ${c.usage_limit}`}>
            <span className="a-num">
              {num(c.used_count)} / {num(c.usage_limit)}
            </span>
            <i style={{ ['--p' as string]: `${Math.min(100, (c.used_count / c.usage_limit) * 100)}%` }} />
          </span>
        ) : (
          <span className="a-num">{num(c.used_count)}</span>
        ),
    },
    { key: 'given', header: 'Discount given', sortKey: 'discount', align: 'end', hideOnMobile: true, render: (c) => <span className="a-num">{money(c.discount_given)}</span> },
    { key: 'window', header: 'Valid', sortKey: 'ends_at', hideOnMobile: true, render: (c) => <span className="a-faint a-nowrap">{windowLabel(c)}</span> },
    {
      key: 'state',
      header: 'Status',
      render: (c) => {
        const s = statusOf(COUPON_STATE, c.state)
        return <Badge tone={s.tone}>{s.label}</Badge>
      },
    },
  ]

  const st = stats.data

  return (
    <div className="a-page">
      <PageHeader
        title="Coupons"
        description="Discount codes customers enter at checkout. Limit them by date, number of uses, minimum order or design."
        actions={
          <>
            <ExportMenu url="/admin/coupons/export" params={list.query} />
            <button type="button" className="a-btn a-btn--primary" onClick={() => list.set({ coupon: 'new' }, { keepPage: true })}>
              <Icon name="plus" />
              New coupon
            </button>
          </>
        }
      />

      <Card title="Redemptions" description={st ? `${num(st.redemptions)} uses · ${num(st.customers)} customers · ${money(st.discount)} discounted` : undefined} actions={<RangePicker range={range} from="" to="" onChange={(v) => list.set({ range: v.range === 'custom' ? null : v.range }, { keepPage: true })} />}>
        {stats.error && !st ? (
          <ErrorState message={stats.error} onRetry={stats.reload} />
        ) : !st ? (
          <Skeleton h={180} w="100%" r={10} />
        ) : (
          <div className="a-analytics">
            <TrendChart
              data={st.series}
              height={180}
              summary="Coupon uses and discount over time"
              series={[
                { key: 'discount', label: 'Discount', color: CHART.burgundy, format: (v) => money(v) },
                { key: 'uses', label: 'Uses', color: CHART.gold, format: (v) => num(v) },
              ]}
            />
            <div className="a-analytics__side">
              <section>
                <h4>Most used</h4>
                <BarList items={st.top.map((t) => ({ key: t.id, label: <span className="a-mono">{t.code}</span>, value: t.uses, hint: money(t.discount) }))} format={(v) => `${num(v)} uses`} empty="No coupons used in this period" />
              </section>
              <p className="a-faint">All-time discount: {money(st.all_time_discount)}</p>
            </div>
          </div>
        )}
      </Card>

      <Tabs
        label="Coupon status"
        value={state || 'all'}
        onChange={(v) => list.set({ state: v === 'all' ? null : v })}
        items={[{ value: 'all', label: 'All' }, ...STATES.map((s) => ({ value: s, label: COUPON_STATE[s].label, count: counts[s] ?? 0 }))]}
      />

      <FilterBar active={activeFilters} onClear={() => list.clear(FILTER_KEYS)}>
        <SearchInput value={list.get('q')} onChange={(v) => list.set({ q: v })} placeholder="Search code or description" />
        <FilterSelect
          label="Type"
          value={list.get('type')}
          onChange={(v) => list.set({ type: v })}
          options={[
            { value: 'percent', label: 'Percentage' },
            { value: 'fixed', label: 'Fixed amount' },
          ]}
        />
      </FilterBar>

      <DataTable
        caption="Coupons"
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
        onRowClick={(c) => list.set({ coupon: c.id }, { keepPage: true })}
        activeKey={Number(openParam) || null}
        rowActions={(c) => (
          <Menu
            label={`Actions for ${c.code}`}
            items={[
              { label: 'Edit', icon: 'edit', onSelect: () => list.set({ coupon: c.id }, { keepPage: true }) },
              { label: 'Copy code', icon: 'copy', onSelect: () => void navigator.clipboard.writeText(c.code).then(() => toast.success('Code copied', c.code)) },
              c.used_count > 0 && { label: 'Orders with this code', icon: 'cart', onSelect: () => navigate(`/admin/orders?coupon=${encodeURIComponent(c.code)}`) },
              { label: 'Delete', icon: 'trash', tone: 'danger', onSelect: () => void remove(c), separatorBefore: true },
            ]}
          />
        )}
        empty={
          <EmptyState
            icon="tag"
            title={state || activeFilters ? 'No coupons match' : 'No coupons yet'}
            action={
              <button type="button" className="a-btn a-btn--primary" onClick={() => list.set({ coupon: 'new' }, { keepPage: true })}>
                <Icon name="plus" />
                New coupon
              </button>
            }
          >
            {state || activeFilters ? 'Try another status tab.' : 'Create a code for a launch, a wedding fair or a returning customer. You decide the discount and its limits.'}
          </EmptyState>
        }
      />

      {meta && meta.total > 0 && <Pagination page={meta.page} lastPage={meta.last_page} total={meta.total} from={meta.from} to={meta.to} onPage={(page) => list.set({ page }, { keepPage: true })} perPage={meta.per_page} onPerPage={(n) => list.set({ per_page: n })} perPageOptions={[25, 50, 100]} />}

      <CouponDrawer
        param={openParam || null}
        onClose={() => list.set({ coupon: null }, { keepPage: true })}
        onSaved={(c) => {
          res.reload()
          stats.reload()
          list.set({ coupon: c.id }, { keepPage: true })
        }}
        onDelete={(c) => void remove(c)}
      />
    </div>
  )
}

interface CouponForm {
  code: string
  description: string
  type: 'percent' | 'fixed'
  value: string
  max_discount: string
  min_subtotal: string
  usage_limit: string
  per_customer_limit: string
  starts_at: string
  ends_at: string
  theme_ids: number[]
  is_active: boolean
}

const EMPTY: CouponForm = { code: '', description: '', type: 'percent', value: '', max_discount: '', min_subtotal: '', usage_limit: '', per_customer_limit: '1', starts_at: '', ends_at: '', theme_ids: [], is_active: true }

function toForm(c: Coupon): CouponForm {
  return {
    code: c.code,
    description: c.description ?? '',
    type: c.type,
    value: c.type === 'fixed' ? String(c.value / 100) : String(c.value),
    max_discount: c.max_discount ? String(c.max_discount / 100) : '',
    min_subtotal: c.min_subtotal ? String(c.min_subtotal / 100) : '',
    usage_limit: c.usage_limit ? String(c.usage_limit) : '',
    per_customer_limit: c.per_customer_limit ? String(c.per_customer_limit) : '',
    starts_at: c.starts_at?.slice(0, 10) ?? '',
    ends_at: c.ends_at?.slice(0, 10) ?? '',
    theme_ids: c.theme_ids ?? [],
    is_active: c.is_active,
  }
}

function randomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return `WB${[...bytes].map((b) => alphabet[b % alphabet.length]).join('')}`
}

function CouponDrawer({ param, onClose, onSaved, onDelete }: { param: string | null; onClose: () => void; onSaved: (c: Coupon) => void; onDelete: (c: Coupon) => void }) {
  const isNew = param === 'new'
  const id = isNew ? null : Number(param) || null
  const res = useResource((signal) => (id ? getData<CouponDetail>(`/admin/coupons/${id}`, {}, signal) : Promise.resolve(undefined)), [id])
  const themes = useResource((signal) => getList<{ id: number; name: string; status: string }>('/admin/themes', { sort: 'sort_order', dir: 'asc' }, signal), [])
  const coupon = res.data && res.data.id === id ? res.data : undefined
  const [form, setForm] = useState<CouponForm>(EMPTY)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  useBreadcrumb(isNew ? 'New coupon' : coupon?.code)

  useEffect(() => {
    if (isNew) setForm({ ...EMPTY, code: randomCode() })
    else if (coupon) setForm(toForm(coupon))
    setErrors({})
  }, [isNew, coupon])

  const set = <K extends keyof CouponForm>(k: K, v: CouponForm[K]) => setForm((f) => ({ ...f, [k]: v }))
  const minor = (v: string) => (v.trim() === '' ? null : Math.round(Number(v) * 100))

  const save = async () => {
    const errs: Record<string, string> = {}
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(form.code)) errs.code = 'Use 3–40 letters, numbers, dashes or underscores.'
    const value = Number(form.value)
    if (!form.value || value <= 0) errs.value = 'Enter the discount.'
    else if (form.type === 'percent' && (value > 100 || !Number.isInteger(value))) errs.value = 'Use a whole percentage from 1 to 100.'
    if (form.starts_at && form.ends_at && form.ends_at < form.starts_at) errs.ends_at = 'The end date is before the start date.'
    if (Object.keys(errs).length) return setErrors(errs)

    setSaving(true)
    setErrors({})
    try {
      const out = await send<Coupon>(coupon ? 'put' : 'post', coupon ? `/admin/coupons/${coupon.id}` : '/admin/coupons', {
        code: form.code.toUpperCase(),
        description: form.description || null,
        type: form.type,
        value: form.type === 'fixed' ? Math.round(value * 100) : value,
        max_discount: form.type === 'percent' ? minor(form.max_discount) : null,
        min_subtotal: minor(form.min_subtotal),
        usage_limit: form.usage_limit ? Number(form.usage_limit) : null,
        per_customer_limit: form.per_customer_limit ? Number(form.per_customer_limit) : null,
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
        theme_ids: form.theme_ids,
        is_active: form.is_active,
      })
      toast.success(coupon ? 'Coupon saved' : 'Coupon created', out.data.code)
      onSaved(out.data)
      res.reload()
    } catch (e) {
      const ve = (e as { response?: { data?: { errors?: Record<string, string[]> } } }).response?.data?.errors
      if (ve) setErrors(Object.fromEntries(Object.entries(ve).map(([k, v]) => [k.split('.')[0], v[0]])))
      toast.error('Not saved', apiError(e))
    } finally {
      setSaving(false)
    }
  }

  const s = coupon ? statusOf(COUPON_STATE, coupon.state) : null
  const preview = Number(form.value) > 0 ? discountLabel({ type: form.type, value: form.type === 'fixed' ? Math.round(Number(form.value) * 100) : Number(form.value), max_discount: form.type === 'percent' ? minor(form.max_discount) : null }) : null

  return (
    <Drawer
      open={param !== null}
      onClose={onClose}
      width="lg"
      title={isNew ? 'New coupon' : coupon ? <span className="a-mono">{coupon.code}</span> : 'Coupon'}
      subtitle={
        coupon &&
        s && (
          <>
            <Badge tone={s.tone}>{s.label}</Badge>
            <span>
              {num(coupon.used_count)} uses · {money(coupon.discount_given)} given
            </span>
          </>
        )
      }
      footer={
        (isNew || coupon) && (
          <>
            {coupon && (
              <button type="button" className="a-btn a-btn--danger-ghost" onClick={() => onDelete(coupon)}>
                <Icon name="trash" />
                Delete
              </button>
            )}
            <span style={{ flex: 1 }} />
            <button type="button" className="a-btn a-btn--secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="a-btn a-btn--primary" disabled={saving} onClick={() => void save()}>
              {saving ? 'Saving…' : isNew ? 'Create coupon' : 'Save changes'}
            </button>
          </>
        )
      }
    >
      {res.error && !isNew && !coupon ? (
        <ErrorState message={res.error} onRetry={res.reload} />
      ) : !isNew && !coupon ? (
        <Skeleton h={320} r={12} />
      ) : (
        <form
          className="a-stack a-stack--lg"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <section className="a-section">
            <h3>Code</h3>
            <div className="a-form-grid">
              <Field label="Code customers type" error={errors.code} hint="Not case-sensitive at checkout.">
                <div className="a-row a-row--tight">
                  <Input className="a-mono" value={form.code} maxLength={40} onChange={(e) => set('code', e.target.value.toUpperCase().replace(/\s+/g, ''))} />
                  <button type="button" className="a-iconbtn" aria-label="Generate a random code" title="Generate a random code" onClick={() => set('code', randomCode())}>
                    <Icon name="refresh" />
                  </button>
                  {coupon && <CopyButton value={coupon.code} />}
                </div>
              </Field>
              <Field label="Internal description" optional error={errors.description}>
                <Input value={form.description} maxLength={255} placeholder="e.g. Dhaka wedding fair 2027" onChange={(e) => set('description', e.target.value)} />
              </Field>
            </div>
          </section>

          <section className="a-section">
            <h3>Discount</h3>
            <Segmented
              label="Discount type"
              value={form.type}
              onChange={(v) => set('type', v)}
              items={[
                { value: 'percent', label: 'Percentage' },
                { value: 'fixed', label: 'Fixed amount' },
              ]}
            />
            <div className="a-form-grid">
              <Field label={form.type === 'percent' ? 'Percent off' : 'Amount off'} error={errors.value}>
                <div className="a-affix">
                  <span>{form.type === 'percent' ? '%' : '৳'}</span>
                  <Input type="number" min={1} max={form.type === 'percent' ? 100 : undefined} step={form.type === 'percent' ? 1 : 'any'} value={form.value} onChange={(e) => set('value', e.target.value)} />
                </div>
              </Field>
              {form.type === 'percent' && (
                <Field label="Maximum discount" optional error={errors.max_discount} hint="Caps the discount on expensive orders.">
                  <div className="a-affix">
                    <span>৳</span>
                    <Input type="number" min={1} value={form.max_discount} onChange={(e) => set('max_discount', e.target.value)} />
                  </div>
                </Field>
              )}
              <Field label="Minimum order" optional error={errors.min_subtotal}>
                <div className="a-affix">
                  <span>৳</span>
                  <Input type="number" min={0} value={form.min_subtotal} onChange={(e) => set('min_subtotal', e.target.value)} />
                </div>
              </Field>
            </div>
            {preview && (
              <p className="a-muted">
                Customers get <strong>{preview}</strong>
                {form.min_subtotal ? ` on orders of ${money(minor(form.min_subtotal))} or more` : ''}.
              </p>
            )}
          </section>

          <section className="a-section">
            <h3>Limits</h3>
            <div className="a-form-grid">
              <Field label="Total uses" optional hint="Leave empty for unlimited." error={errors.usage_limit}>
                <Input type="number" min={1} value={form.usage_limit} onChange={(e) => set('usage_limit', e.target.value)} />
              </Field>
              <Field label="Uses per customer" optional error={errors.per_customer_limit}>
                <Input type="number" min={1} value={form.per_customer_limit} onChange={(e) => set('per_customer_limit', e.target.value)} />
              </Field>
              <Field label="Starts" optional error={errors.starts_at}>
                <Input type="date" value={form.starts_at} onChange={(e) => set('starts_at', e.target.value)} />
              </Field>
              <Field label="Ends" optional hint="Valid until the end of this day." error={errors.ends_at}>
                <Input type="date" value={form.ends_at} min={form.starts_at || undefined} onChange={(e) => set('ends_at', e.target.value)} />
              </Field>
            </div>
            <Switch checked={form.is_active} onChange={(v) => set('is_active', v)} label="Active" description="Turn off to pause the code without deleting it." />
          </section>

          <section className="a-section">
            <h3>Applies to</h3>
            <p className="a-muted">{form.theme_ids.length ? `Only ${form.theme_ids.length === 1 ? 'this design' : `these ${form.theme_ids.length} designs`}.` : 'Every design. Tick designs to limit the code.'}</p>
            {themes.initial ? (
              <Skeleton h={40} />
            ) : (
              <div className="a-check-grid">
                {(themes.data?.data ?? []).map((t) => (
                  <Checkbox key={t.id} checked={form.theme_ids.includes(t.id)} onChange={() => set('theme_ids', form.theme_ids.includes(t.id) ? form.theme_ids.filter((x) => x !== t.id) : [...form.theme_ids, t.id])} label={t.status === 'published' ? t.name : `${t.name} (draft)`} />
                ))}
              </div>
            )}
            {errors.theme_ids && <p className="a-field__error">{errors.theme_ids}</p>}
          </section>

          {coupon && (
            <section className="a-section">
              <h3>
                Redemptions
                {coupon.used_count > 0 && (
                  <Link className="a-link a-section__link" to={`/admin/orders?coupon=${encodeURIComponent(coupon.code)}`}>
                    View orders
                  </Link>
                )}
              </h3>
              {coupon.redemptions.length ? (
                <ul className="a-mini-list">
                  {coupon.redemptions.map((r) => (
                    <li key={r.id}>
                      <span className="a-mini-list__main">
                        <strong>{r.customer ?? r.email ?? 'Customer'}</strong>
                        <small>
                          {r.order ? (
                            <Link className="a-link" to={`/admin/orders?order=${encodeURIComponent(r.order)}`}>
                              {r.order}
                            </Link>
                          ) : (
                            'Order removed'
                          )}{' '}
                          · {ago(r.at)}
                        </small>
                      </span>
                      <span className="a-num">−{money(r.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="a-muted">Nobody has used this code yet.</p>
              )}
            </section>
          )}
          <button type="submit" hidden />
        </form>
      )}
    </Drawer>
  )
}
