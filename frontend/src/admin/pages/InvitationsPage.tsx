import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Menu, Modal } from '../ui/overlay'
import { confirm, toast } from '../ui/feedback'
import { Badge, EmptyState, Field, Input, PageHeader, Pagination, Select, Tabs } from '../ui/kit'
import { BulkBar, DateFilter, ExportMenu, FilterBar, FilterSelect, SearchInput } from '../ui/filters'
import { DataTable, type Column } from '../ui/DataTable'
import { apiError, getList, send, type ListMeta } from '../lib/http'
import { ago, date, num } from '../lib/format'
import { useListState, useResource, useSelection } from '../lib/hooks'
import { INVITATION_STATUS, LIFECYCLE, statusOf } from '../lib/status'
import { absoluteUrl } from '../media/media'

export interface InvitationRow {
  id: number
  title: string
  slug: string
  status: 'draft' | 'published' | 'archived'
  lifecycle: string | null
  is_active: boolean
  wedding_date: string | null
  cover_image: string | null
  theme: { id: number; name: string; slug: string } | null
  customer: { id: number; name: string; email: string } | null
  order: { id: number; number: string; status: string } | null
  rsvps_count: number
  created_at: string
  updated_at: string
  published_at: string | null
}

interface ThemeOption {
  id: number
  name: string
}

const FILTER_KEYS = ['q', 'lifecycle', 'theme_id', 'owner', 'customer_id', 'from', 'to']

