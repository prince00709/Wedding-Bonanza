import { useEffect, useMemo, useState } from 'react'
import { submitRsvp } from '../../lib/api'
import { useInvitationStore } from '../../store/invitationStore'
import { ensureGsap, prefersReducedMotion, EASE } from '../../site/motion'
import type { SectionInstance } from '../../themes/types'
import { FloralTop, SectionLanterns, SkyLanterns } from '../royal/RoyalDecor'
import { SaveTheDate } from '../royal/SaveTheDate'
import { PhotoMemories } from '../royal/PhotoMemories'
import { PhotoCarousel } from '../royal/PhotoCarousel'
import { FunctionsCarousel } from '../royal/FunctionsCarousel'
import { stepList } from '../royal/usePinnedSteps'

const FALLBACK_GALLERY = [1, 2, 3, 4, 5, 6].map((n) => ({
  id: `fallback-${n}`,
  src: `/invitation/royal/gallery-${n}.webp`,
  srcSet: `/invitation/royal/gallery-${n}.webp 1x`,
  alt: `Memory ${n}`,
}))

function sectionEnabled(sections: SectionInstance[] | undefined, type: string, fallback = true) {
  if (!sections?.length) return fallback
  const hit = sections.find((s) => s.theme_section_type === type)
  return hit ? hit.enabled : fallback
}

