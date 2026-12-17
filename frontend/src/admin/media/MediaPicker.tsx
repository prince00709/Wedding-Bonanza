import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/overlay'
import { EmptyState, ErrorState, Segmented, Skeleton, Tabs } from '../ui/kit'
import { FilterSelect, SearchInput } from '../ui/filters'
import { getData, getList, type ListMeta } from '../lib/http'
import { bytes, num } from '../lib/format'
import { useDebounced } from '../lib/hooks'
import { Uploader } from './Uploader'
import { KIND_LABEL, assetUrl, type MediaAsset, type MediaKind, type MediaStats } from './media'

export function MediaThumb({ asset, size = 'md' }: { asset: MediaAsset; size?: 'sm' | 'md' }) {
  if (asset.kind === 'image' && (asset.thumb_url || asset.url)) {
    return <img className={`a-mthumb a-mthumb--${size}`} src={asset.thumb_url || asset.url} alt={asset.alt || ''} loading="lazy" decoding="async" />
  }
  return (
    <span className={`a-mthumb a-mthumb--${size} a-mthumb--file`}>
      <Icon name={asset.kind === 'audio' ? 'music' : asset.kind === 'video' ? 'video' : 'file'} />
      <small>{asset.format}</small>
    </span>
  )
}

interface PickerProps {
  open: boolean
  onClose: () => void
  onSelect: (assets: MediaAsset[]) => void
  multiple?: boolean
  kinds?: MediaKind[]
  folder?: string
  title?: string
  /** Asset ids already chosen, shown as selected. */
  selectedIds?: number[]
}