export function InvitationsPage() {
  const navigate = useNavigate()
  const list = useListState({ sort: 'created_at', dir: 'desc' })
  const [creating, setCreating] = useState(false)

  const res = useResource((signal) => getList<InvitationRow, ListMeta & { counts?: Record<string, number> }>('/admin/invitations', list.query, signal), [list.key])
  const themes = useResource((signal) => getList<ThemeOption>('/admin/themes', { sort: 'name', dir: 'asc' }, signal), [])
  const rows = res.data?.data
  const meta = res.data?.meta
  const counts = meta?.counts ?? {}
  const sel = useSelection((rows ?? []).map((r) => r.id))
  const activeFilters = FILTER_KEYS.filter((k) => list.get(k)).length
  const status = list.get('status')

  const patchRow = (row: InvitationRow) => res.setData((prev) => (prev ? { ...prev, data: prev.data.map((r) => (r.id === row.id ? row : r)) } : prev))

  const setStatus = async (row: InvitationRow, next: InvitationRow['status']) => {
    try {
      const out = await send<InvitationRow>('put', `/admin/invitations/${row.id}/status`, { status: next })
      patchRow(out.data)
      toast.success(next === 'published' ? 'Published' : next === 'archived' ? 'Archived' : 'Moved to drafts', row.title)
      res.reload()
    } catch (e) {
      toast.error('Status not changed', apiError(e))
    }
  }

  const duplicate = async (row: InvitationRow) => {
    try {
      const out = await send<InvitationRow>('post', `/admin/invitations/${row.id}/duplicate`)
      toast.success('Duplicated as a draft', out.data.title)
      res.reload()
    } catch (e) {
      toast.error('Could not duplicate', apiError(e))
    }
  }

  const remove = async (row: InvitationRow) => {
    const ok = await confirm({
      title: `Delete “${row.title}”?`,
      body: 'The invitation, its sections and RSVPs are removed and its link stops working. Invitations on paid orders can only be archived.',
      confirmLabel: 'Delete invitation',
      tone: 'danger',
      typeToConfirm: row.order ? row.slug : undefined,
    })
    if (!ok) return
    try {
      await send('delete', `/admin/invitations/${row.id}`)
      toast.success('Invitation deleted')
      res.reload()
    } catch (e) {
      toast.error('Not deleted', apiError(e))
    }
  }

  const runBulk = async (action: 'publish' | 'draft' | 'archive' | 'delete') => {
    if (action === 'delete' || action === 'publish') {
      const ok = await confirm({
        title: action === 'delete' ? `Delete ${sel.count} ${sel.count === 1 ? 'invitation' : 'invitations'}?` : `Publish ${sel.count} ${sel.count === 1 ? 'invitation' : 'invitations'}?`,
        body:
          action === 'delete'
            ? 'Invitations on paid orders and design demos are skipped. Deleted invitations cannot be restored.'
            : 'Each invitation’s current draft becomes its live version, and guests will see it right away.',
        confirmLabel: action === 'delete' ? 'Delete' : 'Publish',
        tone: action === 'delete' ? 'danger' : 'default',
      })
      if (!ok) return
    }
    try {
      const out = await send<{ done: number; skipped: { title: string; reason: string }[] }>('post', '/admin/invitations/bulk', { ids: sel.ids, action })
      const skipped = out.data.skipped
      if (skipped.length) toast.info(out.message ?? 'Done', skipped.slice(0, 3).map((s) => `${s.title}: ${s.reason}`).join(' · '))
      else toast.success(out.message ?? 'Done')
      sel.clear()
      res.reload()
    } catch (e) {
      toast.error('Bulk action failed', apiError(e))
    }
  }

  const columns: Column<InvitationRow>[] = [
    {
      key: 'title',
      header: 'Invitation',
      sortKey: 'title',
      primary: true,
      render: (r) => (
        <span className="a-cell">
          {r.cover_image ? <img className="a-thumb" src={r.cover_image} alt="" loading="lazy" /> : <span className="a-thumb a-thumb--blank"><Icon name="invite" size={16} /></span>}
          <span className="a-cell__text">
            <strong>{r.title}</strong>
            <small>/invite/{r.slug}</small>
          </span>
        </span>
      ),
    },
    {
      key: 'customer',
      header: 'Owner',
      hideOnMobile: true,
      render: (r) =>
        r.customer ? (
          <span className="a-cell__text">
            <Link className="a-link" to={`/admin/customers?customer=${r.customer.id}`} onClick={(e) => e.stopPropagation()}>
              {r.customer.name}
            </Link>
            <small>{r.order ? r.order.number : r.customer.email}</small>
          </span>
        ) : (
          <span className="a-faint">Studio</span>
        ),
    },
    { key: 'theme', header: 'Design', hideOnMobile: true, render: (r) => r.theme?.name ?? <span className="a-faint">—</span> },
    { key: 'wedding', header: 'Wedding', sortKey: 'wedding_date', render: (r) => <span className="a-nowrap">{date(r.wedding_date)}</span> },
    { key: 'rsvps', header: 'RSVPs', align: 'end', render: (r) => <span className="a-num">{num(r.rsvps_count)}</span> },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (r) => {
        const s = statusOf(INVITATION_STATUS, r.status)
        const l = r.lifecycle && r.lifecycle !== 'live' ? statusOf(LIFECYCLE, r.lifecycle) : null
        return (
          <span className="a-row a-row--tight">
            <Badge tone={s.tone}>{s.label}</Badge>
            {l && (
              <Badge tone={l.tone} dot={false}>
                {l.label}
              </Badge>
            )}
          </span>
        )
      },
    },
    { key: 'created', header: 'Created', sortKey: 'created_at', hideOnMobile: true, render: (r) => <span className="a-faint a-nowrap" title={r.created_at}>{ago(r.created_at)}</span> },
  ]

  return (
    <div className="a-page">
      <PageHeader
        title="Invitations"
        description="Every invitation in the studio — customer orders and studio-made designs. Open one to edit its content, sections and look."
        actions={
          <>
            <ExportMenu url="/admin/invitations/export" params={list.query} selectedIds={sel.ids} />
            <button type="button" className="a-btn a-btn--primary" onClick={() => setCreating(true)}>
              <Icon name="plus" />
              New invitation
            </button>
          </>
        }
      />

      <Tabs
        label="Invitation status"
        value={status || 'all'}
        onChange={(v) => list.set({ status: v === 'all' ? null : v })}
        items={[
          { value: 'all', label: 'All', count: counts.all },
          { value: 'published', label: 'Published', count: counts.published ?? 0 },
          { value: 'draft', label: 'Drafts', count: counts.draft ?? 0 },
          { value: 'archived', label: 'Archived', count: counts.archived ?? 0 },
        ]}
      />

      <FilterBar active={activeFilters} onClear={() => list.clear(FILTER_KEYS)}>
        <SearchInput value={list.get('q')} onChange={(v) => list.set({ q: v })} placeholder="Search title, link, customer or ID" />
        <FilterSelect label="Design" value={list.get('theme_id')} onChange={(v) => list.set({ theme_id: v })} options={(themes.data?.data ?? []).map((t) => ({ value: String(t.id), label: t.name }))} />
        <FilterSelect
          label="Owner"
          value={list.get('owner')}
          onChange={(v) => list.set({ owner: v })}
          options={[
            { value: 'customer', label: 'Customers' },
            { value: 'studio', label: 'Studio' },
          ]}
        />
        <FilterSelect label="Lifecycle" value={list.get('lifecycle')} onChange={(v) => list.set({ lifecycle: v })} options={Object.entries(LIFECYCLE).map(([value, s]) => ({ value, label: s.label }))} />
        <DateFilter label="Created" from={list.get('from')} to={list.get('to')} onChange={(from, to) => list.set({ from, to })} />
        {list.get('customer_id') && (
          <button type="button" className="a-chip" onClick={() => list.set({ customer_id: null })}>
            Customer #{list.get('customer_id')}
            <Icon name="x" size={12} />
          </button>
        )}
      </FilterBar>

      <BulkBar count={sel.count} onClear={sel.clear}>
        <button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={() => void runBulk('publish')}>
          Publish
        </button>
        <button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={() => void runBulk('draft')}>
          Move to drafts
        </button>
        <button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={() => void runBulk('archive')}>
          Archive
        </button>
        <button type="button" className="a-btn a-btn--danger-ghost a-btn--sm" onClick={() => void runBulk('delete')}>
          <Icon name="trash" />
          Delete
        </button>
      </BulkBar>

      <DataTable
        caption="Invitations"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={res.loading}
        initial={res.initial}
        error={res.error}
        onRetry={res.reload}
        sort={list.get('sort')}
        dir={list.get('dir')}
        onSort={list.toggleSort}
        selection={sel}
        onRowClick={(r) => navigate(`/admin/invitations/${r.id}`)}
        rowActions={(r) => (
          <Menu
            label={`Actions for ${r.title}`}
            items={[
              { label: 'Open editor', icon: 'edit', onSelect: () => navigate(`/admin/invitations/${r.id}`) },
              { label: 'View live page', icon: 'external', onSelect: () => window.open(`/invite/${r.slug}`, '_blank', 'noopener') },
              {
                label: 'Copy guest link',
                icon: 'link',
                onSelect: () => {
                  void navigator.clipboard.writeText(absoluteUrl(`/invite/${r.slug}`)).then(() => toast.success('Link copied'))
                },
              },
              { label: 'Duplicate', icon: 'copy', onSelect: () => void duplicate(r) },
              r.status !== 'published' && { label: 'Publish', icon: 'check', onSelect: () => void setStatus(r, 'published'), separatorBefore: true },
              r.status === 'published' && { label: 'Unpublish', icon: 'eye', onSelect: () => void setStatus(r, 'draft'), separatorBefore: true },
              r.status !== 'archived' && { label: 'Archive', icon: 'layers', onSelect: () => void setStatus(r, 'archived') },
              { label: 'Delete', icon: 'trash', tone: 'danger', onSelect: () => void remove(r), separatorBefore: true },
            ]}
          />
        )}
        empty={
          <EmptyState
            icon="invite"
            title={activeFilters || status ? 'No invitations match' : 'No invitations yet'}
            action={
              !activeFilters && !status ? (
                <button type="button" className="a-btn a-btn--primary" onClick={() => setCreating(true)}>
                  <Icon name="plus" />
                  New invitation
                </button>
              ) : (
                <button type="button" className="a-btn a-btn--secondary" onClick={() => list.clear([...FILTER_KEYS, 'status'])}>
                  Clear filters
                </button>
              )
            }
          >
            {activeFilters || status
              ? 'Try another status tab, or search by the couple’s name, the invitation link or the customer’s email.'
              : 'Invitations appear here when customers buy a design. You can also start one yourself to build a demo or a custom order.'}
          </EmptyState>
        }
      />

      {meta && meta.total > 0 && <Pagination page={meta.page} lastPage={meta.last_page} total={meta.total} from={meta.from} to={meta.to} onPage={(page) => list.set({ page }, { keepPage: true })} perPage={meta.per_page} onPerPage={(n) => list.set({ per_page: n })} />}

      <CreateInvitationModal open={creating} onClose={() => setCreating(false)} themes={themes.data?.data ?? []} onCreated={(id) => navigate(`/admin/invitations/${id}`)} />
    </div>
  )
}