export function ScrollSections({
  slug,
  sections,
  variant = 'royal',
  onReplay,
}: {
  slug: string
  sections?: SectionInstance[]
  variant?: 'royal' | 'garden' | 'minimal'
  onReplay?: () => void
}) {
  const invitation = useInvitationStore((s) => s.invitation)
  const [rsvpStatus, setRsvpStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [attendance, setAttendance] = useState<'attending' | 'not_attending'>('attending')
  const [selectedEvents, setSelectedEvents] = useState<string[]>(['All Events'])
  const [form, setForm] = useState({
    guest_name: '',
    email: '',
    phone: '',
    guest_count: 1,
    message: '',
  })

  const venue = invitation?.venues?.[0]
  const couple = invitation?.couple
  const family = invitation?.family || []
  const groomParents = family.filter((f) => f.side === 'groom')
  const brideParents = family.filter((f) => f.side === 'bride')

  const assetUrl = useMemo(() => {
    return (path?: string | null) => {
      if (!path) return ''
      if (path.startsWith('http')) return path
      return `http://127.0.0.1:8000/storage/${path.replace(/^\/?storage\//, '')}`
    }
  }, [])

  const galleryPhotos = useMemo(() => {
    const fromApi =
      invitation?.gallery?.map((g) => ({
        id: g.id,
        src: assetUrl(g.image_path),
        alt: g.title || g.caption || 'Gallery',
      })) || []
    return fromApi.length ? fromApi : FALLBACK_GALLERY
  }, [invitation?.gallery, assetUrl])

  const eventChoices = useMemo(() => {
    const titles = invitation?.events?.map((e) => e.title) || []
    return ['All Events', ...titles]
  }, [invitation?.events])

  const cinematic = variant === 'royal'
  const storyLong = (couple?.couple_story || '').trim().length >= 120
  const extraFamily = family.filter((f) => !/parent|father|mother/i.test(f.role || '')).length > 0 || family.length > 4
  const detailLines = (invitation?.events || []).flatMap((e) => {
    const bits = [e.dress_code, e.description].filter(Boolean) as string[]
    return bits.map((text) => ({ id: `${e.id}-${text.slice(0, 12)}`, title: e.title, text }))
  })

  useEffect(() => {
    const { gsap, ScrollTrigger } = ensureGsap()
    const reduced = prefersReducedMotion()
    const root = `.scroll-sections--${variant}`

    const ctx = gsap.context(() => {
      if (reduced || !cinematic) {
        gsap.utils.toArray<HTMLElement>(`${root} .invite-section`).forEach((section) => {
          gsap.fromTo(
            section,
            { opacity: 0.4, y: 28 },
            {
              opacity: 1,
              y: 0,
              duration: 0.75,
              ease: EASE.soft,
              scrollTrigger: { trigger: section, start: 'top 90%' },
            },
          )
        })
        return
      }

      // Meet — lead: tableau; support: copy; decoration: lanterns (no move)
      const meet = document.querySelector<HTMLElement>(`${root} .royal-meet`)
      if (meet) {
        const fountain = meet.querySelector('.royal-tableau__fountain')
        const people = meet.querySelectorAll('.royal-person')
        const frames = meet.querySelectorAll('.royal-arch-frame')
        gsap.fromTo(
          meet.querySelectorAll('.quote-text, .eyebrow, h2, .lead, .royal-hashtag'),
          { opacity: 0, y: 36 },
          {
            opacity: 1,
            y: 0,
            duration: 0.85,
            ease: EASE.out,
            stagger: 0.06,
            scrollTrigger: { trigger: meet, start: 'top 78%' },
          },
        )
        if (fountain) {
          gsap.fromTo(
            fountain,
            { y: 48, opacity: 0.55 },
            {
              y: 0,
              opacity: 1,
              ease: 'none',
              scrollTrigger: { trigger: meet, start: 'top 80%', end: 'bottom 40%', scrub: true },
            },
          )
        }
        gsap.fromTo(
          people,
          { y: 64, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 1,
            ease: EASE.out,
            stagger: 0.12,
            scrollTrigger: { trigger: meet.querySelector('.royal-tableau'), start: 'top 75%' },
          },
        )
        gsap.fromTo(
          frames,
          { clipPath: 'inset(12% 10% 12% 10% round 12px)', scale: 1.06 },
          {
            clipPath: 'inset(0% 0% 0% 0% round 12px)',
            scale: 1,
            duration: 1.15,
            ease: EASE.out,
            stagger: 0.14,
            scrollTrigger: { trigger: meet.querySelector('.royal-tableau'), start: 'top 70%' },
          },
        )
        gsap.utils.toArray<HTMLElement>(`${root} .royal-person--groom, ${root} .royal-person--bride`).forEach((el, i) => {
          gsap.to(el, {
            y: -10,
            duration: 2.8,
            ease: 'sine.inOut',
            yoyo: true,
            repeat: -1,
            delay: i * 1.1,
          })
        })
      }

      // Save the date — short pin + scale settle on the date lead
      const save = document.querySelector<HTMLElement>(`${root} .royal-save`)
      if (save) {
        const lead = save.querySelector('h2, .royal-hearts')
        gsap.fromTo(
          save.querySelectorAll('.eyebrow, h2, .lead, .royal-envelope, .royal-hearts, .royal-calendar'),
          { opacity: 0, y: 32 },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: EASE.out,
            stagger: 0.05,
            scrollTrigger: { trigger: save, start: 'top 80%' },
          },
        )
        if (lead) {
          gsap.fromTo(
            lead,
            { scale: 0.94 },
            {
              scale: 1,
              ease: 'none',
              scrollTrigger: { trigger: save, start: 'top 60%', end: 'top 20%', scrub: true },
            },
          )
        }
      }

      // Gallery copy rise (ring handles its own pin)
      const gallery = document.querySelector<HTMLElement>(`${root} .royal-gallery-section`)
      if (gallery) {
        gsap.fromTo(
          gallery.querySelectorAll('.eyebrow, h2, .lead'),
          { opacity: 0, y: 28 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: EASE.out,
            stagger: 0.045,
            // Start a little earlier so the copy is already in place when the section arrives.
            scrollTrigger: { trigger: gallery, start: 'top 94%' },
          },
        )
      }

      // Quiet rise for contacts / rsvp / closing
      gsap.utils.toArray<HTMLElement>(`${root} .royal-contacts, ${root} .royal-rsvp, ${root} .royal-closing`).forEach((section) => {
        gsap.fromTo(
          section.querySelectorAll('.eyebrow, h2, .lead, .royal-contacts__grid, .royal-rsvp__grid, .royal-closing__copy'),
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: EASE.out,
            stagger: 0.04,
            scrollTrigger: { trigger: section, start: 'top 85%' },
          },
        )
      })
    })

    const refresh = window.setTimeout(() => ScrollTrigger.refresh(), 350)
    return () => {
      window.clearTimeout(refresh)
      ctx.revert()
    }
  }, [invitation?.id, variant, cinematic])

  if (!invitation) return null

  const toggleEvent = (label: string) => {
    if (label === 'All Events') {
      setSelectedEvents(['All Events'])
      return
    }
    setSelectedEvents((prev) => {
      const withoutAll = prev.filter((p) => p !== 'All Events')
      if (withoutAll.includes(label)) {
        const next = withoutAll.filter((p) => p !== label)
        return next.length ? next : ['All Events']
      }
      return [...withoutAll, label]
    })
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setRsvpStatus('loading')
    try {
      await submitRsvp(slug, {
        ...form,
        attendance,
        meal_preference: selectedEvents.join(', '),
      })
      setRsvpStatus('success')
      setForm({ guest_name: '', email: '', phone: '', guest_count: 1, message: '' })
    } catch {
      setRsvpStatus('error')
    }
  }

  const mapEmbed =
    venue?.map_embed_url ||
    (venue?.latitude && venue?.longitude
      ? `https://www.openstreetmap.org/export/embed.html?bbox=${venue.longitude - 0.02}%2C${venue.latitude - 0.02}%2C${venue.longitude + 0.02}%2C${venue.latitude + 0.02}&layer=mapnik&marker=${venue.latitude}%2C${venue.longitude}`
      : 'https://www.openstreetmap.org/export/embed.html?bbox=70.89%2C26.90%2C70.93%2C26.93&layer=mapnik')

  const venueLine = venue
    ? [venue.name, venue.city].filter(Boolean).join(', ')
    : invitation.wedding_date
      ? undefined
      : undefined

  const snap = cinematic ? true : undefined
  const motionFull = !prefersReducedMotion()
  const photoSteps = stepList(galleryPhotos.length)

  return (
    <div className={`scroll-sections scroll-sections--${variant}${cinematic ? ' scroll-sections--cinematic' : ''}`}>
      {sectionEnabled(sections, 'meet_couple') && (
        <section className="invite-section royal-meet royal-meet--continue" data-chapter={cinematic ? 'meet' : undefined} {...(snap ? { 'data-snap': '' } : {})}>
          <div className="royal-seam royal-seam--no-garland" aria-hidden>
            <SectionLanterns />
          </div>
          <SkyLanterns count={6} />

          <p className="quote-text">
            {invitation.invitation_message ||
              'With immense joy, we invite you to celebrate this special occasion with us. Your presence, love, and blessings will make this celebration truly memorable. ❤️'}
          </p>

          {couple && (
            <>
              <p className="eyebrow royal-script">Getting to Know Us</p>
              <h2>Meet The Couple</h2>
              <div className="royal-rule" />
              <p className="lead">Two hearts, one beautiful journey together.</p>
              <p className="royal-hashtag">#ForeverTogether</p>

              <div className="royal-tableau">
                <img
                  className="royal-tableau__fountain"
                  src="/invitation/royal/Tiered-Fountain.webp"
                  alt=""
                  aria-hidden
                  decoding="async"
                />

                <article className="royal-person royal-person--groom">
                  <div className="royal-arch-frame">
                    <img className="royal-arch-frame__ornament" src="/invitation/royal/Gold-Floral-Arch.webp" alt="" aria-hidden />
                    <img
                      className="royal-arch-frame__photo"
                      src={assetUrl(couple.groom_photo) || '/invitation/royal/groom.png'}
                      alt={couple.groom_full_name}
                      decoding="async"
                    />
                  </div>
                  <div className="royal-person__copy">
                    <p className="meta">The Groom</p>
                    <h3>{couple.groom_full_name}</h3>
                    {groomParents.length > 0 && (
                      <p className="royal-parent-line">
                        Son of {groomParents.map((p) => p.name).join(' & ')}
                      </p>
                    )}
                    {couple.groom_bio && <p className="royal-bio">{couple.groom_bio}</p>}
                  </div>
                </article>

                <article className="royal-person royal-person--bride">
                  <div className="royal-arch-frame">
                    <img className="royal-arch-frame__ornament" src="/invitation/royal/Gold-Floral-Arch.webp" alt="" aria-hidden />
                    <img
                      className="royal-arch-frame__photo"
                      src={assetUrl(couple.bride_photo) || '/invitation/royal/bride.png'}
                      alt={couple.bride_full_name}
                      decoding="async"
                    />
                  </div>
                  <div className="royal-person__copy">
                    <p className="meta">The Bride</p>
                    <h3>{couple.bride_full_name}</h3>
                    {brideParents.length > 0 && (
                      <p className="royal-parent-line">
                        Daughter of {brideParents.map((p) => p.name).join(' & ')}
                      </p>
                    )}
                    {couple.bride_bio && <p className="royal-bio">{couple.bride_bio}</p>}
                  </div>
                </article>

                <p className="royal-tableau__quote">
                  “
                  {couple.couple_story ||
                    'A marriage is a sacred journey — tied with a sacred thread and a garland of jasmine.'}
                  ”
                </p>
              </div>

              {(invitation.wedding_date || venueLine || invitation.wedding_time) && (
                <p className="royal-story__meta">
                  {[
                    invitation.wedding_date &&
                      new Date(invitation.wedding_date).toLocaleDateString(undefined, {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      }),
                    invitation.wedding_time,
                    venueLine,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </>
          )}
        </section>
      )}

      {cinematic && storyLong && couple?.couple_story && (
        <section className="invite-section royal-story" data-chapter="story" {...(snap ? { 'data-snap': '' } : {})}>
          <p className="eyebrow royal-script">Our Story</p>
          <h2>How we found each other</h2>
          <div className="royal-rule" />
          <p className="royal-story__body">{couple.couple_story}</p>
        </section>
      )}

      {sectionEnabled(sections, 'save_the_date') && invitation.wedding_date && (
        <div data-chapter={cinematic ? 'date' : undefined} {...(snap ? { 'data-snap': '' } : {})}>
          <SaveTheDate
            weddingDate={invitation.wedding_date}
            venueLine={
              venue
                ? [venue.name, venue.address, venue.city].filter(Boolean).join(', ')
                : venueLine
            }
            quote={undefined}
          />
        </div>
      )}

      {sectionEnabled(sections, 'gallery') && (
        <section
          className={`invite-section royal-gallery-section${snap && motionFull && galleryPhotos.length > 1 ? ' royal-step-stage' : ''}`}
          data-chapter={cinematic ? 'photos' : undefined}
          {...(snap ? { 'data-snap': '', ...(photoSteps && motionFull ? { 'data-snap-steps': photoSteps } : {}) } : {})}
        >
          <FloralTop />
          <SectionLanterns />
          <SkyLanterns count={5} />
          <p className="eyebrow royal-script">Captured Moments</p>
          <h2>Photo Memories</h2>
          <p className="lead">Every smile, every laugh, every stolen glance — captured forever.</p>
          {cinematic ? <PhotoMemories photos={galleryPhotos} cinematic /> : <PhotoCarousel photos={galleryPhotos} />}
        </section>
      )}

      {sectionEnabled(sections, 'events') && invitation.events?.length > 0 && (
        <div className="royal-functions-wrap" data-chapter={cinematic ? 'events' : undefined}>
          <SkyLanterns count={7} />
          <FunctionsCarousel events={invitation.events} mapUrl={venue?.map_link} stepped={Boolean(snap && motionFull)} snap={Boolean(snap)} />
        </div>
      )}

      {cinematic && venue && (
        <section className="invite-section royal-venue" data-chapter="venue" {...(snap ? { 'data-snap': '' } : {})}>
          <p className="eyebrow royal-script">The Place</p>
          <h2>{venue.name}</h2>
          <div className="royal-rule" />
          <p className="lead">{[venue.address, venue.city].filter(Boolean).join(', ')}</p>
          {venue.image && <img className="royal-venue__photo" src={assetUrl(venue.image)} alt="" loading="lazy" decoding="async" />}
          <div className="royal-rsvp__map glass-card">
            <iframe title="Venue map" src={mapEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
          {venue.map_link && (
            <a className="royal-btn royal-btn--solid" href={venue.map_link} target="_blank" rel="noreferrer">
              Open in Maps
            </a>
          )}
        </section>
      )}

      {cinematic && detailLines.length > 0 && (
        <section className="invite-section royal-details" data-chapter="details" {...(snap ? { 'data-snap': '' } : {})}>
          <p className="eyebrow royal-script">Before you arrive</p>
          <h2>Wedding details</h2>
          <ul className="royal-details__list">
            {detailLines.map((line) => (
              <li key={line.id}>
                <strong>{line.title}</strong>
                <span>{line.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {cinematic && extraFamily && (
        <section className="invite-section royal-family" data-chapter="family" {...(snap ? { 'data-snap': '' } : {})}>
          <p className="eyebrow royal-script">With love</p>
          <h2>Family</h2>
          <ul className="royal-family__list">
            {family.map((f) => (
              <li key={f.id}>
                <strong>{f.name}</strong>
                <span>{f.role}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sectionEnabled(sections, 'contacts') && invitation.contacts?.length > 0 && (
        <section className="invite-section royal-contacts" data-chapter={cinematic ? 'contacts' : undefined} {...(snap ? { 'data-snap': '' } : {})}>
          <FloralTop />
          <p className="eyebrow royal-script">Here For You</p>
          <h2>Wedding Contacts</h2>
          <div className="royal-rule" />
          <p className="lead">Reach out anytime — we&apos;d love to help with travel, stay, or celebrations.</p>
          <div className="royal-contacts__grid">
            {invitation.contacts.map((c) => (
              <article key={c.id} className="royal-contact-card">
                <p className="meta">{c.label}</p>
                <h3>{c.name}</h3>
                {c.phone && (
                  <a href={`tel:${c.phone}`} className="royal-contact-card__link">
                    {c.phone}
                  </a>
                )}
                {c.whatsapp && (
                  <a
                    href={`https://wa.me/${c.whatsapp.replace(/\D/g, '')}`}
                    className="royal-contact-card__link"
                    target="_blank"
                    rel="noreferrer"
                  >
                    WhatsApp
                  </a>
                )}
                {c.email && (
                  <a href={`mailto:${c.email}`} className="royal-contact-card__link">
                    {c.email}
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {sectionEnabled(sections, 'rsvp') && (
        <section className="invite-section royal-rsvp" id="rsvp" data-chapter={cinematic ? 'rsvp' : undefined} {...(snap ? { 'data-snap': '' } : {})}>
          <FloralTop />
          <SectionLanterns />
          <p className="eyebrow royal-script">Kindly Respond</p>
          <h2>Will You Be Joining Us?</h2>
          <p className="lead">We would love to know if you&apos;ll be celebrating with us.</p>

          <div className={`royal-rsvp__grid${cinematic && venue ? ' royal-rsvp__grid--solo' : ''}`}>
            <form className="royal-rsvp__form glass-card" onSubmit={onSubmit}>
              <div className="royal-attendance">
                <button
                  type="button"
                  className={attendance === 'attending' ? 'is-active' : ''}
                  onClick={() => setAttendance('attending')}
                >
                  ✓ With joy, we will be there
                </button>
                <button
                  type="button"
                  className={attendance === 'not_attending' ? 'is-active is-no' : ''}
                  onClick={() => setAttendance('not_attending')}
                >
                  ✕ With regret, we cannot
                </button>
              </div>

              {eventChoices.length > 1 && (
                <fieldset className="royal-event-picks">
                  <legend>Which celebration(s) will you join?</legend>
                  <div>
                    {eventChoices.map((label) => (
                      <label key={label} className={selectedEvents.includes(label) ? 'is-on' : ''}>
                        <input
                          type="checkbox"
                          checked={selectedEvents.includes(label)}
                          onChange={() => toggleEvent(label)}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              <label>
                Your Name *
                <input
                  required
                  value={form.guest_name}
                  onChange={(e) => setForm({ ...form, guest_name: e.target.value })}
                />
              </label>
              <label>
                Email *
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </label>
              <label>
                Mobile Number (optional)
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </label>
              <label>
                Number of Guests *
                <div className="royal-stepper">
                  <button type="button" onClick={() => setForm((f) => ({ ...f, guest_count: Math.max(1, f.guest_count - 1) }))}>
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={form.guest_count}
                    onChange={(e) => setForm({ ...form, guest_count: Number(e.target.value) })}
                  />
                  <button type="button" onClick={() => setForm((f) => ({ ...f, guest_count: Math.min(20, f.guest_count + 1) }))}>
                    +
                  </button>
                </div>
              </label>
              <label className="full">
                Message
                <textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
              </label>
              <button className="royal-btn royal-btn--solid royal-btn--wide" type="submit" disabled={rsvpStatus === 'loading'}>
                {rsvpStatus === 'loading' ? 'Sending…' : 'Send RSVP'}
              </button>
              {rsvpStatus === 'success' && <p className="success">Thank you — your RSVP has been received.</p>}
              {rsvpStatus === 'error' && <p className="error">Something went wrong. Please try again.</p>}
            </form>

            {!(cinematic && venue) && (
              <div className="royal-rsvp__map glass-card">
                <iframe title="Venue map" src={mapEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              </div>
            )}
          </div>
        </section>
      )}

      {sectionEnabled(sections, 'closing') && (
        <section className={`invite-section royal-closing${cinematic ? ' royal-closing--film' : ''}`} data-chapter={cinematic ? 'close' : undefined} {...(snap ? { 'data-snap': '' } : {})}>
          <div
            className="royal-closing__scene"
            style={{ backgroundImage: `url(/invitation/royal/Sunset-Terrace.webp)` }}
            aria-hidden
          >
            <img
              className="royal-closing__side"
              src="/invitation/royal/Romantic-Palace-Terrace-by-the-Lake.webp"
              alt=""
            />
            <div className="royal-closing__veil" />
          </div>
          <div className="royal-closing__copy">
            <p className="royal-closing__quote">
              {invitation.closing_message || 'Two souls, one heart, one beautiful journey.'}
            </p>
            {couple && (
              <h2>
                {couple.groom_first_name || couple.groom_full_name.split(' ')[0]} &{' '}
                {couple.bride_first_name || couple.bride_full_name.split(' ')[0]}
              </h2>
            )}
            <div className="royal-rule royal-rule--gold" />
            <p className="lead">Thank You for Being Part of Our Celebration</p>
            {invitation.wedding_date && (
              <p className="meta">
                {new Date(invitation.wedding_date).toLocaleDateString(undefined, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
                {venueLine ? ` · ${venueLine}` : ''}
              </p>
            )}
            {onReplay && (
              <button type="button" className="royal-btn royal-btn--ghost royal-replay" onClick={onReplay}>
                Replay invitation
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
