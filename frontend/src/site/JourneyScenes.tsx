import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { InviteCardFront } from './InviteCard'
import type { SampleInvite } from './siteData'
import './journey-scenes.css'

interface SceneProps {
  active: boolean
  sample: SampleInvite
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"
        fill="currentColor"
      />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5l4.2 4.2L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** The ring box: tap it and the invitation card rises out. */
export function RingScene({ active, sample }: SceneProps) {
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    if (!active) setOpened(false)
  }, [active])

  return (
    <div className={`jscene jring${opened ? ' is-opened' : ''}`}>
      <img className="jscene__bg" src="/invitation/ring-bg-mobile.webp" alt="" decoding="async" />
      <div className="jring__glow" aria-hidden />
      <button
        type="button"
        className="jring__box"
        onClick={() => setOpened(true)}
        tabIndex={active && !opened ? 0 : -1}
        aria-label="Open the ring box"
      >
        <img src="/invitation/jewelry-box-cutout.png" alt="" decoding="async" />
      </button>
      <div className="jring__card" aria-hidden={!opened}>
        <InviteCardFront sample={sample} />
      </div>
      {opened ? (
        <p className="jscene__status" role="status">
          You are invited
        </p>
      ) : (
        <button type="button" className="jscene__cta" onClick={() => setOpened(true)} tabIndex={active ? 0 : -1}>
          <span className="jscene__cta-dot" aria-hidden />
          Tap to open
        </button>
      )}
    </div>
  )
}

/** The wedding call: drag the slider to answer. */
export function CallScene({ active, sample }: SceneProps) {
  const track = useRef<HTMLDivElement>(null)
  const [x, setX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [answered, setAnswered] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const startX = useRef(0)

  useEffect(() => {
    if (active) return
    setAnswered(false)
    setX(0)
    setSeconds(0)
  }, [active])

  useEffect(() => {
    if (!answered) return
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(id)
  }, [answered])

  const max = () => {
    const el = track.current
    if (!el) return 1
    const thumb = el.querySelector<HTMLElement>('.jcall__thumb')
    return Math.max(1, el.clientWidth - (thumb?.offsetWidth ?? 44) - 8)
  }

  const onDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (answered) return
    e.currentTarget.setPointerCapture(e.pointerId)
    startX.current = e.clientX - x
    setDragging(true)
  }
  const onMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragging) return
    setX(Math.min(max(), Math.max(0, e.clientX - startX.current)))
  }
  const onUp = () => {
    if (!dragging) return
    setDragging(false)
    if (x > max() * 0.72) {
      setX(max())
      setAnswered(true)
    } else {
      setX(0)
    }
  }
  const answer = () => {
    setX(max())
    setAnswered(true)
  }

  const time = `00:${String(seconds).padStart(2, '0')}`

  return (
    <div className={`jscene jcall${answered ? ' is-answered' : ''}`}>
      <img className="jscene__bg" src="/invitation/call-hero-mobile.webp" alt="" decoding="async" />
      <div className="jcall__shade" aria-hidden />
      <div className="jcall__head">
        <p className="jcall__over">{answered ? `Connected · ${time}` : 'Incoming wedding call'}</p>
        <p className="jcall__names">
          {sample.partnerA} &amp; {sample.partnerB}
        </p>
        <p className="jcall__sub">{answered ? 'Opening your invitation' : 'Wedding Bonanza'}</p>
      </div>
      <div ref={track} className="jcall__track">
        <span className="jcall__label" aria-hidden>
          {answered ? 'Answered' : 'Swipe to answer'}
        </span>
        <button
          type="button"
          className={`jcall__thumb${dragging ? ' is-dragging' : ''}`}
          style={{ transform: `translateX(${x}px)` }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
              e.preventDefault()
              answer()
            }
          }}
          tabIndex={active && !answered ? 0 : -1}
          aria-label="Answer the wedding call"
        >
          <PhoneIcon />
        </button>
      </div>
    </div>
  )
}

/** The palace terrace: the evening drifts past in layers. */
export function TerraceScene({ active, sample }: SceneProps) {
  return (
    <div className={`jscene jterrace${active ? ' is-live' : ''}`}>
      <img className="jscene__bg jterrace__sky" src="/invitation/royal/Wedding-Corridor.webp" alt="" decoding="async" />
      <img className="jterrace__lantern jterrace__lantern--a" src="/invitation/royal/fanush-lantern.png" alt="" />
      <img className="jterrace__lantern jterrace__lantern--b" src="/invitation/royal/fanush-lantern.png" alt="" />
      <img className="jterrace__couple" src="/invitation/couple-cutout.png" alt="" decoding="async" />
      <div className="jterrace__card">
        <p className="jterrace__over">Save the date</p>
        <p className="jterrace__names">
          {sample.partnerA} <span>&amp;</span> {sample.partnerB}
        </p>
        <p className="jterrace__date">{sample.dateLine}</p>
      </div>
    </div>
  )
}

/** The reply: a working RSVP card. */
export function RsvpScene({ active, sample }: SceneProps) {
  const [reply, setReply] = useState<'yes' | 'no' | null>(null)
  const [guests, setGuests] = useState(2)
  useEffect(() => {
    if (active) return
    setReply(null)
    setGuests(2)
  }, [active])
  const tab = active ? 0 : -1

  return (
    <div className={`jscene jrsvp${reply ? ` is-${reply}` : ''}`}>
      <img className="jscene__bg" src="/invitation/royal/Sunset-Terrace.webp" alt="" decoding="async" />
      <div className="jrsvp__card">
        {reply === null ? (
          <>
            <p className="jrsvp__over">Kindly reply</p>
            <p className="jrsvp__q">Will you join us?</p>
            <div className="jrsvp__guests">
              <button type="button" onClick={() => setGuests((g) => Math.max(1, g - 1))} tabIndex={tab} aria-label="Fewer guests">
                −
              </button>
              <span>
                {guests} {guests === 1 ? 'guest' : 'guests'}
              </span>
              <button type="button" onClick={() => setGuests((g) => Math.min(9, g + 1))} tabIndex={tab} aria-label="More guests">
                +
              </button>
            </div>
            <button type="button" className="jrsvp__yes" onClick={() => setReply('yes')} tabIndex={tab}>
              Joyfully accept
            </button>
            <button type="button" className="jrsvp__no" onClick={() => setReply('no')} tabIndex={tab}>
              Regretfully decline
            </button>
          </>
        ) : (
          <div className="jrsvp__done" role="status">
            <span className="jrsvp__check">
              <CheckIcon />
            </span>
            <p className="jrsvp__q">{reply === 'yes' ? 'See you there' : 'You will be missed'}</p>
            <p className="jrsvp__note">
              {reply === 'yes' ? `${guests} ${guests === 1 ? 'guest' : 'guests'} · ${sample.dateLine}` : 'Your reply reached the couple'}
            </p>
            <button type="button" className="jrsvp__again" onClick={() => setReply(null)} tabIndex={tab}>
              Change reply
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
