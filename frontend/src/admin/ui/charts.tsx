import { useId, useMemo, useRef, useState, type ReactNode } from 'react'

interface Point {
  date: string
  [series: string]: number | string
}

interface SeriesDef {
  key: string
  label: string
  color: string
  format: (v: number) => string
}

function niceMax(v: number) {
  if (v <= 0) return 1
  const pow = 10 ** Math.floor(Math.log10(v))
  const n = v / pow
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10
  return step * pow
}

function shortLabel(date: string, bucket: string) {
  const d = new Date(`${date}T00:00:00`)
  if (bucket === 'month') return d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/**
 * Time-series chart: the first series is an area, the rest are lines on the same x axis
 * (each normalised to its own max so revenue and counts can share a frame).
 */
export function TrendChart({ data, series, bucket = 'day', height = 220, summary }: { data: Point[]; series: SeriesDef[]; bucket?: string; height?: number; summary: string }) {
  const gid = useId().replace(/:/g, '')
  const wrap = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const W = 720
  const H = height
  const pad = { t: 12, r: 8, b: 26, l: 8 }
  const iw = W - pad.l - pad.r
  const ih = H - pad.t - pad.b

  const maxes = useMemo(() => series.map((s) => niceMax(Math.max(0, ...data.map((d) => Number(d[s.key]) || 0)))), [data, series])
  const x = (i: number) => pad.l + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw)
  const y = (v: number, si: number) => pad.t + ih - (v / maxes[si]) * ih

  const paths = series.map((s, si) => data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(Number(d[s.key]) || 0, si).toFixed(1)}`).join(''))
  const area = data.length ? `${paths[0]}L${x(data.length - 1).toFixed(1)},${pad.t + ih}L${x(0).toFixed(1)},${pad.t + ih}Z` : ''

  const ticks = Math.min(6, data.length)
  const tickIdx = Array.from({ length: ticks }, (_, i) => Math.round((i / Math.max(1, ticks - 1)) * (data.length - 1)))
  const empty = data.every((d) => series.every((s) => !Number(d[s.key])))

  const onMove = (e: React.PointerEvent) => {
    const rect = wrap.current?.getBoundingClientRect()
    if (!rect || !data.length) return
    const rx = ((e.clientX - rect.left) / rect.width) * W
    const i = Math.round(((rx - pad.l) / iw) * (data.length - 1))
    setHover(Math.max(0, Math.min(data.length - 1, i)))
  }

  const h = hover !== null ? data[hover] : null

  return (
    <figure className="a-chart">
      <div className="a-chart__legend" aria-hidden>
        {series.map((s) => (
          <span key={s.key}>
            <i style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <div ref={wrap} className="a-chart__frame" onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={summary}>
          <defs>
            <linearGradient id={`g${gid}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={series[0]?.color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={series[0]?.color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <line key={f} x1={pad.l} x2={W - pad.r} y1={pad.t + ih * f} y2={pad.t + ih * f} className="a-chart__grid" />
          ))}
          {area && <path d={area} fill={`url(#g${gid})`} />}
          {paths.map((d, i) => (
            <path key={series[i].key} d={d} fill="none" stroke={series[i].color} strokeWidth={i === 0 ? 2 : 1.5} strokeDasharray={i === 0 ? undefined : '4 3'} vectorEffect="non-scaling-stroke" />
          ))}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} className="a-chart__cursor" />}
          {hover !== null &&
            series.map((s, si) => <circle key={s.key} cx={x(hover)} cy={y(Number(data[hover][s.key]) || 0, si)} r="3.5" fill="#fff" stroke={s.color} strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
        </svg>
        <div className="a-chart__axis" aria-hidden>
          {tickIdx.map((i) => (
            <span key={i} style={{ left: `${(x(i) / W) * 100}%` }}>
              {data[i] ? shortLabel(data[i].date, bucket) : ''}
            </span>
          ))}
        </div>
        {h && (
          <div className="a-chart__tip" style={{ left: `${(x(hover!) / W) * 100}%` }} aria-hidden>
            <strong>{shortLabel(h.date, bucket)}{bucket === 'week' ? ' (week)' : ''}</strong>
            {series.map((s) => (
              <span key={s.key}>
                <i style={{ background: s.color }} />
                {s.label} <b>{s.format(Number(h[s.key]) || 0)}</b>
              </span>
            ))}
          </div>
        )}
        {empty && <p className="a-chart__empty">No activity in this period</p>}
      </div>
      <table className="a-sr">
        <caption>{summary}</caption>
        <thead>
          <tr>
            <th>Date</th>
            {series.map((s) => (
              <th key={s.key}>{s.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.date}>
              <td>{d.date}</td>
              {series.map((s) => (
                <td key={s.key}>{s.format(Number(d[s.key]) || 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

/** Horizontal ranked bars: top designs, gateways, folders. */
export function BarList({ items, format = String, empty = 'Nothing to show yet' }: { items: { label: ReactNode; value: number; hint?: ReactNode; key: string | number }[]; format?: (v: number) => string; empty?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  if (!items.length) return <p className="a-muted a-pad">{empty}</p>
  return (
    <ul className="a-barlist">
      {items.map((item) => (
        <li key={item.key}>
          <div className="a-barlist__row">
            <span className="a-barlist__label">{item.label}</span>
            <span className="a-barlist__value">{format(item.value)}</span>
          </div>
          <span className="a-barlist__track" aria-hidden>
            <span style={{ width: `${Math.max(2, (item.value / max) * 100)}%` }} />
          </span>
          {item.hint && <small>{item.hint}</small>}
        </li>
      ))}
    </ul>
  )
}

/** Single stacked bar showing a distribution (order statuses, media kinds). */
export function Distribution({ items, total, format = String }: { items: { key: string; label: string; value: number; color: string }[]; total?: number; format?: (v: number) => string }) {
  const sum = total ?? items.reduce((s, i) => s + i.value, 0)
  if (!sum) return <p className="a-muted a-pad">Nothing to show yet</p>
  return (
    <div className="a-dist">
      <div className="a-dist__bar" role="img" aria-label={items.map((i) => `${i.label}: ${format(i.value)}`).join(', ')}>
        {items
          .filter((i) => i.value > 0)
          .map((i) => (
            <span key={i.key} style={{ flexGrow: i.value, background: i.color }} title={`${i.label}: ${format(i.value)}`} />
          ))}
      </div>
      <ul className="a-dist__legend">
        {items.map((i) => (
          <li key={i.key}>
            <i style={{ background: i.color }} />
            <span>{i.label}</span>
            <b>{format(i.value)}</b>
            <small>{Math.round((i.value / sum) * 100)}%</small>
          </li>
        ))}
      </ul>
    </div>
  )
}

export const CHART = {
  burgundy: '#4a0e1f',
  gold: '#b08a45',
  ok: '#2f6b45',
  wait: '#b7791f',
  bad: '#a33a2c',
  muted: '#a79e96',
  ink: '#1f1714',
  info: '#3b5b7a',
}
