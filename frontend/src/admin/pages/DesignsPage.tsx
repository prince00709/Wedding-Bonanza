import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Drawer, Menu, Modal } from '../ui/overlay'
import { confirm, toast } from '../ui/feedback'
import { Badge, EmptyState, ErrorState, Field, InlineNotice, Input, PageHeader, Skeleton, Stat, Switch, Tabs, Textarea } from '../ui/kit'
import { BulkBar, ExportMenu, FilterBar, FilterSelect, SearchInput } from '../ui/filters'
import { DataTable, type Column } from '../ui/DataTable'
import { apiError, getData, getList, send, type ListMeta } from '../lib/http'
import { ago, date, money, num } from '../lib/format'
import { useListState, useResource, useSelection } from '../lib/hooks'
import { THEME_STATUS, statusOf } from '../lib/status'
import { useBreadcrumb } from '../shell/nav'

interface DesignRow {
  id: number
  slug: string
  name: string
  tagline: string | null
  description: string | null
  category: string | null
  price: number
  compare_at_price: number | null
  currency: string
  is_purchasable: boolean
  featured: boolean
  includes: string[]
  art: { cover?: string; card?: string; scene?: string }
  preview_image: string | null
  demo_slug: string | null
  status: 'draft' | 'published'
  sort_order: number
  paid_orders: number
  revenue: number
  invitations_count: number
  last_price_change: { old_price: number; at: string } | null
}

type DesignMeta = ListMeta & { categories?: string[]; summary?: { total: number; on_sale: number; featured: number; avg_price: number } }

interface Addon {
  id: number
  key: string
  name: string
  description: string | null
  price: number
  is_active: boolean
  sort_order: number
  sold: number
  revenue: number
}

const FILTER_KEYS = ['q', 'status', 'category', 'is_purchasable', 'featured']

const toTaka = (minor: number | null | undefined) => (minor == null ? '' : String(minor / 100))
const toMinor = (taka: string) => (taka.trim() === '' ? null : Math.round(Number(taka) * 100))

export function DesignsPage() {
  const list = useListState({ sort: 'sort_order', dir: 'asc' }, ['design', 'tab'])
  const tab = (list.get('tab') || 'designs') as 'designs' | 'addons'

  return (
    <div className="a-page">
      <PageHeader
        title="Designs & pricing"
        description="What the store sells: each design’s price, availability and placement, plus the add-on packages offered at checkout. Existing orders keep the price they were bought at."
        actions={
          <Link to="/admin/themes" className="a-btn a-btn--secondary">
            <Icon name="themes" />
            Edit artwork & colours
          </Link>
        }
      />
      <Tabs
        label="Catalogue"
        value={tab}
        onChange={(v) => list.set({ tab: v === 'designs' ? null : v, design: null }, { keepPage: true })}
        items={[
          { value: 'designs', label: 'Designs' },
          { value: 'addons', label: 'Add-on packages' },
        ]}
      />
      {tab === 'designs' ? <DesignsTab list={list} /> : <AddonsTab />}
    </div>
  )
}

