import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  createNested,
  deleteNested,
  fetchInvitationAdmin,
  fetchRsvps,
  updateCouple,
  updateInvitation,
  updateTheme,
} from '../../lib/api'

type Tab =
  | 'details'
  | 'couple'
  | 'family'
  | 'events'
  | 'venues'
  | 'gallery'
  | 'rsvps'
  | 'theme'
  | 'contacts'

export function InvitationEditorPage() {
  const { id = '' } = useParams()
  const invitationId = Number(id)
  const [tab, setTab] = useState<Tab>('details')
  const [invite, setInvite] = useState<any>(null)
  const [rsvps, setRsvps] = useState<any[]>([])
  const [message, setMessage] = useState('')

  const reload = async () => {
    const data = await fetchInvitationAdmin(invitationId)
    setInvite(data)
  }

  useEffect(() => {
    if (!invitationId) return
    void reload()
  }, [invitationId])

  useEffect(() => {
    if (tab === 'rsvps' && invitationId) {
      void fetchRsvps(invitationId).then(setRsvps)
    }
  }, [tab, invitationId])

  if (!invite) {
    return (
      <div className="admin-page">
        <p>Loading invitation…</p>
      </div>
    )
  }

  const saveDetails = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    await updateInvitation(invitationId, Object.fromEntries(fd.entries()))
    setMessage('Invitation details saved')
    await reload()
  }

  const saveCouple = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    await updateCouple(invitationId, Object.fromEntries(fd.entries()))
    setMessage('Couple details saved')
    await reload()
  }

  const saveTheme = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const payload = Object.fromEntries(fd.entries())
    await updateTheme(invitationId, {
      ...payload,
      enable_audio: fd.get('enable_audio') === 'on',
      particle_intensity: Number(fd.get('particle_intensity') || 0.6),
    })
    setMessage('Theme saved')
    await reload()
  }

  const addNested = async (
    resource: 'family' | 'events' | 'venues' | 'gallery' | 'contacts',
    e: FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    await createNested(invitationId, resource, Object.fromEntries(fd.entries()))
    e.currentTarget.reset()
    setMessage(`${resource} item added`)
    await reload()
  }

  const removeNested = async (
    resource: 'family' | 'events' | 'venues' | 'gallery' | 'contacts',
    itemId: number,
  ) => {
    await deleteNested(invitationId, resource, itemId)
    await reload()
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'details', label: 'Details' },
    { key: 'couple', label: 'Couple' },
    { key: 'family', label: 'Family' },
    { key: 'events', label: 'Events' },
    { key: 'venues', label: 'Venues' },
    { key: 'gallery', label: 'Gallery' },
    { key: 'rsvps', label: 'RSVPs' },
    { key: 'theme', label: 'Theme / Audio' },
    { key: 'contacts', label: 'Contacts' },
  ]

  return (
    <div className="admin-page">
      <header>
        <div>
          <Link to="/admin/invitations">← Invitations</Link>
          <h1>{invite.title}</h1>
          <p>
            Public link: <Link to={`/invite/${invite.slug}`}>/invite/{invite.slug}</Link>
          </p>
        </div>
      </header>

      <div className="tab-bar">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            className={tab === t.key ? 'active' : ''}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {message && <p className="success">{message}</p>}

      {tab === 'details' && (
        <form className="admin-form" onSubmit={saveDetails}>
          <label>
            Title
            <input name="title" defaultValue={invite.title} required />
          </label>
          <label>
            Slug
            <input name="slug" defaultValue={invite.slug} required />
          </label>
          <label>
            Status
            <select name="status" defaultValue={invite.status}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          <label>
            Wedding date
            <input type="date" name="wedding_date" defaultValue={invite.wedding_date?.slice?.(0, 10) || invite.wedding_date || ''} />
          </label>
          <label>
            Wedding time
            <input type="time" name="wedding_time" defaultValue={invite.wedding_time?.slice?.(0, 5) || ''} />
          </label>
          <label className="full">
            Invitation message
            <textarea name="invitation_message" rows={4} defaultValue={invite.invitation_message || ''} />
          </label>
          <label className="full">
            Closing message
            <textarea name="closing_message" rows={3} defaultValue={invite.closing_message || ''} />
          </label>
          <label>
            Music URL
            <input name="music_url" defaultValue={invite.music_url || ''} />
          </label>
          <label>
            Primary color
            <input name="primary_color" defaultValue={invite.primary_color} />
          </label>
          <label>
            Accent color
            <input name="accent_color" defaultValue={invite.accent_color} />
          </label>
          <button className="gold-btn">Save details</button>
        </form>
      )}

      {tab === 'couple' && (
        <form className="admin-form" onSubmit={saveCouple}>
          <label>
            Bride full name
            <input name="bride_full_name" defaultValue={invite.couple?.bride_full_name || ''} required />
          </label>
          <label>
            Groom full name
            <input name="groom_full_name" defaultValue={invite.couple?.groom_full_name || ''} required />
          </label>
          <label>
            Bride bio
            <textarea name="bride_bio" rows={3} defaultValue={invite.couple?.bride_bio || ''} />
          </label>
          <label>
            Groom bio
            <textarea name="groom_bio" rows={3} defaultValue={invite.couple?.groom_bio || ''} />
          </label>
          <label className="full">
            Couple story
            <textarea name="couple_story" rows={4} defaultValue={invite.couple?.couple_story || ''} />
          </label>
          <button className="gold-btn">Save couple</button>
        </form>
      )}

      {tab === 'family' && (
        <div className="editor-stack">
          <form className="admin-form" onSubmit={(e) => void addNested('family', e)}>
            <label>
              Side
              <select name="side" defaultValue="bride">
                <option value="bride">Bride</option>
                <option value="groom">Groom</option>
              </select>
            </label>
            <label>
              Role
              <input name="role" required />
            </label>
            <label>
              Name
              <input name="name" required />
            </label>
            <label className="full">
              Description
              <input name="description" />
            </label>
            <button className="gold-btn">Add family member</button>
          </form>
          <div className="table-list">
            {invite.family?.map((f: any) => (
              <article key={f.id}>
                <div>
                  <h3>{f.name}</h3>
                  <p>
                    {f.side} · {f.role}
                  </p>
                </div>
                <button type="button" onClick={() => void removeNested('family', f.id)}>
                  Remove
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'events' && (
        <div className="editor-stack">
          <form className="admin-form" onSubmit={(e) => void addNested('events', e)}>
            <label>
              Title
              <input name="title" required />
            </label>
            <label>
              Date
              <input type="date" name="event_date" />
            </label>
            <label>
              Start
              <input type="time" name="start_time" />
            </label>
            <label>
              Venue
              <input name="venue_name" />
            </label>
            <label className="full">
              Description
              <textarea name="description" rows={2} />
            </label>
            <button className="gold-btn">Add event</button>
          </form>
          <div className="table-list">
            {invite.events?.map((ev: any) => (
              <article key={ev.id}>
                <div>
                  <h3>{ev.title}</h3>
                  <p>{ev.venue_name}</p>
                </div>
                <button type="button" onClick={() => void removeNested('events', ev.id)}>
                  Remove
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'venues' && (
        <div className="editor-stack">
          <form className="admin-form" onSubmit={(e) => void addNested('venues', e)}>
            <label>
              Name
              <input name="name" required />
            </label>
            <label>
              Address
              <input name="address" />
            </label>
            <label>
              City
              <input name="city" />
            </label>
            <label>
              Map link
              <input name="map_link" />
            </label>
            <label className="full">
              Description
              <textarea name="description" rows={2} />
            </label>
            <button className="gold-btn">Add venue</button>
          </form>
          <div className="table-list">
            {invite.venues?.map((v: any) => (
              <article key={v.id}>
                <div>
                  <h3>{v.name}</h3>
                  <p>{v.address}</p>
                </div>
                <button type="button" onClick={() => void removeNested('venues', v.id)}>
                  Remove
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'gallery' && (
        <div className="editor-stack">
          <form className="admin-form" onSubmit={(e) => void addNested('gallery', e)}>
            <label className="full">
              Image path / URL
              <input name="image_path" required placeholder="uploads/photo.jpg or https://..." />
            </label>
            <label>
              Title
              <input name="title" />
            </label>
            <label>
              Caption
              <input name="caption" />
            </label>
            <button className="gold-btn">Add gallery item</button>
          </form>
          <div className="table-list">
            {invite.gallery?.map((g: any) => (
              <article key={g.id}>
                <div>
                  <h3>{g.title || g.image_path}</h3>
                  <p>{g.caption}</p>
                </div>
                <button type="button" onClick={() => void removeNested('gallery', g.id)}>
                  Remove
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'contacts' && (
        <div className="editor-stack">
          <form className="admin-form" onSubmit={(e) => void addNested('contacts', e)}>
            <label>
              Label
              <input name="label" required />
            </label>
            <label>
              Name
              <input name="name" required />
            </label>
            <label>
              Phone
              <input name="phone" />
            </label>
            <label>
              Email
              <input name="email" type="email" />
            </label>
            <button className="gold-btn">Add contact</button>
          </form>
          <div className="table-list">
            {invite.contacts?.map((c: any) => (
              <article key={c.id}>
                <div>
                  <h3>{c.name}</h3>
                  <p>
                    {c.label} · {c.phone}
                  </p>
                </div>
                <button type="button" onClick={() => void removeNested('contacts', c.id)}>
                  Remove
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'theme' && (
        <form className="admin-form" onSubmit={saveTheme}>
          <label className="full">
            Ring instruction
            <input
              name="ring_instruction_text"
              defaultValue={invite.theme?.ring_instruction_text || ''}
            />
          </label>
          <label className="full">
            Card headline
            <input name="card_headline" defaultValue={invite.theme?.card_headline || ''} />
          </label>
          <label>
            Hall ambiance
            <input name="hall_ambiance" defaultValue={invite.theme?.hall_ambiance || 'warm'} />
          </label>
          <label>
            Particle intensity
            <input
              type="number"
              step="0.1"
              min="0"
              max="2"
              name="particle_intensity"
              defaultValue={invite.theme?.particle_intensity ?? 0.6}
            />
          </label>
          <label className="checkbox">
            <input name="enable_audio" type="checkbox" defaultChecked={invite.theme?.enable_audio} />
            Enable audio
          </label>
          <button className="gold-btn">Save theme</button>
        </form>
      )}

      {tab === 'rsvps' && (
        <div className="table-list">
          {rsvps.length === 0 && <p>No RSVPs yet.</p>}
          {rsvps.map((r) => (
            <article key={r.id}>
              <div>
                <h3>{r.guest_name}</h3>
                <p>
                  {r.email} · {r.attendance} · {r.guest_count} guest(s) · {r.status}
                </p>
                {r.message && <p>{r.message}</p>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
