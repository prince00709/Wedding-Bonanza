import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'
import { Popover } from './overlay'
import { toast } from './feedback'
import { download, type Params } from '../lib/http'
import { num } from '../lib/format'

/** Search box that writes to the URL after a short pause. */
export function SearchInput({ value, onChange, placeholder = 'Search', label }: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string }) {
  const [text, setText] = useState(value)
  const last = useRef(value)

  useEffect(() => {
    if (value !== last.current) {
      setText(value)
      last.current = value
    }
  }, [value])

  useEffect(() => {
    if (text === last.current) return
    const id = window.setTimeout(() => {
      last.current = text
      onChange(text.trim())
    }, 300)
    return () => window.clearTimeout(id)
  }, [text, onChange])

  return (
    <label className="a-search">
      <Icon name="search" />
      <input type="search" value={text} placeholder={placeholder} aria-label={label ?? placeholder} onChange={(e) => setText(e.target.value)} />
      {text && (
        <button
          type="button"
          className="a-iconbtn a-iconbtn--sm"
          aria-label="Clear search"
          onClick={() => {
            setText('')
            last.current = ''
            onChange('')
          }}
        >
          <Icon name="x" />
        </button>
      )}
    </label>
  )
}

export function FilterBar({ children, onClear, active = 0, trailing }: { children: ReactNode; onClear?: () => void; active?: number; trailing?: ReactNode }) {
  return (
    <div className="a-filterbar">
      <div className="a-filterbar__fields">{children}</div>
      {onClear && active > 0 && (
        <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={onClear}>
          Clear {active > 1 ? `${active} filters` : 'filter'}
        </button>
      )}
      {trailing && <div className="a-filterbar__trailing">{trailing}</div>}
    </div>
  )
}

/** Compact labelled native select for filter bars. */
export function FilterSelect({ label, value, onChange, options, all = 'All' }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; all?: string }) {
  return (
    <label className={`a-fselect${value ? ' is-set' : ''}`}>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Icon name="chevronDown" />
    </label>
  )
}

export const RANGE_PRESETS = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'this_month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: '90d', label: 'Last 90 days' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'custom', label: 'Custom range' },
]

/** Preset date range with optional custom from/to; used by the overview and analytics. */
export function RangePicker({ range, from, to, onChange }: { range: string; from: string; to: string; onChange: (v: { range: string; from?: string; to?: string }) => void }) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const [draft, setDraft] = useState({ from, to })
  useEffect(() => setDraft({ from, to }), [from, to])
  const label = range === 'custom' && from && to ? `${from} → ${to}` : RANGE_PRESETS.find((p) => p.value === range)?.label ?? 'Last 30 days'

  return (
    <>
      <button ref={anchor} type="button" className="a-btn a-btn--secondary" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="calendar" />
        {label}
        <Icon name="chevronDown" />
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} label="Date range" className="a-range">
        <div className="a-range__presets">
          {RANGE_PRESETS.filter((p) => p.value !== 'custom').map((p) => (
            <button
              key={p.value}
              type="button"
              className={range === p.value ? 'is-active' : ''}
              onClick={() => {
                onChange({ range: p.value, from: '', to: '' })
                setOpen(false)
              }}
            >
              {p.label}
              {range === p.value && <Icon name="check" />}
            </button>
          ))}
        </div>
        <form
          className="a-range__custom"
          onSubmit={(e) => {
            e.preventDefault()
            if (!draft.from || !draft.to) return
            onChange({ range: 'custom', from: draft.from, to: draft.to })
            setOpen(false)
          }}
        >
          <span className="a-field__label">Custom range</span>
          <div className="a-range__inputs">
            <input type="date" className="a-input" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} aria-label="From" />
            <input type="date" className="a-input" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} aria-label="To" />
          </div>
          <button type="submit" className="a-btn a-btn--primary a-btn--sm" disabled={!draft.from || !draft.to}>
            Apply
          </button>
        </form>
      </Popover>
    </>
  )
}

/** From/to date inputs for list filters (created between …). */
export function DateFilter({ label, from, to, onChange }: { label: string; from: string; to: string; onChange: (from: string, to: string) => void }) {
  return (
    <fieldset className={`a-datefilter${from || to ? ' is-set' : ''}`}>
      <legend>{label}</legend>
      <input type="date" value={from} max={to || undefined} onChange={(e) => onChange(e.target.value, to)} aria-label={`${label} from`} />
      <span aria-hidden>–</span>
      <input type="date" value={to} min={from || undefined} onChange={(e) => onChange(from, e.target.value)} aria-label={`${label} to`} />
    </fieldset>
  )
}

/** Export current filters (or just the selection) to xlsx / csv / pdf. */
export function ExportMenu({ url, params, selectedIds, label = 'Export' }: { url: string; params: Params; selectedIds?: (string | number)[]; label?: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const anchor = useRef<HTMLButtonElement>(null)
  const scoped = selectedIds && selectedIds.length > 0

  const run = async (format: string) => {
    setBusy(format)
    try {
      const { page: _page, per_page: _per, ...rest } = params
      void _page
      void _per
      const name = await download(url, { ...rest, format, ids: scoped ? selectedIds!.join(',') : undefined })
      toast.success('Export ready', name)
      setOpen(false)
    } catch (e) {
      toast.error('Export failed', (e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <button ref={anchor} type="button" className="a-btn a-btn--secondary" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="download" />
        {label}
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} label="Export" className="a-menu a-export">
        <p className="a-export__scope">{scoped ? `${num(selectedIds!.length)} selected rows` : 'All rows matching the current filters'}</p>
        {[
          ['xlsx', 'Excel workbook', '.xlsx · formatted, best for analysis'],
          ['csv', 'CSV', '.csv · plain values for other tools'],
          ['pdf', 'PDF report', '.pdf · printable, up to 5,000 rows'],
        ].map(([format, title, hint]) => (
          <button key={format} type="button" className="a-menu__item a-menu__item--rich" disabled={Boolean(busy)} onClick={() => void run(format)}>
            <Icon name="file" />
            <span>
              <strong>{busy === format ? 'Preparing…' : title}</strong>
              <small>{hint}</small>
            </span>
          </button>
        ))}
      </Popover>
    </>
  )
}

export function BulkBar({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  if (!count) return null
  return (
    <div className="a-bulkbar" role="region" aria-label="Bulk actions">
      <span>
        <strong>{num(count)}</strong> selected
      </span>
      <div className="a-bulkbar__actions">{children}</div>
      <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={onClear}>
        Clear
      </button>
    </div>
  )
}
