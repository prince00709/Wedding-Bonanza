import type { CSSProperties } from 'react'
import type { SampleInvite } from './siteData'
import './invite-card.css'

function cardVars(sample: SampleInvite): CSSProperties {
  return {
    ['--card-paper' as string]: sample.paper,
    ['--card-ink' as string]: sample.ink,
    ['--card-accent' as string]: sample.accent,
  }
}

export function InviteCardFront({ sample, priority = false }: { sample: SampleInvite; priority?: boolean }) {
  return (
    <div className="icard icard--front" style={cardVars(sample)}>
      <div className="icard__sheet">
        <div className="icard__frame" aria-hidden />
        <div className="icard__arch">
          <img
            src={sample.art}
            alt=""
            style={{ objectPosition: sample.artPosition }}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
          />
        </div>
        <p className="icard__kicker">Together with their families</p>
        <p className="icard__names">
          {sample.partnerA} <span>&amp;</span> {sample.partnerB}
        </p>
        <span className="icard__rule" aria-hidden />
        <p className="icard__date">{sample.dateLine}</p>
        <p className="icard__place">{sample.place}</p>
      </div>
    </div>
  )
}

export function InviteCardBack({ sample }: { sample: SampleInvite }) {
  return (
    <div className="icard icard--back" style={cardVars(sample)}>
      <div className="icard__sheet">
        <div className="icard__frame" aria-hidden />
        <p className="icard__monogram" aria-hidden>
          {sample.partnerA[0]}
          {sample.partnerB[0]}
        </p>
        <p className="icard__kicker">The celebrations</p>
        <ul className="icard__events">
          {sample.events.map((e) => (
            <li key={e.name}>
              <span>{e.name}</span>
              <em>{e.time}</em>
            </li>
          ))}
        </ul>
        <span className="icard__rule" aria-hidden />
        <p className="icard__place">{sample.place}</p>
        <p className="icard__rsvp">Kindly reply inside the invitation</p>
      </div>
    </div>
  )
}
