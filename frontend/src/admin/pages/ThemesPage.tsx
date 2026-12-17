import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Drawer, Modal } from '../ui/overlay'
import { confirm, toast } from '../ui/feedback'
import { Badge, EmptyState, ErrorState, Field, Input, InlineNotice, PageHeader, Segmented, Select, Skeleton, Switch, Tabs, Textarea } from '../ui/kit'
import { FilterBar, FilterSelect, SearchInput } from '../ui/filters'
import { apiError, getList, send, type ListMeta } from '../lib/http'
import { money, num } from '../lib/format'
import { useListState, useResource } from '../lib/hooks'
import { THEME_STATUS, statusOf } from '../lib/status'
import { usePermissions } from '../shell/nav'
import { MediaField } from '../media/MediaField'

interface ThemeTokens {
  color?: Record<string, string>
  [key: string]: unknown
}

export interface ThemeRow {
  id: number
  slug: string
  name: string
  tagline: string | null
  description: string | null
  category: string | null
  price: number | null
  compare_at_price: number | null
  is_purchasable: boolean
  featured: boolean
  art: { cover?: string; scene?: string; card?: string; audio?: string }
  preview_image: string | null
  demo_slug: string | null
  status: 'draft' | 'published'
  default_tokens: ThemeTokens | null
  is_system: boolean
  invitations_count: number
  paid_orders_count: number
  updated_at: string | null
}

type ThemeMeta = ListMeta & { categories?: string[]; counts?: Record<string, number> }

const FILTER_KEYS = ['q', 'category', 'featured']

const TOKEN_FIELDS: { key: string; label: string; fallback: string; hint: string }[] = [
  { key: 'brand', label: 'Brand', fallback: '#4A0E1F', hint: 'Headings and primary buttons' },
  { key: 'accent', label: 'Accent', fallback: '#D4AF7A', hint: 'Ornaments, dividers, highlights' },
  { key: 'surface', label: 'Surface', fallback: '#F0D2C4', hint: 'Page and card backgrounds' },
  { key: 'ink', label: 'Ink', fallback: '#5A3038', hint: 'Body text' },
  { key: 'blush', label: 'Blush', fallback: '#FFD6E0', hint: 'Soft fills and petals' },
]

