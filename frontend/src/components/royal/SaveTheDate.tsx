import { useEffect, useMemo, useState } from 'react'

function HeartCountdown({ target }: { target: string }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const diff = Math.max(0, new Date(target).getTime() - now)
  const parts = [
    { label: 'Days', value: Math.floor(diff / 86400000) },
    { label: 'Hours', value: Math.floor((diff % 86400000) / 3600000) },
    { label: 'Minutes', value: Math.floor((diff % 3600000) / 60000) },
    { label: 'Seconds', value: Math.floor((diff % 60000) / 1000) },
  ]

  return (
    <div className="royal-hearts">
      {parts.map((p) => (
        <div key={p.label} className="royal-hearts__cell">
          <img src="/invitation/royal/Heart-Gold.png" alt="" aria-hidden />
          <div>
            <strong>{String(p.value).padStart(2, '0')}</strong>
            <span>{p.label}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

function buildCalendar(dateStr: string) {
  const d = new Date(dateStr)
  const year = d.getFullYear()
  const month = d.getMonth()
  const first = new Date(year, month, 1)
  const startPad = first.getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(startPad).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  return {
    title: d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }).toUpperCase(),
    day: d.getDate(),
    cells,
  }
}

export function SaveTheDate({
  weddingDate,
  venueLine,
  quote,
}: {
  weddingDate: string
  venueLine?: string
  quote?: string
}) {
  const [opened, setOpened] = useState(false)
  const cal = useMemo(() => buildCalendar(weddingDate), [weddingDate])

  return (
    <section className="royal-save invite-section">
      <img className="royal-save__fountain" src="/invitation/royal/Tiered-Fountain.webp" alt="" aria-hidden />
      {quote && <p className="royal-save__quote">“{quote}”</p>}

      <div className="royal-floral-divider" aria-hidden>
        <img src="/invitation/royal/Watercolor_Pink_Floral_Garland_Divider-removebg-preview.png" alt="" />
        <img className="royal-hang-lamp royal-hang-lamp--left" src="/invitation/royal/lamp.webp" alt="" />
        <img className="royal-hang-lamp royal-hang-lamp--right" src="/invitation/royal/lamp.webp" alt="" />
      </div>

      <p className="eyebrow royal-script">A Little Surprise</p>
      <h2>Save The Date</h2>
      <p className="lead">{opened ? 'The start of a beautiful journey…' : 'Tap the envelope to open it.'}</p>

      {!opened ? (
        <button type="button" className="royal-envelope" onClick={() => setOpened(true)}>
          <span className="royal-envelope__face">
            <span className="royal-envelope__bow" />
            <img className="royal-envelope__seal" src="/invitation/royal/heart-seal.webp" alt="" />
            <em>The Big Day</em>
          </span>
        </button>
      ) : (
        <div className="royal-calendar glass-card">
          <h3>
            {String(cal.day).padStart(2, '0')}{' '}
            {new Date(weddingDate).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }).toUpperCase()}
          </h3>
          <div className="royal-calendar__grid">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => (
              <span key={d} className="royal-calendar__dow">
                {d}
              </span>
            ))}
            {cal.cells.map((day, i) => (
              <span key={i} className={day === cal.day ? 'is-wedding' : ''}>
                {day === cal.day ? <img src="/invitation/royal/Heart-Gold.png" alt="" aria-hidden /> : null}
                {day ?? ''}
              </span>
            ))}
          </div>
        </div>
      )}

      <FloralCornersLocal />
      <HeartCountdown target={weddingDate} />
      {venueLine && <p className="royal-save__venue">{venueLine}</p>}
    </section>
  )
}

function FloralCornersLocal() {
  return (
    <>
      <img
        className="royal-floral-corner royal-floral-corner--bl"
        src="/invitation/royal/Watercolor-Pink-Floral-Corner-Garland.webp"
        alt=""
        aria-hidden
      />
      <img
        className="royal-floral-corner royal-floral-corner--br"
        src="/invitation/royal/Watercolor-Pink-Floral-Corner-Garland.webp"
        alt=""
        aria-hidden
      />
    </>
  )
}
