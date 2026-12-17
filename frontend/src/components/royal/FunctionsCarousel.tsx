import { useRef, useState } from 'react'
import type { WeddingEvent } from '../../types/invitation'
import { scrollToPinnedStep, stepList, usePinnedSteps } from './usePinnedSteps'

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
  stepped = false,
  snap = false,
}: {
  events: WeddingEvent[]
  mapUrl?: string | null
  /** Each scroll shows the next function, then the page continues downward. */
  stepped?: boolean
  snap?: boolean
}) {
  const rootRef = useRef<HTMLElement>(null)
  const list = events
  const pinnedIndex = usePinnedSteps(rootRef, list.length, stepped && list.length > 1)
  const [manual, setManual] = useState(0)
  if (!list.length) return null
  const index = stepped ? pinnedIndex : manual
  const steps = stepped ? stepList(list.length) : undefined

  const go = (next: number) => {
    const i = (next + list.length) % list.length
    if (stepped && list.length > 1) scrollToPinnedStep(rootRef.current, i, list.length)
    else setManual(i)
  }

  return (
    <section
      ref={rootRef}
      className={`royal-functions invite-section${stepped && list.length > 1 ? ' royal-step-stage' : ''}`}
      {...(snap ? { 'data-snap': '', ...(steps ? { 'data-snap-steps': steps } : {}) } : {})}
    >
      <h2>Wedding Functions</h2>
      <div className="royal-functions__stage">
        {list.map((item, i) => {
          const on = i === index
          const itemArt = artFor(item.title, i)
          const itemDirections = item.map_url || mapUrl
          return (
            <div key={item.id} className={`royal-functions__pane${on ? ' is-on' : ''}`} aria-hidden={!on}>
              <img
                className="royal-functions__art"
                src={itemArt}
                alt=""
                onError={(e) => {
                  e.currentTarget.src = '/invitation/royal/gallery-1.webp'
                }}
              />
              <div className="royal-functions__card">
                <h3>{item.title}</h3>
                <ul>
                  {item.event_date && (
                    <li>
                      <span aria-hidden>📅</span> {shortDate(item.event_date)}
                    </li>
                  )}
                  {item.start_time && (
                    <li>
                      <span aria-hidden>🕒</span> {timeLabel(item.start_time)}
                      {item.end_time ? '' : ' onwards'}
                    </li>
                  )}
                  {(item.venue_name || item.venue_address) && (
                    <li>
                      <span aria-hidden>📍</span> {item.venue_name || item.venue_address}
                    </li>
                  )}
                </ul>
                <div className="royal-functions__actions">
                  {itemDirections && (
                    <a className="royal-btn royal-btn--solid" href={itemDirections} target="_blank" rel="noreferrer">
                      Get Directions
                    </a>
                  )}
                  {item.event_date && (
                    <a
                      className="royal-btn royal-btn--ghost"
                      href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(item.title)}&dates=${item.event_date.replace(/-/g, '')}/${item.event_date.replace(/-/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Add to Calendar
                    </a>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <div className="royal-functions__nav" aria-label="Function pages">
        {list.map((e, i) => (
          <button
            key={e.id}
            type="button"
            className={i === index ? 'is-active' : ''}
            aria-label={e.title}
            onClick={() => go(i)}
          />
        ))}
      </div>
      <div className="royal-functions__arrows">
        <button type="button" aria-label="Previous function" onClick={() => go(index - 1)}>
          ‹
        </button>
        <button type="button" aria-label="Next function" onClick={() => go(index + 1)}>
          ›
        </button>
      </div>
    </section>
  )
}
