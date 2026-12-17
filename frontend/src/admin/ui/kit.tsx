import { useEffect, useId, useState, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'
import { Icon, type IconName } from './Icon'
import { num } from '../lib/format'

export function PageHeader({ title, description, actions, back }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <header className="a-page-head">
      <div className="a-page-head__text">
        {back && (
          <Link to={back.to} className="a-back">
            <Icon name="chevronLeft" />
            {back.label}
          </Link>
        )}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="a-page-head__actions">{actions}</div>}
    </header>
  )
}

export function Card({ title, actions, children, className = '', flush, description }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean; description?: ReactNode }) {
  return (
    <section className={`a-card${flush ? ' a-card--flush' : ''} ${className}`}>
      {(title || actions) && (
        <header className="a-card__head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {actions && <div className="a-card__actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

export type Tone = 'ok' | 'wait' | 'bad' | 'muted' | 'info' | 'gold'

export function Badge({ tone = 'muted', children, dot = true }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`a-badge a-badge--${tone}`}>
      {dot && <i aria-hidden />}
      {children}
    </span>
  )
}

export function Skeleton({ w, h = 12, r, className = '' }: { w?: number | string; h?: number | string; r?: number; className?: string }) {
  return <span className={`a-skel ${className}`} style={{ width: w, height: h, borderRadius: r }} aria-hidden />
}

export function SkeletonRows({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="a-skel-rows" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="a-skel-row">
          {Array.from({ length: cols }, (_, c) => (
            <Skeleton key={c} w={c === 0 ? '70%' : `${40 + ((r * 7 + c * 13) % 45)}%`} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function EmptyState({ icon = 'sparkle', title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="a-empty">
      <span className="a-empty__icon">
        <Icon name={icon} />
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && <div className="a-empty__action">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="a-error" role="alert">
      <Icon name="alert" />
      <div>
        <strong>Something went wrong</strong>
        <p>{message}</p>
      </div>
      {onRetry && (
        <button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={onRetry}>
          <Icon name="refresh" />
          Try again
        </button>
      )}
    </div>
  )
}

export function InlineNotice({ tone = 'info', children, action }: { tone?: 'info' | 'wait' | 'bad' | 'ok'; children: ReactNode; action?: ReactNode }) {
  return (
    <div className={`a-notice a-notice--${tone}`} role={tone === 'bad' ? 'alert' : undefined}>
      <Icon name={tone === 'bad' ? 'alert' : tone === 'ok' ? 'check' : 'info'} />
      <div>{children}</div>
      {action}
    </div>
  )
}

interface FieldProps {
  label: ReactNode
  hint?: ReactNode
  error?: string | null
  children: ReactNode
  className?: string
  optional?: boolean
  counter?: { value: number; max: number }
}

export function Field({ label, hint, error, children, className = '', optional, counter }: FieldProps) {
  return (
    <label className={`a-field${error ? ' has-error' : ''} ${className}`}>
      <span className="a-field__label">
        {label}
        {optional && <em>Optional</em>}
        {counter && (
          <small className={counter.value > counter.max ? 'is-over' : ''}>
            {counter.value}/{counter.max}
          </small>
        )}
      </span>
      {children}
      {error ? <span className="a-field__error">{error}</span> : hint ? <span className="a-field__hint">{hint}</span> : null}
    </label>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`a-input ${props.className ?? ''}`} />
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`a-input a-textarea ${props.className ?? ''}`} />
}

export function Select({ options, placeholder, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[]; placeholder?: string }) {
  return (
    <span className="a-select">
      <select {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Icon name="chevronDown" />
    </span>
  )
}

export function Switch({ checked, onChange, label, disabled, description }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean; description?: ReactNode }) {
  const id = useId()
  return (
    <div className="a-switch-row">
      <button type="button" role="switch" id={id} aria-checked={checked} disabled={disabled} className="a-switch" onClick={() => onChange(!checked)}>
        <i />
      </button>
      <label htmlFor={id}>
        <span>{label}</span>
        {description && <small>{description}</small>}
      </label>
    </div>
  )
}

export function Checkbox({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate?: boolean; onChange: () => void; label: string }) {
  return (
    <input
      type="checkbox"
      className="a-check"
      checked={checked}
      aria-label={label}
      ref={(el) => {
        if (el) el.indeterminate = Boolean(indeterminate && !checked)
      }}
      onChange={onChange}
      onClick={(e) => e.stopPropagation()}
    />
  )
}

export function Tabs<V extends string>({
  value,
  onChange,
  items,
  label,
}: {
  value: V
  onChange: (v: V) => void
  items: { value: V; label: string; count?: number }[]
  label: string
}) {
  return (
    <div className="a-tabs" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button key={item.value} type="button" role="tab" aria-selected={value === item.value} className={value === item.value ? 'is-active' : ''} onClick={() => onChange(item.value)}>
          {item.label}
          {item.count !== undefined && <span className="a-tabs__count">{num(item.count)}</span>}
        </button>
      ))}
    </div>
  )
}

export function Segmented<V extends string>({ value, onChange, items, label }: { value: V; onChange: (v: V) => void; items: { value: V; label: string; icon?: IconName }[]; label: string }) {
  return (
    <div className="a-seg" role="radiogroup" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="radio"
          aria-checked={value === item.value}
          aria-label={item.icon ? item.label : undefined}
          title={item.icon ? item.label : undefined}
          className={value === item.value ? 'is-active' : ''}
          onClick={() => onChange(item.value)}
        >
          {item.icon ? <Icon name={item.icon} /> : item.label}
        </button>
      ))}
    </div>
  )
}

