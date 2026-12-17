import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Drawer, Modal } from '../ui/overlay'
import { confirm, toast } from '../ui/feedback'
import { Badge, Checkbox, CopyButton, EmptyState, ErrorState, Field, Input, PageHeader, Pagination, Segmented, Select, Skeleton, Stat } from '../ui/kit'
import { BulkBar, DateFilter, FilterBar, FilterSelect, SearchInput } from '../ui/filters'
import { DataTable, type Column } from '../ui/DataTable'
import { api, apiError, download, getData, getList, send } from '../lib/http'
import { bytes, date, dateTime, num } from '../lib/format'
import { useListState, usePersistentState, useResource, useSelection } from '../lib/hooks'
import { usePermissions } from '../shell/nav'
import { Uploader } from '../media/Uploader'
import { MediaThumb } from '../media/MediaPicker'
import { KIND_LABEL, UPLOAD_FOLDERS, absoluteUrl, assetUrl, type MediaAsset, type MediaStats, type MediaUsage } from '../media/media'

const FILTER_KEYS = ['q', 'kind', 'source', 'folder', 'from', 'to']

function usageLabel(type: string) {
  return (
    {
      invitation: 'Invitation',
      couple: 'Couple photo',
      gallery: 'Gallery',
      family: 'Family',
      venue: 'Venue',
      section: 'Invitation section',
      theme: 'Theme',
      site_section: 'Marketing site',
      site_settings: 'Site settings',
      login_appearance: 'Login page',
      snapshot: 'Published version',
      support: 'Support reply',
    } as Record<string, string>
  )[type] ?? type
}