export function ThemesPage() {
  const list = useListState({ sort: 'sort_order', dir: 'asc' }, ['theme'])
  const res = useResource((signal) => getList<ThemeRow, ThemeMeta>('/admin/themes', list.query, signal), [list.key])
  const rows = res.data?.data
  const meta = res.data?.meta
  const counts = meta?.counts ?? {}
  const total = Object.values(counts).reduce((s, n) => s + Number(n), 0)
  const openId = Number(list.get('theme')) || null
  const activeFilters = FILTER_KEYS.filter((k) => list.get(k)).length
  const status = list.get('status')
  const { can } = usePermissions()
  const canEdit = can('catalog')

  const patch = (row: ThemeRow) => res.setData((prev) => (prev ? { ...prev, data: prev.data.map((r) => (r.id === row.id ? { ...r, ...row } : r)) } : prev))

  return (
    <div className="a-page">
      <PageHeader
        title="Themes"
        description="The invitation designs customers choose from. Published themes appear in the store and the invitation editor; drafts stay private."
        actions={
          <Link to="/admin/designs" className="a-btn a-btn--secondary">
            <Icon name="price" />
            Prices & add-ons
          </Link>
        }
      />

      <Tabs
        label="Theme status"
        value={status || 'all'}
        onChange={(v) => list.set({ status: v === 'all' ? null : v })}
        items={[
          { value: 'all', label: 'All', count: total },
          { value: 'published', label: 'Published', count: Number(counts.published ?? 0) },
          { value: 'draft', label: 'Drafts', count: Number(counts.draft ?? 0) },
        ]}
      />

      <FilterBar
        active={activeFilters}
        onClear={() => list.clear(FILTER_KEYS)}
        trailing={
          <Segmented
            label="Sort"
            value={(list.get('sort') || 'sort_order') as 'sort_order' | 'popularity' | 'sales' | 'name'}
            onChange={(v) => list.set({ sort: v, dir: v === 'name' || v === 'sort_order' ? 'asc' : 'desc' })}
            items={[
              { value: 'sort_order', label: 'Store order' },
              { value: 'popularity', label: 'Most used' },
              { value: 'sales', label: 'Best selling' },
              { value: 'name', label: 'Name' },
            ]}
          />
        }
      >
        <SearchInput value={list.get('q')} onChange={(v) => list.set({ q: v })} placeholder="Search name, slug or tagline" />
        <FilterSelect label="Category" value={list.get('category')} onChange={(v) => list.set({ category: v })} options={(meta?.categories ?? []).map((c) => ({ value: c, label: c }))} />
        <FilterSelect
          label="Featured"
          value={list.get('featured')}
          onChange={(v) => list.set({ featured: v })}
          options={[
            { value: '1', label: 'Featured' },
            { value: '0', label: 'Not featured' },
          ]}
        />
      </FilterBar>

      {res.error && !rows ? (
        <ErrorState message={res.error} onRetry={res.reload} />
      ) : res.initial ? (
        <div className="a-tgrid">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="a-tcard">
              <Skeleton h="auto" r={0} className="a-tcard__skel" />
              <div className="a-tcard__body">
                <Skeleton w="55%" h={14} />
                <Skeleton w="80%" />
              </div>
            </div>
          ))}
        </div>
      ) : !rows?.length ? (
        <EmptyState
          icon="themes"
          title={activeFilters || status ? 'No themes match' : 'No themes yet'}
          action={
            (activeFilters > 0 || status) && (
              <button type="button" className="a-btn a-btn--secondary" onClick={() => list.clear([...FILTER_KEYS, 'status'])}>
                Clear filters
              </button>
            )
          }
        >
          {activeFilters || status ? 'Try the All tab or search part of the theme name.' : 'Themes are installed with the app. Clone an existing theme to start a new design.'}
        </EmptyState>
      ) : (
        <div className={`a-tgrid${res.loading ? ' is-refreshing' : ''}`}>
          {rows.map((t) => {
            const s = statusOf(THEME_STATUS, t.status)
            const image = t.preview_image || t.art?.card || t.art?.cover
            const colors = t.default_tokens?.color ?? {}
            return (
              <button key={t.id} type="button" className={`a-tcard${openId === t.id ? ' is-focus' : ''}`} onClick={() => list.set({ theme: t.id }, { keepPage: true })}>
                <span className="a-tcard__media">
                  {image ? <img src={image} alt="" loading="lazy" /> : <span className="a-tcard__blank" style={{ background: colors.surface, color: colors.brand }}>{t.name}</span>}
                  <span className="a-tcard__badges">
                    <Badge tone={s.tone}>{s.label}</Badge>
                    {t.featured && (
                      <Badge tone="gold" dot={false}>
                        Featured
                      </Badge>
                    )}
                  </span>
                </span>
                <span className="a-tcard__body">
                  <span className="a-row a-row--between">
                    <strong>{t.name}</strong>
                    {t.price != null && <span className="a-num">{money(t.price)}</span>}
                  </span>
                  <small>{t.tagline || t.category || t.slug}</small>
                  <span className="a-tcard__foot">
                    <span className="a-tcard__swatches" aria-hidden>
                      {TOKEN_FIELDS.map((f) => (
                        <i key={f.key} style={{ background: colors[f.key] || f.fallback }} />
                      ))}
                    </span>
                    <span className="a-faint">
                      {num(t.invitations_count)} in use · {num(t.paid_orders_count)} sold
                    </span>
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )}

      <ThemeDrawer
        theme={rows?.find((r) => r.id === openId) ?? null}
        open={openId !== null}
        loading={res.initial}
        canEdit={canEdit}
        onClose={() => list.set({ theme: null }, { keepPage: true })}
        onSaved={patch}
        onCloned={(row) => {
          res.reload()
          list.set({ theme: row.id, status: null }, { keepPage: true })
        }}
        onDeleted={() => {
          list.set({ theme: null }, { keepPage: true })
          res.reload()
        }}
      />
    </div>
  )
}

interface ThemeForm {
  name: string
  tagline: string
  description: string
  category: string
  status: 'draft' | 'published'
  featured: boolean
  preview_image: string
  cover: string
  scene: string
  card: string
  audio: string
  colors: Record<string, string>
}

function toForm(t: ThemeRow): ThemeForm {
  const colors = t.default_tokens?.color ?? {}
  return {
    name: t.name,
    tagline: t.tagline ?? '',
    description: t.description ?? '',
    category: t.category ?? '',
    status: t.status,
    featured: t.featured,
    preview_image: t.preview_image ?? '',
    cover: t.art?.cover ?? '',
    scene: t.art?.scene ?? '',
    card: t.art?.card ?? '',
    audio: t.art?.audio ?? '',
    colors: Object.fromEntries(TOKEN_FIELDS.map((f) => [f.key, normalizeHex(colors[f.key]) || f.fallback])),
  }
}

function normalizeHex(value: string | undefined) {
  if (!value) return ''
  const v = value.trim()
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toUpperCase()
  if (/^#[0-9a-f]{3}$/i.test(v)) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toUpperCase()
  return ''
}

function ThemeDrawer({
  theme,
  open,
  loading,
  canEdit,
  onClose,
  onSaved,
  onCloned,
  onDeleted,
}: {
  theme: ThemeRow | null
  open: boolean
  loading: boolean
  canEdit: boolean
  onClose: () => void
  onSaved: (t: ThemeRow) => void
  onCloned: (t: ThemeRow) => void
  onDeleted: () => void
}) {
  const [form, setForm] = useState<ThemeForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [cloneOpen, setCloneOpen] = useState(false)

  useEffect(() => {
    setForm(theme ? toForm(theme) : null)
    setErrors({})
  }, [theme])

  const original = useMemo(() => (theme ? JSON.stringify(toForm(theme)) : ''), [theme])
  const dirty = form !== null && JSON.stringify(form) !== original
  const set = <K extends keyof ThemeForm>(key: K, value: ThemeForm[K]) => setForm((f) => (f ? { ...f, [key]: value } : f))

  const save = async () => {
    if (!theme || !form) return
    if (!form.name.trim()) {
      setErrors({ name: 'A theme needs a name.' })
      return
    }
    if (form.status === 'published' && theme.status === 'draft') {
      const ok = await confirm({ title: `Publish ${form.name}?`, body: 'It becomes available in the store and the invitation editor straight away.', confirmLabel: 'Publish' })
      if (!ok) return
    }
    if (form.status === 'draft' && theme.status === 'published' && theme.invitations_count > 0) {
      const ok = await confirm({
        title: `Unpublish ${form.name}?`,
        body: `New customers won’t be able to pick it. The ${num(theme.invitations_count)} invitations already using it keep working.`,
        confirmLabel: 'Unpublish',
      })
      if (!ok) return
    }
    setSaving(true)
    setErrors({})
    try {
      const out = await send<ThemeRow>('put', `/admin/themes/${theme.id}`, {
        name: form.name.trim(),
        tagline: form.tagline || null,
        description: form.description || null,
        category: form.category || null,
        status: form.status,
        featured: form.featured,
        preview_image: form.preview_image || null,
        art: { cover: form.cover || null, scene: form.scene || null, card: form.card || null, audio: form.audio || null },
        default_tokens: { ...(theme.default_tokens ?? {}), color: { ...(theme.default_tokens?.color ?? {}), ...form.colors } },
      })
      onSaved(out.data)
      toast.success('Theme saved', out.data.name)
    } catch (e) {
      const errs = (e as { response?: { data?: { errors?: Record<string, string[]> } } }).response?.data?.errors
      if (errs) setErrors(Object.fromEntries(Object.entries(errs).map(([k, v]) => [k.replace(/^art\./, ''), v[0]])))
      toast.error('Not saved', apiError(e))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!theme) return
    const ok = await confirm({ title: `Delete ${theme.name}?`, body: 'The theme and its version history are removed. This cannot be undone.', confirmLabel: 'Delete theme', tone: 'danger', typeToConfirm: theme.slug })
    if (!ok) return
    try {
      await send('delete', `/admin/themes/${theme.id}`)
      toast.success('Theme deleted')
      onDeleted()
    } catch (e) {
      toast.error('Not deleted', apiError(e))
    }
  }

  const inUse = theme ? theme.invitations_count > 0 || theme.paid_orders_count > 0 : false
  const deleteBlocked = theme?.is_system ? 'Built-in themes can’t be deleted. Unpublish it instead.' : inUse ? 'In use by invitations or orders. Unpublish it instead.' : null

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="lg"
      title={theme?.name ?? 'Theme'}
      subtitle={
        theme && (
          <>
            <Badge tone={statusOf(THEME_STATUS, theme.status).tone}>{statusOf(THEME_STATUS, theme.status).label}</Badge>
            <span className="a-mono">{theme.slug}</span>
            {theme.is_system && (
              <Badge tone="muted" dot={false}>
                Built-in
              </Badge>
            )}
          </>
        )
      }
      footer={
        theme &&
        canEdit && (
          <>
            <button type="button" className="a-btn a-btn--danger-ghost" disabled={Boolean(deleteBlocked)} title={deleteBlocked ?? undefined} onClick={() => void remove()}>
              <Icon name="trash" />
              Delete
            </button>
            <button type="button" className="a-btn a-btn--secondary" onClick={() => setCloneOpen(true)}>
              <Icon name="copy" />
              Clone
            </button>
            <span style={{ flex: 1 }} />
            <button type="button" className="a-btn a-btn--secondary" disabled={!dirty || saving} onClick={() => theme && setForm(toForm(theme))}>
              Discard
            </button>
            <button type="button" className="a-btn a-btn--primary" disabled={!dirty || saving} onClick={() => void save()}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </>
        )
      }
    >
      {!theme || !form ? (
        loading ? (
          <div className="a-stack">
            <Skeleton h={200} r={12} />
            <Skeleton w="50%" />
          </div>
        ) : (
          <EmptyState icon="themes" title="Theme not found">
            It may have been deleted. Close this panel to go back to the list.
          </EmptyState>
        )
      ) : (
        <div className="a-stack a-stack--lg">
          <div className="a-row">
            <span className="a-stat-inline">
              <strong>{num(theme.invitations_count)}</strong> invitations
            </span>
            <span className="a-stat-inline">
              <strong>{num(theme.paid_orders_count)}</strong> paid orders
            </span>
            <span className="a-stat-inline">
              <strong>{theme.price != null ? money(theme.price) : '—'}</strong> {theme.is_purchasable ? 'price' : 'not for sale'}
            </span>
          </div>
          <div className="a-row">
            <a
              className="a-btn a-btn--ghost a-btn--sm"
              href={`/invite/${theme.demo_slug || 'demo'}?theme=${encodeURIComponent(theme.slug)}`}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="eye" />
              View demo
            </a>
            <Link className="a-btn a-btn--ghost a-btn--sm" to={`/admin/invitations?theme_id=${theme.id}`}>
              <Icon name="invite" />
              Invitations using it
            </Link>
            <Link className="a-btn a-btn--ghost a-btn--sm" to={`/admin/designs?design=${theme.id}`}>
              <Icon name="price" />
              Price & store listing
            </Link>
          </div>

          {!canEdit && <InlineNotice>You can view themes, but editing needs catalog access.</InlineNotice>}

          <fieldset className="a-fieldset" disabled={!canEdit}>
            <section className="a-section">
              <h3>Details</h3>
              <div className="a-form-grid">
                <Field label="Name" error={errors.name}>
                  <Input value={form.name} maxLength={120} onChange={(e) => set('name', e.target.value)} />
                </Field>
                <Field label="Category" optional error={errors.category}>
                  <Input value={form.category} maxLength={60} placeholder="e.g. Royal" onChange={(e) => set('category', e.target.value)} />
                </Field>
                <Field label="Tagline" optional error={errors.tagline} counter={{ value: form.tagline.length, max: 160 }} className="is-wide">
                  <Input value={form.tagline} maxLength={160} placeholder="One line customers see in the store" onChange={(e) => set('tagline', e.target.value)} />
                </Field>
                <Field label="Description" optional error={errors.description} className="is-wide">
                  <Textarea rows={3} value={form.description} maxLength={2000} onChange={(e) => set('description', e.target.value)} />
                </Field>
                <Field label="Status">
                  <Select
                    value={form.status}
                    onChange={(e) => set('status', e.target.value as ThemeForm['status'])}
                    options={[
                      { value: 'published', label: 'Published — available to customers' },
                      { value: 'draft', label: 'Draft — hidden' },
                    ]}
                  />
                </Field>
                <div className="a-field a-field--switch">
                  <Switch checked={form.featured} onChange={(v) => set('featured', v)} label="Featured" description="Highlighted at the top of the store." />
                </div>
              </div>
            </section>

            <section className="a-section">
              <h3>Artwork</h3>
              <div className="a-form-grid">
                <MediaField label="Store preview" hint="Shown on theme cards. 4:5 works best." value={form.preview_image} onChange={(url) => set('preview_image', url)} folder="themes" aspect="4 / 5" optional error={errors.preview_image} />
                <MediaField label="Card art" value={form.card} onChange={(url) => set('card', url)} folder="themes" aspect="4 / 5" optional error={errors.card} />
                <MediaField label="Cover art" value={form.cover} onChange={(url) => set('cover', url)} folder="themes" optional error={errors.cover} />
                <MediaField label="Scene art" value={form.scene} onChange={(url) => set('scene', url)} folder="themes" optional error={errors.scene} />
                <MediaField label="Soundtrack" hint="Plays after the guest answers. Leave empty to use the theme’s built-in piece." value={form.audio} onChange={(url) => set('audio', url)} folder="themes" kinds={['audio']} optional error={errors.audio} />
              </div>
            </section>

            <section className="a-section">
              <h3>Default colours</h3>
              <p className="a-muted">New invitations on this theme start with these. Couples can still adjust them in the editor.</p>
              <div className="a-token-grid">
                {TOKEN_FIELDS.map((f) => (
                  <label key={f.key} className="a-token">
                    <input type="color" value={form.colors[f.key]} onChange={(e) => set('colors', { ...form.colors, [f.key]: e.target.value.toUpperCase() })} />
                    <span>
                      <strong>{f.label}</strong>
                      <small>{f.hint}</small>
                    </span>
                    <Input
                      className="a-token__hex"
                      value={form.colors[f.key]}
                      aria-label={`${f.label} hex value`}
                      maxLength={7}
                      onChange={(e) => {
                        const v = e.target.value
                        set('colors', { ...form.colors, [f.key]: v })
                      }}
                      onBlur={(e) => set('colors', { ...form.colors, [f.key]: normalizeHex(e.target.value) || f.fallback })}
                    />
                  </label>
                ))}
              </div>
              <div className="a-token-preview" style={{ background: form.colors.surface, color: form.colors.ink, borderColor: form.colors.accent }}>
                <span style={{ color: form.colors.accent }}>Together with their families</span>
                <strong style={{ color: form.colors.brand }}>{form.name || 'Theme name'}</strong>
                <span>Saturday, the fourteenth of February</span>
                <i style={{ background: form.colors.brand, color: form.colors.surface }}>RSVP</i>
              </div>
            </section>
          </fieldset>
        </div>
      )}

      {theme && <CloneModal open={cloneOpen} onClose={() => setCloneOpen(false)} theme={theme} onCloned={onCloned} />}
    </Drawer>
  )
}

function CloneModal({ open, onClose, theme, onCloned }: { open: boolean; onClose: () => void; theme: ThemeRow; onCloned: (t: ThemeRow) => void }) {
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setName(`${theme.name} copy`)
      setError(null)
    }
  }, [open, theme.name])

  const submit = async () => {
    if (!name.trim()) return setError('Name the new theme.')
    setSaving(true)
    try {
      const out = await send<ThemeRow>('post', `/admin/themes/${theme.id}/clone`, { name: name.trim() })
      toast.success('Theme cloned as a draft', out.data.name)
      onClose()
      onCloned(out.data)
    } catch (e) {
      setError(apiError(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={`Clone ${theme.name}`}
      description="Copies sections, colours, artwork and price into a new draft that isn’t for sale until you publish it."
      footer={
        <>
          <button type="button" className="a-btn a-btn--secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="a-btn a-btn--primary" disabled={saving} onClick={() => void submit()}>
            {saving ? 'Cloning…' : 'Clone theme'}
          </button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <Field label="New theme name" error={error ?? undefined}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus />
        </Field>
      </form>
    </Modal>
  )
}