function DesignsTab({ list }: { list: ReturnType<typeof useListState> }) {
  const res = useResource((signal) => getList<DesignRow, DesignMeta>('/admin/designs', list.query, signal), [list.key])
  const rows = res.data?.data
  const meta = res.data?.meta
  const summary = meta?.summary
  const sel = useSelection((rows ?? []).map((r) => r.id))
  const openId = Number(list.get('design')) || null
  const activeFilters = FILTER_KEYS.filter((k) => list.get(k)).length

  const bulk = async (action: string, label: string) => {
    try {
      const out = await send('post', '/admin/designs/bulk', { ids: sel.ids, action })
      toast.success(out.message ?? label)
      sel.clear()
      res.reload()
    } catch (e) {
      toast.error('Bulk update failed', apiError(e))
    }
  }

  const columns: Column<DesignRow>[] = [
    {
      key: 'name',
      header: 'Design',
      sortKey: 'name',
      primary: true,
      render: (d) => (
        <span className="a-cell">
          {d.art?.card || d.preview_image ? <img className="a-thumb" src={d.art?.card || d.preview_image || ''} alt="" loading="lazy" /> : <span className="a-thumb a-thumb--blank"><Icon name="themes" size={16} /></span>}
          <span className="a-cell__text">
            <strong>{d.name}</strong>
            <small>{d.category || d.slug}</small>
          </span>
        </span>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      sortKey: 'price',
      align: 'end',
      render: (d) => (
        <span className="a-cell__text a-cell__text--end">
          <strong className="a-num">{money(d.price)}</strong>
          {d.compare_at_price ? <small className="a-strike">{money(d.compare_at_price)}</small> : d.last_price_change ? <small title={date(d.last_price_change.at)}>was {money(d.last_price_change.old_price)}</small> : null}
        </span>
      ),
    },
    {
      key: 'sale',
      header: 'In store',
      render: (d) => (
        <span className="a-row a-row--tight">
          {d.status === 'published' && d.is_purchasable ? <Badge tone="ok">On sale</Badge> : d.status !== 'published' ? <Badge tone="muted">Draft</Badge> : <Badge tone="wait">Not for sale</Badge>}
          {d.featured && (
            <Badge tone="gold" dot={false}>
              Featured
            </Badge>
          )}
        </span>
      ),
    },
    { key: 'sales', header: 'Sold', sortKey: 'sales', align: 'end', render: (d) => <span className="a-num">{num(d.paid_orders)}</span> },
    { key: 'revenue', header: 'Revenue', sortKey: 'revenue', align: 'end', hideOnMobile: true, render: (d) => <span className="a-num">{money(d.revenue)}</span> },
    { key: 'order', header: 'Position', sortKey: 'sort_order', align: 'end', hideOnMobile: true, render: (d) => <span className="a-num a-faint">{d.sort_order}</span> },
  ]

  return (
    <>
      <div className="a-stats a-stats--compact">
        <Stat label="Designs" value={num(summary?.total)} loading={res.initial} />
        <Stat label="On sale" value={num(summary?.on_sale)} loading={res.initial} />
        <Stat label="Featured" value={num(summary?.featured)} loading={res.initial} />
        <Stat label="Average price" value={money(summary?.avg_price)} sub="Designs on sale" loading={res.initial} />
      </div>

      <FilterBar active={activeFilters} onClear={() => list.clear(FILTER_KEYS)} trailing={<ExportMenu url="/admin/designs/export" params={list.query} selectedIds={sel.ids} />}>
        <SearchInput value={list.get('q')} onChange={(v) => list.set({ q: v })} placeholder="Search designs" />
        <FilterSelect label="Category" value={list.get('category')} onChange={(v) => list.set({ category: v })} options={(meta?.categories ?? []).map((c) => ({ value: c, label: c }))} />
        <FilterSelect
          label="Status"
          value={list.get('status')}
          onChange={(v) => list.set({ status: v })}
          options={[
            { value: 'published', label: 'Published' },
            { value: 'draft', label: 'Draft' },
          ]}
        />
        <FilterSelect
          label="Sale"
          value={list.get('is_purchasable')}
          onChange={(v) => list.set({ is_purchasable: v })}
          options={[
            { value: '1', label: 'On sale' },
            { value: '0', label: 'Not for sale' },
          ]}
        />
      </FilterBar>

      <BulkBar count={sel.count} onClear={sel.clear}>
        <button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={() => void bulk('on_sale', 'Put on sale')}>
          Put on sale
        </button>
        <button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={() => void bulk('off_sale', 'Taken off sale')}>
          Take off sale
        </button>
        <Menu
          label="More bulk actions"
          triggerClassName="a-btn a-btn--secondary a-btn--sm"
          trigger={
            <>
              More
              <Icon name="chevronDown" />
            </>
          }
          items={[
            { label: 'Feature', icon: 'star', onSelect: () => void bulk('feature', 'Featured') },
            { label: 'Remove feature', onSelect: () => void bulk('unfeature', 'Unfeatured') },
            { label: 'Publish', icon: 'check', onSelect: () => void bulk('publish', 'Published'), separatorBefore: true },
            { label: 'Unpublish', icon: 'eye', onSelect: () => void bulk('unpublish', 'Unpublished') },
          ]}
        />
      </BulkBar>

      <DataTable
        caption="Designs"
        columns={columns}
        rows={rows}
        rowKey={(d) => d.id}
        loading={res.loading}
        initial={res.initial}
        error={res.error}
        onRetry={res.reload}
        sort={list.get('sort')}
        dir={list.get('dir')}
        onSort={list.toggleSort}
        selection={sel}
        onRowClick={(d) => list.set({ design: d.id }, { keepPage: true })}
        activeKey={openId}
        empty={
          <EmptyState icon="price" title={activeFilters ? 'No designs match' : 'No designs yet'} action={activeFilters > 0 && <button type="button" className="a-btn a-btn--secondary" onClick={() => list.clear(FILTER_KEYS)}>Clear filters</button>}>
            {activeFilters ? 'Try clearing the status or sale filter.' : 'Designs come from Themes. Publish a theme to sell it here.'}
          </EmptyState>
        }
      />

      <PricingDrawer design={rows?.find((r) => r.id === openId) ?? null} open={openId !== null} loading={res.initial} onClose={() => list.set({ design: null }, { keepPage: true })} onSaved={res.reload} />
    </>
  )
}

interface PricingForm {
  price: string
  compare: string
  category: string
  tagline: string
  sort_order: string
  includes: string[]
  is_purchasable: boolean
  featured: boolean
}

function toForm(d: DesignRow): PricingForm {
  return {
    price: toTaka(d.price),
    compare: toTaka(d.compare_at_price),
    category: d.category ?? '',
    tagline: d.tagline ?? '',
    sort_order: String(d.sort_order ?? 0),
    includes: d.includes?.length ? [...d.includes] : [],
    is_purchasable: d.is_purchasable,
    featured: d.featured,
  }
}

function PricingDrawer({ design, open, loading, onClose, onSaved }: { design: DesignRow | null; open: boolean; loading: boolean; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<PricingForm | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const history = useResource(
    (signal) => (design ? getData<{ id: number; old_price: number; new_price: number; changed_by: string | null; created_at: string }[]>(`/admin/designs/${design.id}/price-history`, {}, signal) : Promise.resolve([])),
    [design?.id],
  )
  useBreadcrumb(open ? design?.name : null)

  useEffect(() => {
    setForm(design ? toForm(design) : null)
    setErrors({})
  }, [design])

  const original = useMemo(() => (design ? JSON.stringify(toForm(design)) : ''), [design])
  const dirty = form !== null && JSON.stringify(form) !== original
  const set = <K extends keyof PricingForm>(k: K, v: PricingForm[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  const save = async () => {
    if (!design || !form) return
    const price = toMinor(form.price)
    const compare = toMinor(form.compare)
    const errs: Record<string, string> = {}
    if (price === null || Number.isNaN(price) || price < 0) errs.price = 'Enter a price in taka, 0 or more.'
    if (compare !== null && price !== null && compare <= price) errs.compare_at_price = 'The original price must be higher than the selling price, or leave it empty.'
    if (Object.keys(errs).length) return setErrors(errs)

    if (price !== design.price) {
      const ok = await confirm({
        title: `Change price to ${money(price)}?`,
        body: `${design.name} is currently ${money(design.price)}. New checkouts use the new price straight away; paid orders keep theirs.`,
        confirmLabel: 'Change price',
      })
      if (!ok) return
    }
    setSaving(true)
    setErrors({})
    try {
      await send('put', `/admin/designs/${design.id}/commerce`, {
        price,
        compare_at_price: compare,
        category: form.category || null,
        tagline: form.tagline || null,
        sort_order: Number(form.sort_order) || 0,
        includes: form.includes.map((s) => s.trim()).filter(Boolean),
        is_purchasable: form.is_purchasable,
        featured: form.featured,
      })
      toast.success('Pricing saved', design.name)
      onSaved()
      history.reload()
    } catch (e) {
      const ve = (e as { response?: { data?: { errors?: Record<string, string[]> } } }).response?.data?.errors
      if (ve) setErrors(Object.fromEntries(Object.entries(ve).map(([k, v]) => [k.split('.')[0], v[0]])))
      toast.error('Not saved', apiError(e))
    } finally {
      setSaving(false)
    }
  }

  const s = design ? statusOf(THEME_STATUS, design.status) : null

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="md"
      title={design?.name ?? 'Design'}
      subtitle={
        design &&
        s && (
          <>
            <Badge tone={s.tone}>{s.label}</Badge>
            <span>
              {num(design.paid_orders)} sold · {money(design.revenue)}
            </span>
          </>
        )
      }
      footer={
        design && (
          <>
            {design.demo_slug && (
              <a className="a-btn a-btn--ghost" href={`/themes/${design.slug}`} target="_blank" rel="noreferrer">
                <Icon name="external" />
                Store page
              </a>
            )}
            <span style={{ flex: 1 }} />
            <button type="button" className="a-btn a-btn--secondary" disabled={!dirty || saving} onClick={() => setForm(toForm(design))}>
              Discard
            </button>
            <button type="button" className="a-btn a-btn--primary" disabled={!dirty || saving} onClick={() => void save()}>
              {saving ? 'Saving…' : 'Save pricing'}
            </button>
          </>
        )
      }
    >
      {!design || !form ? (
        loading ? (
          <Skeleton h={320} r={12} />
        ) : (
          <EmptyState icon="price" title="Design not found">
            Close this panel to return to the list.
          </EmptyState>
        )
      ) : (
        <div className="a-stack a-stack--lg">
          {design.status !== 'published' && (
            <InlineNotice tone="wait">
              This design is a draft, so it isn’t visible in the store even when “On sale” is on. <Link className="a-link" to={`/admin/themes?theme=${design.id}`}>Publish it in Themes</Link>.
            </InlineNotice>
          )}
          <section className="a-section">
            <h3>Price</h3>
            <div className="a-form-grid">
              <Field label="Selling price" error={errors.price} hint="In taka (৳). Rounded to the nearest poisha.">
                <div className="a-affix">
                  <span>৳</span>
                  <Input type="number" min={0} step="1" inputMode="decimal" value={form.price} onChange={(e) => set('price', e.target.value)} />
                </div>
              </Field>
              <Field label="Original price" optional error={errors.compare_at_price} hint="Shown struck through to signal a discount.">
                <div className="a-affix">
                  <span>৳</span>
                  <Input type="number" min={0} step="1" inputMode="decimal" value={form.compare} onChange={(e) => set('compare', e.target.value)} />
                </div>
              </Field>
            </div>
            <div className="a-stack">
              <Switch checked={form.is_purchasable} onChange={(v) => set('is_purchasable', v)} label="On sale" description="Customers can buy it from the store." />
              <Switch checked={form.featured} onChange={(v) => set('featured', v)} label="Featured" description="Pinned to the top of the store and home page." />
            </div>
          </section>

          <section className="a-section">
            <h3>Store listing</h3>
            <div className="a-form-grid">
              <Field label="Category" optional error={errors.category}>
                <Input value={form.category} maxLength={60} onChange={(e) => set('category', e.target.value)} />
              </Field>
              <Field label="Position" hint="Lower numbers show first." error={errors.sort_order}>
                <Input type="number" min={0} value={form.sort_order} onChange={(e) => set('sort_order', e.target.value)} />
              </Field>
              <Field label="Tagline" optional className="is-wide" error={errors.tagline} counter={{ value: form.tagline.length, max: 160 }}>
                <Input value={form.tagline} maxLength={160} onChange={(e) => set('tagline', e.target.value)} />
              </Field>
            </div>
            <IncludesEditor value={form.includes} onChange={(v) => set('includes', v)} error={errors.includes} />
          </section>

          <section className="a-section">
            <h3>Price history</h3>
            {history.initial ? (
              <Skeleton h={60} r={10} />
            ) : history.data?.length ? (
              <ul className="a-mini-list">
                {history.data.map((h) => (
                  <li key={h.id}>
                    <span className="a-mini-list__main">
                      <strong className="a-num">
                        {money(h.old_price)} → {money(h.new_price)}
                      </strong>
                      <small>
                        {h.changed_by ?? 'System'} · {ago(h.created_at)}
                      </small>
                    </span>
                    <Badge tone={h.new_price > h.old_price ? 'wait' : 'ok'} dot={false}>
                      {h.new_price > h.old_price ? 'Increase' : 'Decrease'}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="a-muted">The price hasn’t changed since launch.</p>
            )}
          </section>
        </div>
      )}
    </Drawer>
  )
}

function IncludesEditor({ value, onChange, error }: { value: string[]; onChange: (v: string[]) => void; error?: string }) {
  const [draft, setDraft] = useState('')
  const add = () => {
    const v = draft.trim()
    if (!v || value.length >= 12) return
    onChange([...value, v])
    setDraft('')
  }
  const move = (i: number, by: number) => {
    const next = [...value]
    const [item] = next.splice(i, 1)
    next.splice(i + by, 0, item)
    onChange(next)
  }
  return (
    <Field label="What’s included" hint={`Bullet points on the store page. ${value.length}/12`} error={error}>
      <div className="a-stack">
        {value.length > 0 && (
          <ul className="a-includes">
            {value.map((item, i) => (
              <li key={`${i}-${item}`}>
                <Icon name="check" size={14} />
                <Input value={item} maxLength={160} aria-label={`Included item ${i + 1}`} onChange={(e) => onChange(value.map((v, k) => (k === i ? e.target.value : v)))} />
                <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                  <Icon name="arrowUp" />
                </button>
                <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label="Move down" disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                  <Icon name="arrowDown" />
                </button>
                <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label={`Remove ${item}`} onClick={() => onChange(value.filter((_, k) => k !== i))}>
                  <Icon name="x" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {value.length < 12 && (
          <div className="a-row">
            <Input
              value={draft}
              maxLength={160}
              placeholder="e.g. Unlimited guest RSVPs"
              aria-label="New included item"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  add()
                }
              }}
            />
            <button type="button" className="a-btn a-btn--secondary a-btn--sm" disabled={!draft.trim()} onClick={add}>
              <Icon name="plus" />
              Add
            </button>
          </div>
        )}
      </div>
    </Field>
  )
}

function AddonsTab() {
  const res = useResource((signal) => getData<Addon[]>('/admin/addons', {}, signal), [])
  const [editing, setEditing] = useState<Addon | 'new' | null>(null)
  const rows = res.data

  const remove = async (a: Addon) => {
    const ok = await confirm({
      title: `Delete ${a.name}?`,
      body: a.sold ? 'It has been bought before, so it will be switched off instead to keep order history intact.' : 'It disappears from checkout immediately.',
      confirmLabel: a.sold ? 'Switch off' : 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    try {
      const out = await send('delete', `/admin/addons/${a.id}`)
      toast.success(out.message ?? 'Done')
      res.reload()
    } catch (e) {
      toast.error('Not deleted', apiError(e))
    }
  }

  const toggle = async (a: Addon) => {
    try {
      await send('put', `/admin/addons/${a.id}`, { name: a.name, description: a.description, price: a.price, sort_order: a.sort_order, is_active: !a.is_active })
      toast.success(a.is_active ? 'Hidden from checkout' : 'Offered at checkout', a.name)
      res.reload()
    } catch (e) {
      toast.error('Not updated', apiError(e))
    }
  }

  const columns: Column<Addon>[] = [
    {
      key: 'name',
      header: 'Package',
      primary: true,
      render: (a) => (
        <span className="a-cell__text">
          <strong>{a.name}</strong>
          <small>{a.description || a.key}</small>
        </span>
      ),
    },
    { key: 'price', header: 'Price', align: 'end', render: (a) => <span className="a-num">{money(a.price)}</span> },
    { key: 'sold', header: 'Sold', align: 'end', render: (a) => <span className="a-num">{num(a.sold)}</span> },
    { key: 'revenue', header: 'Revenue', align: 'end', hideOnMobile: true, render: (a) => <span className="a-num">{money(a.revenue)}</span> },
    { key: 'state', header: 'Checkout', render: (a) => (a.is_active ? <Badge tone="ok">Offered</Badge> : <Badge tone="muted">Hidden</Badge>) },
  ]

  return (
    <>
      <div className="a-row a-row--between">
        <p className="a-muted">Optional extras customers can add at checkout, like background music or a custom link.</p>
        <button type="button" className="a-btn a-btn--primary" onClick={() => setEditing('new')}>
          <Icon name="plus" />
          New package
        </button>
      </div>
      {res.error && !rows ? (
        <ErrorState message={res.error} onRetry={res.reload} />
      ) : (
        <DataTable
          caption="Add-on packages"
          columns={columns}
          rows={rows}
          rowKey={(a) => a.id}
          loading={res.loading}
          initial={res.initial}
          onRowClick={(a) => setEditing(a)}
          rowActions={(a) => (
            <Menu
              label={`Actions for ${a.name}`}
              items={[
                { label: 'Edit', icon: 'edit', onSelect: () => setEditing(a) },
                { label: a.is_active ? 'Hide from checkout' : 'Offer at checkout', icon: a.is_active ? 'eye' : 'check', onSelect: () => void toggle(a) },
                { label: 'Delete', icon: 'trash', tone: 'danger', onSelect: () => void remove(a), separatorBefore: true },
              ]}
            />
          )}
          empty={
            <EmptyState icon="sparkle" title="No add-on packages" action={<button type="button" className="a-btn a-btn--primary" onClick={() => setEditing('new')}>New package</button>}>
              Packages raise the average order. Try music, a custom link or extra RSVP exports.
            </EmptyState>
          }
        />
      )}
      <AddonModal addon={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); res.reload() }} />
    </>
  )
}

function AddonModal({ addon, onClose, onSaved }: { addon: Addon | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const existing = addon && addon !== 'new' ? addon : null
  const [form, setForm] = useState({ key: '', name: '', description: '', price: '', sort_order: '0', is_active: true })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!addon) return
    setErrors({})
    setForm(existing ? { key: existing.key, name: existing.name, description: existing.description ?? '', price: toTaka(existing.price), sort_order: String(existing.sort_order), is_active: existing.is_active } : { key: '', name: '', description: '', price: '', sort_order: '0', is_active: true })
  }, [addon]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    const price = toMinor(form.price)
    if (!form.name.trim()) return setErrors({ name: 'Name the package.' })
    if (price === null || price < 0) return setErrors({ price: 'Enter a price in taka.' })
    if (!existing && !/^[a-z0-9_-]+$/i.test(form.key)) return setErrors({ key: 'Use letters, numbers, dashes or underscores.' })
    setSaving(true)
    try {
      await send(existing ? 'put' : 'post', existing ? `/admin/addons/${existing.id}` : '/admin/addons', {
        ...(existing ? {} : { key: form.key.toLowerCase() }),
        name: form.name.trim(),
        description: form.description || null,
        price,
        sort_order: Number(form.sort_order) || 0,
        is_active: form.is_active,
      })
      toast.success('Package saved', form.name)
      onSaved()
    } catch (e) {
      const ve = (e as { response?: { data?: { errors?: Record<string, string[]> } } }).response?.data?.errors
      if (ve) setErrors(Object.fromEntries(Object.entries(ve).map(([k, v]) => [k, v[0]])))
      else toast.error('Not saved', apiError(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={addon !== null}
      onClose={onClose}
      title={existing ? `Edit ${existing.name}` : 'New add-on package'}
      size="sm"
      footer={
        <>
          <button type="button" className="a-btn a-btn--secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="a-btn a-btn--primary" disabled={saving} onClick={() => void submit()}>
            {saving ? 'Saving…' : 'Save package'}
          </button>
        </>
      }
    >
      <form
        className="a-stack"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <Field label="Name" error={errors.name}>
          <Input value={form.name} maxLength={120} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value, key: existing ? f.key : f.key || '' }))} autoFocus />
        </Field>
        {!existing && (
          <Field label="Key" hint="Used by checkout and reports. Can’t be changed later." error={errors.key}>
            <Input value={form.key} maxLength={40} placeholder="e.g. music" onChange={(e) => setForm((f) => ({ ...f, key: e.target.value.replace(/\s+/g, '-') }))} />
          </Field>
        )}
        <Field label="Description" optional error={errors.description} counter={{ value: form.description.length, max: 255 }}>
          <Textarea rows={2} maxLength={255} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
        </Field>
        <div className="a-form-grid">
          <Field label="Price" error={errors.price}>
            <div className="a-affix">
              <span>৳</span>
              <Input type="number" min={0} value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} />
            </div>
          </Field>
          <Field label="Position" error={errors.sort_order}>
            <Input type="number" min={0} value={form.sort_order} onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))} />
          </Field>
        </div>
        <Switch checked={form.is_active} onChange={(v) => setForm((f) => ({ ...f, is_active: v }))} label="Offer at checkout" />
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
