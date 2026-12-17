export { money } from '../../lib/commerce'

const numberFormatter = new Intl.NumberFormat('en-IN')
const compactFormatter = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

export function num(value: number | null | undefined) {
  return numberFormatter.format(value ?? 0)
}

export function compact(value: number | null | undefined) {
  return compactFormatter.format(value ?? 0)
}

/** Money in minor units, compact for chart axes: ৳12.4K */
export function moneyCompact(minor: number | null | undefined) {
  return `৳${compactFormatter.format(Math.round((minor ?? 0) / 100))}`
}

export function date(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function dateTime(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

export function ago(iso: string | null | undefined) {
  if (!iso) return '—'
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000
  const abs = Math.abs(seconds)
  if (abs < 45) return 'just now'
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), 'hour')
  if (abs < 86400 * 7) return rtf.format(Math.round(seconds / 86400), 'day')
  return date(iso)
}

export function bytes(value: number | null | undefined) {
  const n = value ?? 0
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(2)} GB`
}

/** Percent change between two numbers; null when there is no baseline. */
export function delta(current: number, previous: number): number | null {
  if (!previous) return current ? null : 0
  return Math.round(((current - previous) / previous) * 100)
}

export function initials(name?: string | null) {
  return (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function titleCase(value?: string | null) {
  const text = (value || '').replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function plural(count: number, one: string, many = `${one}s`) {
  return `${num(count)} ${count === 1 ? one : many}`
}
