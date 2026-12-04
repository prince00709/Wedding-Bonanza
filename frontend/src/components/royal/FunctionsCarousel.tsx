import { useMemo, useState } from 'react'
import type { WeddingEvent } from '../../types/invitation'

const EVENT_ART_LIST = [
  '/invitation/royal/event-haldi.webp',
  '/invitation/royal/event-mehndi.webp',
  '/invitation/royal/event-sangeet.webp',
  '/invitation/royal/event-wedding.webp',
  '/invitation/royal/event-reception.webp',
  '/invitation/royal/event-custom.webp',
]

const EVENT_ART: Record<string, string> = {
  haldi: EVENT_ART_LIST[0],
  mehndi: EVENT_ART_LIST[1],
  mehendi: EVENT_ART_LIST[1],
  sangeet: EVENT_ART_LIST[2],
  ceremony: EVENT_ART_LIST[3],
  wedding: EVENT_ART_LIST[3],
  cocktail: EVENT_ART_LIST[5],
  reception: EVENT_ART_LIST[4],
  custom: EVENT_ART_LIST[5],
}

function artFor(title: string, index: number) {
  const key = title.toLowerCase()
  for (const [k, src] of Object.entries(EVENT_ART)) {
    if (key.includes(k)) return src
  }
  return EVENT_ART_LIST[index % EVENT_ART_LIST.length]
}

function shortDate(date?: string | null) {
  if (!date) return ''
  return new Date(date).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function timeLabel(t?: string | null) {
  if (!t) return ''
  const [h, m] = t.slice(0, 5).split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const hr = ((h + 11) % 12) + 1
  return `${hr}:${String(m).padStart(2, '0')} ${ampm}`
}

export function FunctionsCarousel({
  events,
  mapUrl,
}: {
  events: WeddingEvent[]
  mapUrl?: string | null
}) {
  const [index, setIndex] = useState(0)
  const list = useMemo(() => events, [events])
  if (!list.length) return null
  const event = list[index]
  const art = artFor(event.title, index)
  const directions = event.map_url || mapUrl

  return (
    <section className="royal-functions invite-section">
      <h2>Wedding Functions</h2>
      <div className="royal-functions__stage">
        <img className="royal-functions__art" src={art} alt="" />
        <div className="royal-functions__card">
          <h3>{event.title}</h3>
          <ul>
            {event.event_date && (
              <li>
                <span aria-hidden>📅</span> {shortDate(event.event_date)}
              </li>
            )}
            {event.start_time && (
              <li>
                <span aria-hidden>🕒</span> {timeLabel(event.start_time)}
                {event.end_time ? '' : ' onwards'}
              </li>
            )}
            {(event.venue_name || event.venue_address) && (
              <li>
                <span aria-hidden>📍</span> {event.venue_name || event.venue_address}
              </li>
            )}
          </ul>
          <div className="royal-functions__actions">
            {directions && (
              <a className="royal-btn royal-btn--solid" href={directions} target="_blank" rel="noreferrer">
                Get Directions
              </a>
            )}
            {event.event_date && (
              <a
                className="royal-btn royal-btn--ghost"
                href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(event.title)}&dates=${event.event_date.replace(/-/g, '')}/${event.event_date.replace(/-/g, '')}`}
                target="_blank"
                rel="noreferrer"
              >
                Add to Calendar
              </a>
            )}
          </div>
        </div>
      </div>
      <div className="royal-functions__nav" aria-label="Function pages">
        {list.map((e, i) => (
          <button
            key={e.id}
            type="button"
            className={i === index ? 'is-active' : ''}
            aria-label={e.title}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
      <div className="royal-functions__arrows">
        <button type="button" aria-label="Previous function" onClick={() => setIndex((i) => (i - 1 + list.length) % list.length)}>
          ‹
        </button>
        <button type="button" aria-label="Next function" onClick={() => setIndex((i) => (i + 1) % list.length)}>
          ›
        </button>
      </div>
    </section>
  )
}