function AssetDrawer({ id, onClose, onChanged, onDeleted, siblings, onNavigate }: { id: number | null; onClose: () => void; onChanged: (a: MediaAsset) => void; onDeleted: (id: number) => void; siblings: MediaAsset[]; onNavigate: (id: number) => void }) {
  const res = useResource((signal) => (id ? getData<MediaAsset & { usages: MediaUsage[] }>(`/admin/media/${id}`, {}, signal) : Promise.resolve(undefined)), [id])
  const asset = res.data
  const [form, setForm] = useState({ name: '', alt: '', folder: '', tags: '', cdn_url: '' })
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [lightbox, setLightbox] = useState(false)
  const replaceInput = useRef<HTMLInputElement>(null)
  const { can } = usePermissions()
  const canEdit = can('content')

  useEffect(() => {
    if (asset) setForm({ name: asset.name, alt: asset.alt ?? '', folder: asset.folder ?? '', tags: (asset.tags ?? []).join(', '), cdn_url: asset.cdn_url ?? '' })
    setErrors({})
  }, [asset])

  const index = siblings.findIndex((s) => s.id === id)
  const dirty = asset && (form.name !== asset.name || form.alt !== (asset.alt ?? '') || form.folder !== (asset.folder ?? '') || form.tags !== (asset.tags ?? []).join(', ') || form.cdn_url !== (asset.cdn_url ?? ''))

  const save = async () => {
    if (!asset) return
    setSaving(true)
    setErrors({})
    try {
      const out = await send<MediaAsset>('put', `/admin/media/${asset.id}`, {
        name: form.name,
        alt: form.alt || null,
        folder: asset.read_only ? undefined : form.folder || null,
        tags: form.tags
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
        cdn_url: form.cdn_url || null,
      })
      res.setData((prev) => (prev ? { ...prev, ...out.data } : prev))
      onChanged(out.data)
      toast.success('Saved', out.data.name)
    } catch (e) {
      const errs = (e as { response?: { data?: { errors?: Record<string, string[]> } } }).response?.data?.errors
      if (errs) setErrors(Object.fromEntries(Object.entries(errs).map(([k, v]) => [k.split('.')[0], v[0]])))
      toast.error('Could not save', apiError(e))
    } finally {
      setSaving(false)
    }
  }

  const replace = async (file: File) => {
    if (!asset) return
    const form = new FormData()
    form.append('file', file)
    try {
      const { data } = await api.post<{ data: MediaAsset; message: string }>(`/admin/media/${asset.id}/replace`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
      onChanged(data.data)
      res.reload()
      toast.success('File replaced', data.message !== 'File replaced' ? data.message : undefined)
    } catch (e) {
      toast.error('Replace failed', apiError(e))
    }
  }

  const remove = async () => {
    if (!asset) return
    const ok = await confirm({
      title: `Delete “${asset.name}”?`,
      body: 'The file is removed from storage. This cannot be undone.',
      confirmLabel: 'Delete file',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await send('delete', `/admin/media/${asset.id}`)
      toast.success('File deleted')
      onDeleted(asset.id)
    } catch (e) {
      toast.error('Not deleted', apiError(e))
      res.reload()
    }
  }

  const usages = asset?.usages ?? []
  const deleteBlocked = asset?.read_only ? 'Website images ship with the site build and can’t be deleted here.' : usages.length ? `Used in ${usages.length} ${usages.length === 1 ? 'place' : 'places'} — replace it there first.` : null

  return (
    <Drawer
      open={id !== null}
      onClose={onClose}
      width="lg"
      title={asset?.name ?? 'Loading…'}
      subtitle={
        asset && (
          <>
            <Badge tone={asset.source === 'site' ? 'gold' : 'muted'} dot={false}>
              {asset.source === 'site' ? 'Website image' : 'Upload'}
            </Badge>
            <span>
              {asset.format} · {bytes(asset.size)}
              {asset.width ? ` · ${asset.width} × ${asset.height}` : ''}
            </span>
          </>
        )
      }
      actions={
        siblings.length > 1 && (
          <>
            <button type="button" className="a-iconbtn" aria-label="Previous file" disabled={index <= 0} onClick={() => onNavigate(siblings[index - 1].id)}>
              <Icon name="chevronLeft" />
            </button>
            <button type="button" className="a-iconbtn" aria-label="Next file" disabled={index < 0 || index >= siblings.length - 1} onClick={() => onNavigate(siblings[index + 1].id)}>
              <Icon name="chevronRight" />
            </button>
          </>
        )
      }
      footer={
        asset &&
        canEdit && (
          <>
            <button type="button" className="a-btn a-btn--danger-ghost" onClick={() => void remove()} disabled={Boolean(deleteBlocked)} title={deleteBlocked ?? undefined}>
              <Icon name="trash" />
              Delete
            </button>
            <span style={{ flex: 1 }} />
            <button type="button" className="a-btn a-btn--primary" disabled={!dirty || saving} onClick={() => void save()}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </>
        )
      }
    >
      {res.error ? (
        <ErrorState message={res.error} onRetry={res.reload} />
      ) : !asset ? (
        <div className="a-stack">
          <Skeleton h={280} r={12} />
          <Skeleton w="60%" />
          <Skeleton w="40%" />
        </div>
      ) : (
        <div className="a-stack a-stack--lg">
          <div className="a-asset-preview">
            {asset.kind === 'image' ? (
              <button type="button" className="a-asset-preview__img" onClick={() => setLightbox(true)} aria-label="Open full size">
                <img src={assetUrl(asset)} alt={asset.alt || ''} />
              </button>
            ) : asset.kind === 'audio' ? (
              <audio src={assetUrl(asset)} controls />
            ) : asset.kind === 'video' ? (
              <video src={assetUrl(asset)} controls preload="metadata" />
            ) : (
              <MediaThumb asset={asset} />
            )}
          </div>

          <div className="a-row">
            <CopyButton value={absoluteUrl(assetUrl(asset))} label="Copy URL" />
            <button
              type="button"
              className="a-btn a-btn--ghost a-btn--sm"
              onClick={() =>
                void download(`/admin/media/${asset.id}/download`).catch((e) => {
                  toast.error('Download failed', (e as Error).message)
                })
              }
            >
              <Icon name="download" />
              Download
            </button>
            <a className="a-btn a-btn--ghost a-btn--sm" href={assetUrl(asset)} target="_blank" rel="noreferrer">
              <Icon name="external" />
              Open
            </a>
            {canEdit && !asset.read_only && (
              <>
                <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => replaceInput.current?.click()}>
                  <Icon name="refresh" />
                  Replace file
                </button>
                <input
                  ref={replaceInput}
                  type="file"
                  hidden
                  accept={asset.mime ?? undefined}
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void replace(f)
                    e.target.value = ''
                  }}
                />
              </>
            )}
          </div>

          {canEdit ? (
            <div className="a-form-grid">
              <Field label="Name" error={errors.name} className="is-wide">
                <Input value={form.name} maxLength={120} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </Field>
              {asset.kind === 'image' && (
                <Field label="Alt text" hint="Describe the image for screen readers and search engines." error={errors.alt} counter={{ value: form.alt.length, max: 190 }} className="is-wide">
                  <Input value={form.alt} maxLength={190} placeholder="e.g. Couple on the palace terrace at dusk" onChange={(e) => setForm((f) => ({ ...f, alt: e.target.value }))} />
                </Field>
              )}
              <Field label="Folder" hint={asset.read_only ? 'Website images keep their folder.' : undefined} error={errors.folder}>
                {asset.read_only ? (
                  <Input value={form.folder} disabled />
                ) : (
                  <Select value={form.folder} onChange={(e) => setForm((f) => ({ ...f, folder: e.target.value }))} options={UPLOAD_FOLDERS.map((f) => ({ value: f, label: f }))} />
                )}
              </Field>
              <Field label="Tags" hint="Comma separated" error={errors.tags} optional>
                <Input value={form.tags} placeholder="hero, royal" onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))} />
              </Field>
              <Field label="CDN URL" hint="When set, pickers insert this https URL instead of the local file." error={errors.cdn_url} optional className="is-wide">
                <Input value={form.cdn_url} placeholder="https://cdn.example.com/…" onChange={(e) => setForm((f) => ({ ...f, cdn_url: e.target.value }))} />
              </Field>
            </div>
          ) : (
            asset.alt && <p className="a-muted">“{asset.alt}”</p>
          )}

          <section className="a-section">
            <h3>Details</h3>
            <dl className="a-dl">
              {[
                ['Original file', asset.original_name || '—'],
                ['Stored at', <span className="a-mono">{asset.path}</span>],
                ['Type', `${asset.mime ?? '—'}`],
                ['Uploaded', `${dateTime(asset.created_at)}${asset.uploaded_by ? ` by ${asset.uploaded_by.name}` : ''}`],
              ].map(([k, v], i) => (
                <div key={i}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="a-section">
            <h3>
              Where it’s used
              <Badge tone={usages.length ? 'info' : 'muted'} dot={false}>
                {usages.length ? `${usages.length} ${usages.length === 1 ? 'place' : 'places'}` : 'Not used'}
              </Badge>
            </h3>
            {usages.length ? (
              <ul className="a-usage">
                {usages.map((u, i) => (
                  <li key={`${u.type}-${u.id}-${u.field}-${i}`}>
                    <span className="a-usage__type">{usageLabel(u.type)}</span>
                    {u.link ? (
                      <Link to={u.link} className="a-link">
                        {u.label}
                      </Link>
                    ) : (
                      <span>{u.label}</span>
                    )}
                    <small>{u.field}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="a-muted">Nothing references this file, so it’s safe to delete.</p>
            )}
          </section>
        </div>
      )}

      {asset && (
        <Modal open={lightbox} onClose={() => setLightbox(false)} title={asset.name} size="full">
          <div className="a-lightbox">
            <img src={assetUrl(asset)} alt={asset.alt || ''} />
          </div>
        </Modal>
      )}
    </Drawer>
  )
}

export function MediaLibraryPage() {
  const list = useListState({ sort: 'created_at', dir: 'desc', per_page: '48' }, ['asset'])
  const [view, setView] = usePersistentState<'grid' | 'list'>('wb_admin_media_view', 'grid')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [bulk, setBulk] = useState<null | 'move' | 'tag'>(null)
  const [bulkValue, setBulkValue] = useState('')
  const { can } = usePermissions()
  const canEdit = can('content')

  const stats = useResource((signal) => getData<MediaStats>('/admin/media/stats', {}, signal), [])
  const res = useResource((signal) => getList<MediaAsset>('/admin/media', list.query, signal), [list.key])
  const rows = res.data?.data
  const meta = res.data?.meta
  const sel = useSelection((rows ?? []).map((r) => r.id))
  const openId = Number(list.get('asset')) || null
  const activeFilters = FILTER_KEYS.filter((k) => list.get(k)).length

  const refresh = () => {
    res.reload()
    stats.reload()
  }

  const runBulk = async (action: 'delete' | 'move' | 'tag', extra: Record<string, string> = {}) => {
    try {
      const out = await send<{ done: number; skipped: { name: string; reason: string }[] }>('post', '/admin/media/bulk', { ids: sel.ids, action, ...extra })
      const skipped = out.data.skipped
      if (skipped.length) toast.info(out.message ?? 'Done', skipped.slice(0, 3).map((s) => `${s.name}: ${s.reason}`).join(' · '))
      else toast.success(out.message ?? 'Done')
      sel.clear()
      setBulk(null)
      setBulkValue('')
      refresh()
    } catch (e) {
      toast.error('Bulk action failed', apiError(e))
    }
  }

  const columns: Column<MediaAsset>[] = [
    {
      key: 'name',
      header: 'File',
      sortKey: 'name',
      primary: true,
      render: (a) => (
        <span className="a-cell">
          <MediaThumb asset={a} size="sm" />
          <span className="a-cell__text">
            <strong>{a.name}</strong>
            <small>{a.alt || a.original_name || a.path}</small>
          </span>
        </span>
      ),
    },
    { key: 'type', header: 'Type', render: (a) => <span className="a-faint">{a.format}</span> },
    { key: 'size', header: 'Size', sortKey: 'size', align: 'end', render: (a) => <span className="a-num">{bytes(a.size)}</span> },
    { key: 'dims', header: 'Dimensions', hideOnMobile: true, render: (a) => (a.width ? <span className="a-num a-faint">{a.width} × {a.height}</span> : '—') },
    {
      key: 'folder',
      header: 'Folder',
      hideOnMobile: true,
      render: (a) => (
        <span className="a-row">
          {a.folder ?? '—'}
          {a.source === 'site' && (
            <Badge tone="gold" dot={false}>
              Site
            </Badge>
          )}
        </span>
      ),
    },
    { key: 'created', header: 'Added', sortKey: 'created_at', render: (a) => <span className="a-faint a-nowrap">{date(a.created_at)}</span> },
  ]

  const byKind = stats.data?.by_kind ?? []

  return (
    <div className="a-page">
      <PageHeader
        title="Media library"
        description="Every image, audio and document the studio uses — uploads plus the images that ship with the website."
        actions={
          canEdit && (
            <>
              <button
                type="button"
                className="a-btn a-btn--secondary"
                disabled={syncing}
                onClick={async () => {
                  setSyncing(true)
                  try {
                    const out = await send<{ added: number }>('post', '/admin/media/sync')
                    toast.success(out.message ?? 'Library scanned')
                    refresh()
                  } catch (e) {
                    toast.error('Scan failed', apiError(e))
                  } finally {
                    setSyncing(false)
                  }
                }}
              >
                <Icon name="refresh" />
                {syncing ? 'Scanning…' : 'Scan for new files'}
              </button>
              <button type="button" className="a-btn a-btn--primary" onClick={() => setUploadOpen(true)}>
                <Icon name="upload" />
                Upload
              </button>
            </>
          )
        }
      />

      <div className="a-stats">
        <Stat label="Files" value={num(stats.data?.total)} loading={stats.initial} sub={`${num(stats.data?.this_month)} added this month`} />
        <Stat label="Storage" value={bytes(stats.data?.bytes)} loading={stats.initial} sub={`${bytes(stats.data?.uploaded_bytes)} uploaded · ${bytes(stats.data?.site_bytes)} website`} />
        {(['image', 'audio', 'video', 'document'] as const)
          .map((k) => byKind.find((b) => b.kind === k))
          .filter(Boolean)
          .slice(0, 2)
          .map((b) => (
            <Stat key={b!.kind} label={KIND_LABEL[b!.kind]} value={num(b!.count)} sub={bytes(b!.bytes)} loading={stats.initial} />
          ))}
      </div>

      <FilterBar
        active={activeFilters}
        onClear={() => list.clear(FILTER_KEYS)}
        trailing={
          <>
            <Segmented
              label="Sort"
              value={(list.get('sort') || 'created_at') as 'created_at' | 'name' | 'size'}
              onChange={(v) => list.set({ sort: v, dir: v === 'name' ? 'asc' : 'desc' })}
              items={[
                { value: 'created_at', label: 'Newest' },
                { value: 'name', label: 'Name' },
                { value: 'size', label: 'Largest' },
              ]}
            />
            <Segmented
              label="View"
              value={view}
              onChange={setView}
              items={[
                { value: 'grid', label: 'Grid view', icon: 'grid' },
                { value: 'list', label: 'List view', icon: 'list' },
              ]}
            />
          </>
        }
      >
        <SearchInput value={list.get('q')} onChange={(v) => list.set({ q: v })} placeholder="Search name, alt text or path" />
        <FilterSelect label="Type" value={list.get('kind')} onChange={(v) => list.set({ kind: v })} options={(['image', 'audio', 'video', 'document'] as const).map((k) => ({ value: k, label: KIND_LABEL[k] }))} />
        <FilterSelect
          label="Source"
          value={list.get('source')}
          onChange={(v) => list.set({ source: v })}
          options={[
            { value: 'upload', label: 'Uploads' },
            { value: 'site', label: 'Website images' },
          ]}
        />
        <FilterSelect label="Folder" value={list.get('folder')} onChange={(v) => list.set({ folder: v })} options={(stats.data?.folders ?? []).map((f) => ({ value: f, label: f }))} />
        <DateFilter label="Added" from={list.get('from')} to={list.get('to')} onChange={(from, to) => list.set({ from, to })} />
      </FilterBar>

      {canEdit && (
        <BulkBar count={sel.count} onClear={sel.clear}>
          <button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={() => setBulk('move')}>
            Move to folder
          </button>
          <button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={() => setBulk('tag')}>
            Add tag
          </button>
          <button
            type="button"
            className="a-btn a-btn--danger-ghost a-btn--sm"
            onClick={async () => {
              const ok = await confirm({
                title: `Delete ${sel.count} ${sel.count === 1 ? 'file' : 'files'}?`,
                body: 'Files that are in use, and images that ship with the website, are skipped automatically.',
                confirmLabel: 'Delete',
                tone: 'danger',
              })
              if (ok) void runBulk('delete')
            }}
          >
            <Icon name="trash" />
            Delete
          </button>
        </BulkBar>
      )}

      {view === 'list' ? (
        <DataTable
          caption="Media files"
          columns={columns}
          rows={rows}
          rowKey={(a) => a.id}
          loading={res.loading}
          initial={res.initial}
          error={res.error}
          onRetry={res.reload}
          sort={list.get('sort')}
          dir={list.get('dir')}
          onSort={list.toggleSort}
          selection={canEdit ? sel : undefined}
          onRowClick={(a) => list.set({ asset: a.id }, { keepPage: true })}
          activeKey={openId}
          empty={<MediaEmpty filtered={activeFilters > 0} onUpload={() => setUploadOpen(true)} canEdit={canEdit} />}
        />
      ) : res.error && !rows ? (
        <ErrorState message={res.error} onRetry={res.reload} />
      ) : res.initial ? (
        <div className="a-mgrid a-mgrid--lib">
          {Array.from({ length: 24 }, (_, i) => (
            <Skeleton key={i} h="auto" className="a-mgrid__skel" r={12} />
          ))}
        </div>
      ) : !rows?.length ? (
        <MediaEmpty filtered={activeFilters > 0} onUpload={() => setUploadOpen(true)} canEdit={canEdit} />
      ) : (
        <div className={`a-mgrid a-mgrid--lib${res.loading ? ' is-refreshing' : ''}`}>
          {rows.map((a) => (
            <div key={a.id} className={`a-mcard${sel.selected.has(a.id) ? ' is-selected' : ''}${openId === a.id ? ' is-focus' : ''}`}>
              <button type="button" className="a-mcard__open" onClick={() => list.set({ asset: a.id }, { keepPage: true })} aria-label={`Open ${a.name}`}>
                <MediaThumb asset={a} />
              </button>
              {canEdit && (
                <span className="a-mcard__check">
                  <Checkbox checked={sel.selected.has(a.id)} onChange={() => sel.toggle(a.id)} label={`Select ${a.name}`} />
                </span>
              )}
              {a.source === 'site' && <span className="a-mcard__flag">Site</span>}
              <div className="a-mcard__meta">
                <strong title={a.name}>{a.name}</strong>
                <small>
                  {a.format} · {bytes(a.size)}
                  {a.width ? ` · ${a.width}×${a.height}` : ''}
                </small>
              </div>
            </div>
          ))}
        </div>
      )}

      {meta && (
        <Pagination
          page={meta.page}
          lastPage={meta.last_page}
          total={meta.total}
          from={meta.from}
          to={meta.to}
          onPage={(page) => list.set({ page }, { keepPage: true })}
          perPage={meta.per_page}
          onPerPage={(n) => list.set({ per_page: n })}
          perPageOptions={[24, 48, 96, 120]}
        />
      )}

      <AssetDrawer
        id={openId}
        siblings={rows ?? []}
        onNavigate={(id) => list.set({ asset: id }, { keepPage: true })}
        onClose={() => list.set({ asset: null }, { keepPage: true })}
        onChanged={(a) => res.setData((prev) => (prev ? { ...prev, data: prev.data.map((r) => (r.id === a.id ? { ...r, ...a } : r)) } : prev))}
        onDeleted={() => {
          list.set({ asset: null }, { keepPage: true })
          refresh()
        }}
      />

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload media" description="Images are optimised into thumbnails automatically. Duplicates reuse the existing file." size="lg" footer={<button type="button" className="a-btn a-btn--primary" onClick={() => setUploadOpen(false)}>Done</button>}>
        <UploadPanel onUploaded={refresh} />
      </Modal>

      <Modal
        open={bulk !== null}
        onClose={() => setBulk(null)}
        size="sm"
        title={bulk === 'move' ? `Move ${sel.count} files` : `Tag ${sel.count} files`}
        footer={
          <>
            <button type="button" className="a-btn a-btn--secondary" onClick={() => setBulk(null)}>
              Cancel
            </button>
            <button type="button" className="a-btn a-btn--primary" disabled={!bulkValue.trim()} onClick={() => void runBulk(bulk!, bulk === 'move' ? { folder: bulkValue } : { tag: bulkValue.trim() })}>
              {bulk === 'move' ? 'Move' : 'Add tag'}
            </button>
          </>
        }
      >
        {bulk === 'move' ? (
          <Field label="Folder" hint="Website images keep their folder and are skipped.">
            <Select value={bulkValue} onChange={(e) => setBulkValue(e.target.value)} placeholder="Choose a folder" options={UPLOAD_FOLDERS.map((f) => ({ value: f, label: f }))} />
          </Field>
        ) : (
          <Field label="Tag">
            <Input value={bulkValue} onChange={(e) => setBulkValue(e.target.value)} placeholder="e.g. hero" maxLength={40} autoFocus />
          </Field>
        )}
      </Modal>
    </div>
  )
}

function UploadPanel({ onUploaded }: { onUploaded: () => void }) {
  const [folder, setFolder] = useState('uploads')
  const timer = useRef<number | undefined>(undefined)
  return (
    <div className="a-stack">
      <Field label="Folder">
        <Select value={folder} onChange={(e) => setFolder(e.target.value)} options={UPLOAD_FOLDERS.map((f) => ({ value: f, label: f }))} />
      </Field>
      <Uploader
        kinds={['image', 'audio', 'video', 'document']}
        folder={folder}
        onUploaded={() => {
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(onUploaded, 400)
        }}
      />
    </div>
  )
}

function MediaEmpty({ filtered, onUpload, canEdit }: { filtered: boolean; onUpload: () => void; canEdit: boolean }) {
  return (
    <EmptyState
      icon="media"
      title={filtered ? 'No files match these filters' : 'No media yet'}
      action={
        canEdit && (
          <button type="button" className="a-btn a-btn--primary" onClick={onUpload}>
            <Icon name="upload" />
            Upload files
          </button>
        )
      }
    >
      {filtered ? 'Clear a filter or search for part of the file name.' : 'Upload photos, music and PDFs once, then reuse them in invitations, themes and the marketing site.'}
    </EmptyState>
  )
}