export function Pagination({ page, lastPage, total, from, to, onPage, perPage, onPerPage, perPageOptions = [20, 50, 100] }: {
  page: number
  lastPage: number
  total: number
  from: number | null
  to: number | null
  onPage: (p: number) => void
  perPage?: number
  onPerPage?: (n: number) => void
  perPageOptions?: number[]
}) {
  const [jump, setJump] = useState(String(page))
  useEffect(() => setJump(String(page)), [page])
  if (!total) return null
  return (
    <nav className="a-pager" aria-label="Pagination">
      <span className="a-pager__summary">
        {num(from ?? 0)}–{num(to ?? 0)} of {num(total)}
      </span>
      {onPerPage && perPage && (
        <label className="a-pager__per">
          <span>Rows</span>
          <Select value={String(perPage)} onChange={(e) => onPerPage(Number(e.target.value))} options={perPageOptions.map((n) => ({ value: String(n), label: String(n) }))} />
        </label>
      )}
      <div className="a-pager__nav">
        <button type="button" className="a-iconbtn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <Icon name="chevronLeft" />
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const n = Math.min(lastPage, Math.max(1, Number(jump) || 1))
            onPage(n)
          }}
        >
          <input className="a-pager__input" inputMode="numeric" value={jump} onChange={(e) => setJump(e.target.value.replace(/\D/g, ''))} aria-label="Page number" />
          <span>/ {num(lastPage)}</span>
        </form>
        <button type="button" className="a-iconbtn" disabled={page >= lastPage} onClick={() => onPage(page + 1)} aria-label="Next page">
          <Icon name="chevronRight" />
        </button>
      </div>
    </nav>
  )
}

export function Stat({ label, value, sub, delta, to, tone, loading }: { label: string; value: ReactNode; sub?: ReactNode; delta?: number | null; to?: string; tone?: 'alert'; loading?: boolean }) {
  const body = (
    <>
      <span className="a-stat__label">{label}</span>
      {loading ? <Skeleton w="60%" h={26} /> : <strong className="a-stat__value">{value}</strong>}
      <span className="a-stat__foot">
        {delta !== undefined && delta !== null && !loading && (
          <span className={`a-delta ${delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : ''}`}>
            <Icon name={delta >= 0 ? 'arrowUp' : 'arrowDown'} />
            {Math.abs(delta)}%
          </span>
        )}
        {sub && <span>{sub}</span>}
      </span>
    </>
  )
  const cls = `a-stat${tone === 'alert' ? ' is-alert' : ''}`
  return to ? (
    <Link to={to} className={`${cls} is-link`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

export function Avatar({ name, size = 32 }: { name?: string | null; size?: number }) {
  const text = (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <span className="a-avatar" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>
      {text}
    </span>
  )
}

export function Spinner() {
  return <span className="a-spinner" aria-hidden />
}

export function DescList({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="a-dl">
      {items.map(([k, v], i) => (
        <div key={i}>
          <dt>{k}</dt>
          <dd>{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className="a-btn a-btn--ghost a-btn--sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setDone(true)
          window.setTimeout(() => setDone(false), 1400)
        } catch {
          /* clipboard unavailable */
        }
      }}
    >
      <Icon name={done ? 'check' : 'copy'} />
      {done ? 'Copied' : label}
    </button>
  )
}