function CreateInvitationModal({ open, onClose, themes, onCreated }: { open: boolean; onClose: () => void; themes: ThemeOption[]; onCreated: (id: number) => void }) {
  const [title, setTitle] = useState('')
  const [themeId, setThemeId] = useState('')
  const [date, setDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (!title.trim()) {
      setError('Give the invitation a title, usually the couple’s names.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const out = await send<{ id: number }>('post', '/admin/invitations', { title: title.trim(), status: 'draft', theme_id: themeId ? Number(themeId) : undefined, wedding_date: date || undefined })
      toast.success('Draft created', 'Opening the editor…')
      setTitle('')
      setThemeId('')
      setDate('')
      onClose()
      onCreated(out.data.id)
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
      title="New invitation"
      description="Starts as a private draft. Nothing is visible to guests until you publish."
      size="sm"
      footer={
        <>
          <button type="button" className="a-btn a-btn--secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="a-btn a-btn--primary" disabled={saving} onClick={() => void submit()}>
            {saving ? 'Creating…' : 'Create and edit'}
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
        <Field label="Title" error={error ?? undefined} hint="Shown in the browser tab and when the link is shared.">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={190} placeholder="e.g. Nadia & Arif — wedding invitation" autoFocus />
        </Field>
        <Field label="Design" optional hint="Defaults to Royal Palace.">
          <Select value={themeId} onChange={(e) => setThemeId(e.target.value)} placeholder="Royal Palace" options={themes.map((t) => ({ value: String(t.id), label: t.name }))} />
        </Field>
        <Field label="Wedding date" optional>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