/** Central media picker: browse the library or upload, then select one or many. */
export function MediaPicker({ open, onClose, onSelect, multiple = false, kinds = ['image'], folder = 'uploads', title, selectedIds = [] }: PickerProps) {
  const [tab, setTab] = useState<'library' | 'upload'>('library')
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [source, setSource] = useState('')
  const [folderFilter, setFolderFilter] = useState('')
  const [sort, setSort] = useState<'created_at' | 'name' | 'size'>('created_at')
  const [items, setItems] = useState<MediaAsset[]>([])
  const [meta, setMeta] = useState<ListMeta | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<MediaAsset[]>([])
  const [focus, setFocus] = useState<MediaAsset | null>(null)
  const [folders, setFolders] = useState<string[]>([])
  const [reload, setReload] = useState(0)
  const term = useDebounced(q, 280)
  const kindParam = kind || kinds.join(',')

  useEffect(() => {
    if (!open) return
    setPicked([])
    setFocus(null)
    setTab('library')
  }, [open])

  useEffect(() => {
    if (!open) return
    void getData<MediaStats>('/admin/media/stats').then((s) => setFolders((s.folders ?? []).filter(Boolean)), () => undefined)
  }, [open])

  useEffect(() => setPage(1), [term, kindParam, source, folderFilter, sort])

  useEffect(() => {
    if (!open || tab !== 'library') return
    const controller = new AbortController()
    setLoading(true)
    getList<MediaAsset>('/admin/media', { q: term, kind: kindParam, source, folder: folderFilter, sort, dir: sort === 'name' ? 'asc' : 'desc', page, per_page: 36 }, controller.signal)
      .then((res) => {
        setItems((prev) => (page === 1 ? res.data : [...prev, ...res.data.filter((a) => !prev.some((p) => p.id === a.id))]))
        setMeta(res.meta)
        setError(null)
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError((e as Error).message || 'The library could not be loaded.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [open, tab, term, kindParam, source, folderFilter, sort, page, reload])

  const pickedIds = useMemo(() => new Set(picked.map((p) => p.id)), [picked])

  const toggle = (asset: MediaAsset) => {
    setFocus(asset)
    if (!multiple) {
      setPicked([asset])
      return
    }
    setPicked((all) => (all.some((a) => a.id === asset.id) ? all.filter((a) => a.id !== asset.id) : [...all, asset]))
  }

  const confirmPick = (list = picked) => {
    if (!list.length) return
    onSelect(list)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="full"
      title={title ?? (multiple ? 'Choose media' : 'Choose an image')}
      description={kinds.length === 1 && kinds[0] === 'image' ? 'Pick from the library or upload a new image.' : `Accepts ${kinds.map((k) => KIND_LABEL[k].toLowerCase()).join(', ')}.`}
      footer={
        <>
          <span className="a-picker__count">{picked.length ? `${num(picked.length)} selected` : multiple ? 'Select one or more files' : 'Select a file'}</span>
          <button type="button" className="a-btn a-btn--secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="a-btn a-btn--primary" disabled={!picked.length} onClick={() => confirmPick()}>
            {multiple && picked.length > 1 ? `Use ${picked.length} files` : 'Use selected'}
          </button>
        </>
      }
    >
      <Tabs
        label="Source"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'library', label: 'Existing media', count: meta?.total },
          { value: 'upload', label: 'Upload new' },
        ]}
      />

      {tab === 'upload' ? (
        <div className="a-picker__upload">
          <Uploader
            kinds={kinds}
            folder={folder}
            multiple={multiple}
            onUploaded={(asset) => {
              setReload((r) => r + 1)
              if (multiple) setPicked((all) => (all.some((a) => a.id === asset.id) ? all : [...all, asset]))
              else setPicked([asset])
              setFocus(asset)
            }}
          />
          {picked.length > 0 && (
            <p className="a-muted">
              {multiple ? 'Uploaded files are selected. ' : 'The uploaded file is selected. '}
              Choose <strong>{multiple && picked.length > 1 ? `Use ${picked.length} files` : 'Use selected'}</strong> to insert.
            </p>
          )}
        </div>
      ) : (
        <div className="a-picker">
          <div className="a-picker__main">
            <div className="a-filterbar">
              <div className="a-filterbar__fields">
                <SearchInput value={q} onChange={setQ} placeholder="Search by name or alt text" />
                {kinds.length > 1 && <FilterSelect label="Type" value={kind} onChange={setKind} options={kinds.map((k) => ({ value: k, label: KIND_LABEL[k] }))} />}
                <FilterSelect
                  label="Source"
                  value={source}
                  onChange={setSource}
                  options={[
                    { value: 'upload', label: 'Uploads' },
                    { value: 'site', label: 'Website images' },
                  ]}
                />
                {folders.length > 1 && <FilterSelect label="Folder" value={folderFilter} onChange={setFolderFilter} options={folders.map((f) => ({ value: f, label: f }))} />}
              </div>
              <Segmented
                label="Sort"
                value={sort}
                onChange={setSort}
                items={[
                  { value: 'created_at', label: 'Newest' },
                  { value: 'name', label: 'Name' },
                  { value: 'size', label: 'Size' },
                ]}
              />
            </div>

            {error && !items.length ? (
              <ErrorState message={error} onRetry={() => setReload((r) => r + 1)} />
            ) : loading && page === 1 && !items.length ? (
              <div className="a-mgrid">
                {Array.from({ length: 18 }, (_, i) => (
                  <Skeleton key={i} h="auto" className="a-mgrid__skel" r={10} />
                ))}
              </div>
            ) : !items.length ? (
              <EmptyState
                icon="media"
                title={term || source || folderFilter ? 'No files match these filters' : 'The library is empty'}
                action={
                  <button type="button" className="a-btn a-btn--primary" onClick={() => setTab('upload')}>
                    <Icon name="upload" />
                    Upload a file
                  </button>
                }
              >
                {term ? 'Try a shorter search, or upload what you need.' : 'Upload images here and they’ll be reusable across the whole studio.'}
              </EmptyState>
            ) : (
              <>
                <div className={`a-mgrid${loading ? ' is-refreshing' : ''}`} role="listbox" aria-multiselectable={multiple} aria-label="Media">
                  {items.map((asset) => {
                    const isPicked = pickedIds.has(asset.id)
                    const wasChosen = selectedIds.includes(asset.id)
                    return (
                      <button
                        key={asset.id}
                        type="button"
                        role="option"
                        aria-selected={isPicked}
                        className={`a-mtile${isPicked ? ' is-picked' : ''}${focus?.id === asset.id ? ' is-focus' : ''}`}
                        onClick={() => toggle(asset)}
                        onDoubleClick={() => confirmPick(multiple ? (isPicked ? picked : [...picked, asset]) : [asset])}
                        title={asset.name}
                      >
                        <MediaThumb asset={asset} />
                        <span className="a-mtile__name">{asset.name}</span>
                        {isPicked && (
                          <span className="a-mtile__check" aria-hidden>
                            {multiple ? picked.findIndex((p) => p.id === asset.id) + 1 : <Icon name="check" />}
                          </span>
                        )}
                        {wasChosen && !isPicked && <span className="a-mtile__current">Current</span>}
                      </button>
                    )
                  })}
                </div>
                {meta && meta.page < meta.last_page && (
                  <div className="a-picker__more">
                    <button type="button" className="a-btn a-btn--secondary" disabled={loading} onClick={() => setPage((p) => p + 1)}>
                      {loading ? 'Loading…' : `Load more (${num(meta.total - items.length)} left)`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <aside className="a-picker__side" aria-label="Preview">
            {focus ? (
              <>
                <div className="a-picker__preview">
                  {focus.kind === 'image' ? (
                    <img src={assetUrl(focus)} alt={focus.alt || ''} />
                  ) : focus.kind === 'audio' ? (
                    <audio src={assetUrl(focus)} controls preload="none" />
                  ) : focus.kind === 'video' ? (
                    <video src={assetUrl(focus)} controls preload="metadata" />
                  ) : (
                    <MediaThumb asset={focus} />
                  )}
                </div>
                <strong className="a-picker__name">{focus.name}</strong>
                <dl className="a-picker__facts">
                  <div>
                    <dt>Type</dt>
                    <dd>{focus.format}</dd>
                  </div>
                  <div>
                    <dt>Size</dt>
                    <dd>{bytes(focus.size)}</dd>
                  </div>
                  {focus.width && (
                    <div>
                      <dt>Dimensions</dt>
                      <dd>
                        {focus.width} × {focus.height}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>Folder</dt>
                    <dd>{focus.folder || '—'}</dd>
                  </div>
                </dl>
                {focus.alt ? <p className="a-picker__alt">“{focus.alt}”</p> : focus.kind === 'image' && <p className="a-faint a-picker__alt">No alt text yet — add it in the Media library.</p>}
              </>
            ) : (
              <p className="a-faint a-picker__hint">Select a file to preview it. Double-click to use it straight away.</p>
            )}
          </aside>
        </div>
      )}
    </Modal>
  )
}
