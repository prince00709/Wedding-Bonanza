import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { api, apiError } from '../../lib/api'
import {
  changeInvitationSlug,
  deleteInvitationRsvp,
  fetchInvitationHub,
  LIFECYCLE,
  setInvitationLive,
  shortDate,
  updateInvitationRsvp,
  type InvitationHub as Hub,
} from '../../lib/commerce'
import { usePageMeta } from '../../site/usePageMeta'
import { StatusPill } from './AccountDashboard'

const isTouch = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

function shareMessage(hub: Hub) {
  const who = hub.names || hub.title
  const when = hub.wedding_date ? ` on ${shortDate(hub.wedding_date)}` : ''
  return `You're invited to the wedding of ${who}${when}. Open your invitation: ${hub.url}`
}

function downloadCsv(hub: Hub) {
  const head = ['Name', 'Email', 'Phone', 'Attendance', 'Guests', 'Celebrations', 'Message', 'Received']
  const rows = hub.rsvps.map((r) => [r.guest_name, r.email, r.phone || '', r.attendance, String(r.guest_count), r.meal_preference || '', r.message || '', r.created_at])
  const csv = [head, ...rows].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = `rsvps-${hub.slug}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

function RsvpRow({
  invitationId,
  row,
  onChanged,
  onError,
}: {
  invitationId: number
  row: Hub['rsvps'][number]
  onChanged: () => Promise<void>
  onError: (text: string) => void
}) {
  const [attendance, setAttendance] = useState(row.attendance)
  const [guestCount, setGuestCount] = useState(row.guest_count || 1)
  const [busy, setBusy] = useState(false)
  const dirty = attendance !== row.attendance || Number(guestCount) !== Number(row.guest_count)

  useEffect(() => {
    setAttendance(row.attendance)
    setGuestCount(row.guest_count || 1)
  }, [row.attendance, row.guest_count])

  const save = async () => {
    setBusy(true)
    try {
      await updateInvitationRsvp(invitationId, row.id, { attendance, guest_count: Number(guestCount) || 1 })
      await onChanged()
    } catch (err) {
      onError(apiError(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!window.confirm(`Remove ${row.guest_name}'s reply?`)) return
    setBusy(true)
    try {
      await deleteInvitationRsvp(invitationId, row.id)
      await onChanged()
    } catch (err) {
      onError(apiError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="rsvp-manage">
      <div className="rsvp-manage__top">
        <strong>{row.guest_name}</strong>
        <span>{[row.email, row.phone].filter(Boolean).join(' · ')}</span>
      </div>
      {row.meal_preference && <small>Celebrations: {row.meal_preference}</small>}
      {row.message && <small>“{row.message}”</small>}
      <div className="rsvp-manage__fields">
        <label>
          Reply
          <select value={attendance} onChange={(e) => setAttendance(e.target.value)}>
            <option value="attending">Coming</option>
            <option value="maybe">Maybe</option>
            <option value="not_attending">Can&apos;t come</option>
          </select>
        </label>
        <label>
          Guests
          <input type="number" min={1} max={20} value={guestCount} onChange={(e) => setGuestCount(Number(e.target.value))} />
        </label>
        <button type="button" className="site-btn site-btn--line" disabled={!dirty || busy} onClick={() => void save()}>
          Save
        </button>
        <button type="button" className="site-btn site-btn--quiet" disabled={busy} onClick={() => void remove()}>
          Remove
        </button>
      </div>
    </li>
  )
}

export function InvitationHub() {
  const { id = '' } = useParams()
  const invitationId = Number(id)
  const [hub, setHub] = useState<Hub | null>(null)
  const [failed, setFailed] = useState(false)
  const [qr, setQr] = useState('')
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [slugError, setSlugError] = useState('')
  usePageMeta(hub ? `${hub.names || hub.title}` : 'Your invitation', undefined, { noindex: true })

  const load = useCallback(async () => {
    try {
      setHub(await fetchInvitationHub(invitationId))
    } catch {
      setFailed(true)
    }
  }, [invitationId])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!hub) return
    void QRCode.toDataURL(hub.url, { margin: 1, width: 480, color: { dark: '#22171a', light: '#f7f2ea' } }).then(setQr)
  }, [hub?.url]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(t)
  }, [toast])

  const maxViews = useMemo(() => Math.max(1, ...(hub?.views || []).map((v) => v.views)), [hub])
  const totalViews = useMemo(() => (hub?.views || []).reduce((n, v) => n + v.views, 0), [hub])

  if (failed) return <p className="notice notice--bad">We could not find that invitation in your account.</p>
  if (!hub) return <div className="skeleton" aria-busy="true" />

  const live = hub.lifecycle === 'live'
  const canPublish = ['provisioned', 'draft'].includes(hub.lifecycle)
  const blocked = ['archived', 'expired'].includes(hub.lifecycle)

  const lifecycle = async (action: 'publish' | 'pause' | 'resume') => {
    setBusy(true)
    try {
      const res = await setInvitationLive(invitationId, action)
      setToast({ ok: true, text: res.message })
      await load()
    } catch (err) {
      setToast({ ok: false, text: apiError(err) })
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(hub.url)
      setToast({ ok: true, text: 'Link copied.' })
    } catch {
      setToast({ ok: false, text: 'Copy failed. Select the link and copy it manually.' })
    }
  }

  const preview = async () => {
    const tab = window.open('about:blank', '_blank')
    try {
      const { data } = await api.post(`/account/invitations/${invitationId}/preview-token`)
      if (tab) tab.location.href = data.data.url
    } catch (err) {
      tab?.close()
      setToast({ ok: false, text: apiError(err) })
    }
  }

  const nativeShare = async () => {
    try {
      await navigator.share({ title: hub.names || hub.title, text: shareMessage(hub), url: hub.url })
    } catch {
      /* the share sheet was dismissed */
    }
  }

  const messenger = async () => {
    if (isTouch()) {
      window.location.href = `fb-messenger://share/?link=${encodeURIComponent(hub.url)}`
      return
    }
    await navigator.clipboard?.writeText(hub.url).catch(() => undefined)
    window.open('https://www.messenger.com/', '_blank', 'noopener')
    setToast({ ok: true, text: 'Link copied. Paste it into any Messenger chat.' })
  }

  const saveSlug = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const slug = String(new FormData(e.currentTarget).get('slug') || '').trim()
    setSlugError('')
    try {
      const res = await changeInvitationSlug(invitationId, slug)
      setToast({ ok: true, text: res.message })
      await load()
    } catch (err) {
      setSlugError(apiError(err))
    }
  }

  return (
    <>
      <Link to="/account" className="pt-back">
        ← All invitations
      </Link>

      {toast && (
        <p className={`notice ${toast.ok ? 'notice--ok' : 'notice--bad'}`} role={toast.ok ? 'status' : 'alert'}>
          {toast.text}
        </p>
      )}

      <div className="pt-grid">
        <div>
          <section className="glass">
            <div className="glass__head">
              <div>
                <StatusPill map={LIFECYCLE} value={hub.lifecycle} />
                <h2 style={{ marginTop: '0.8rem', fontSize: 'clamp(1.9rem, 3.4vw, 2.6rem)' }}>{hub.names || hub.title}</h2>
                <p style={{ marginTop: '0.35rem' }}>
                  {hub.design?.name} · {hub.wedding_date ? shortDate(hub.wedding_date) : 'Add your wedding date in the studio'}
                </p>
              </div>
            </div>

            {canPublish && (
              <ol className="steps" style={{ marginBottom: '1.5rem' }}>
                <li>
                  <span>
                    <strong>Make it yours.</strong> Add your names, date, events and photos in the studio.
                  </span>
                </li>
                <li>
                  <span>
                    <strong>Preview</strong> it the way guests will see it, on a phone and on a laptop.
                  </span>
                </li>
                <li>
                  <span>
                    <strong>Publish</strong>, then send your link on WhatsApp or Messenger.
                  </span>
                </li>
              </ol>
            )}

            <div className="form-actions" style={{ marginTop: 0 }}>
              <Link to={`/account/invitations/${hub.id}/studio`} className="site-btn site-btn--gold site-btn--lg" data-magnetic>
                Customise in the studio
              </Link>
              <button type="button" className="site-btn site-btn--line" onClick={() => void preview()}>
                Preview
              </button>
              {canPublish && (
                <button
                  type="button"
                  className="site-btn site-btn--line"
                  aria-busy={busy}
                  disabled={!hub.email_verified}
                  onClick={() => void lifecycle('publish')}
                >
                  Publish
                </button>
              )}
              {live && (
                <button type="button" className="site-btn site-btn--quiet" aria-busy={busy} onClick={() => void lifecycle('pause')}>
                  Pause
                </button>
              )}
              {hub.lifecycle === 'paused' && (
                <button type="button" className="site-btn site-btn--line" aria-busy={busy} onClick={() => void lifecycle('resume')}>
                  Go live again
                </button>
              )}
            </div>
            {canPublish && !hub.email_verified && (
              <p className="form-error" style={{ color: 'var(--muted)' }}>
                Confirm your email first. The banner at the top of the page can resend the link.
              </p>
            )}
            {live && hub.expires_at && (
              <p style={{ marginTop: '1rem', color: 'var(--muted)', fontSize: '0.86rem' }}>
                Live until {shortDate(hub.expires_at)}. Edits you save in the studio go live when you publish again.
              </p>
            )}
            {blocked && (
              <p className="notice notice--bad" style={{ marginTop: '1rem' }}>
                This invitation is {LIFECYCLE[hub.lifecycle]?.label.toLowerCase()}. Contact us if you need it back.
              </p>
            )}
          </section>

          <section className="glass" aria-labelledby="share-h">
            <div className="glass__head">
              <h2 id="share-h">Share your invitation</h2>
              <p>{live ? 'Guests open it on any phone. No app needed.' : 'Your link works for guests once it is published.'}</p>
            </div>
            <div className="share-link">
              <code title={hub.url}>{hub.url.replace(/^https?:\/\//, '')}</code>
              <button type="button" className="site-btn site-btn--gold" onClick={() => void copy()}>
                Copy link
              </button>
            </div>
            <div className="share-row">
              <a
                className="share-btn share-btn--wa"
                href={`https://wa.me/?text=${encodeURIComponent(shareMessage(hub))}`}
                target="_blank"
                rel="noreferrer"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.1.1.6-.1 1.2Z" />
                </svg>
                WhatsApp
              </a>
              <button type="button" className="share-btn share-btn--ms" onClick={() => void messenger()}>
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2C6.4 2 2 6.1 2 11.6c0 2.9 1.2 5.4 3.1 7.1V22l2.9-1.6c1.2.3 2.5.5 4 .5 5.6 0 10-4.1 10-9.5S17.6 2 12 2Zm1 12.8-2.5-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7-5.5 5.8Z" />
                </svg>
                Messenger
              </button>
              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <button type="button" className="share-btn" onClick={() => void nativeShare()}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
                  </svg>
                  More…
                </button>
              )}
            </div>
            {qr && (
              <div className="qr">
                <img src={qr} alt={`QR code for ${hub.url}`} />
                <p>
                  Print it on a card or show it at the venue. Guests scan it to open the invitation.
                  <br />
                  <a href={qr} download={`invitation-${hub.slug}-qr.png`} className="text-link" style={{ marginTop: '0.6rem' }}>
                    Download QR code
                  </a>
                </p>
              </div>
            )}
          </section>

          <section className="glass" aria-labelledby="rsvp-h">
            <div className="glass__head">
              <h2 id="rsvp-h">RSVPs</h2>
              {hub.rsvps.length > 0 && (
                <button type="button" className="site-btn site-btn--quiet" onClick={() => downloadCsv(hub)}>
                  Download CSV
                </button>
              )}
            </div>
            <div className="stat-row">
              <div className="stat">
                <strong>{hub.rsvp_summary.attending}</strong>
                <span>Guests coming</span>
              </div>
              <div className="stat">
                <strong>{hub.rsvp_summary.total}</strong>
                <span>Replies</span>
              </div>
              <div className="stat">
                <strong>{hub.rsvp_summary.maybe}</strong>
                <span>Maybe</span>
              </div>
              <div className="stat">
                <strong>{hub.rsvp_summary.not_attending}</strong>
                <span>Can't come</span>
              </div>
            </div>
            {hub.rsvps.length ? (
              <ul className="rsvp-list">
                {hub.rsvps.map((r) => (
                  <RsvpRow
                    key={r.id}
                    invitationId={invitationId}
                    row={r}
                    onChanged={load}
                    onError={(text) => setToast({ ok: false, text })}
                  />
                ))}
              </ul>
            ) : (
              <p style={{ marginTop: '1.25rem', color: 'var(--muted)', fontSize: '0.9rem' }}>Replies appear here as guests respond.</p>
            )}
          </section>
        </div>

        <aside>
          <section className="glass">
            <div className="glass__head">
              <h2>Visits</h2>
              <p>Last 14 days</p>
            </div>
            <div className="stat">
              <strong>{totalViews}</strong>
              <span>Times opened</span>
            </div>
            <div className="spark" aria-hidden="true">
              {Array.from({ length: 14 }, (_, i) => {
                const day = new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10)
                const v = hub.views.find((x) => String(x.day).slice(0, 10) === day)?.views || 0
                return <i key={day} style={{ height: `${Math.max(4, (v / maxViews) * 100)}%`, opacity: v ? 0.9 : 0.25 }} />
              })}
            </div>
          </section>

          <form className="glass" onSubmit={saveSlug}>
            <div className="glass__head">
              <h2>Your link</h2>
            </div>
            <label className="field">
              Address
              <input name="slug" defaultValue={hub.slug} key={hub.slug} maxLength={80} pattern="[a-zA-Z0-9-]+" aria-invalid={!!slugError} />
              <small>
                Letters, numbers and dashes. {hub.slug_changes_left} change{hub.slug_changes_left === 1 ? '' : 's'} left.
                {hub.suggested_slug && hub.suggested_slug !== hub.slug && <> Suggestion: {hub.suggested_slug}</>}
              </small>
            </label>
            {slugError && (
              <p className="form-error" role="alert">
                {slugError}
              </p>
            )}
            <div className="form-actions">
              <button className="site-btn site-btn--line" disabled={hub.slug_changes_left < 1}>
                Save link
              </button>
            </div>
            {hub.old_links.length > 0 && (
              <p style={{ marginTop: '1rem', color: 'var(--muted)', fontSize: '0.82rem', lineHeight: 1.5 }}>
                Old links still forward here: {hub.old_links.join(', ')}
              </p>
            )}
          </form>
        </aside>
      </div>
    </>
  )
}
