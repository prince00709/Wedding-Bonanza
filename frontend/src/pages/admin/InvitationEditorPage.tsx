import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  assignCatalogTheme,
  createNested,
  deleteNested,
  fetchInvitationAdmin,
  fetchRsvps,
  fetchSnapshots,
  fetchThemes,
  issuePreviewToken,
  publishInvitation,
  rollbackInvitation,
  syncInvitationSections,
  updateCouple,
  updateInvitation,
  updateInvitationOverrides,
  updateNested,
  updateTheme,
  apiError,
  setStudioScope,
  uploadFile,
} from '../../lib/api'

type Tab =
  | 'overview'
  | 'theme'
  | 'content'
  | 'hero'
  | 'rsvps'
  | 'publish'
  | 'family'
  | 'events'
  | 'venues'
  | 'gallery'
  | 'contacts'
  | 'legacy_theme'

export function InvitationEditorPage({ scope = 'admin' }: { scope?: 'admin' | 'account' }) {
  const { id = '' } = useParams()
  const isCustomer = scope === 'account'
  setStudioScope(scope)

  useEffect(() => {
    setStudioScope(scope)
    return () => setStudioScope('admin')
  }, [scope])
  const invitationId = Number(id)
  const [tab, setTab] = useState<Tab>('overview')
  const [invite, setInvite] = useState<any>(null)
  const [themes, setThemes] = useState<any[]>([])
  const [sections, setSections] = useState<any[]>([])
  const [rsvps, setRsvps] = useState<any[]>([])
  const [snapshots, setSnapshots] = useState<any[]>([])
  const [message, setMessage] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewWidth, setPreviewWidth] = useState(390)
  const [dirty, setDirty] = useState(false)

  const reload = async () => {
    const data = await fetchInvitationAdmin(invitationId)
    setInvite(data)
    setSections(data.sections || [])
    setDirty(false)
  }

  useEffect(() => {
    if (!invitationId) return
    void reload()
    if (!isCustomer) void fetchThemes().then(setThemes)
  }, [invitationId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tab === 'rsvps' && invitationId) void fetchRsvps(invitationId).then(setRsvps)
    if (tab === 'publish' && invitationId) void fetchSnapshots(invitationId).then(setSnapshots)
  }, [tab, invitationId])

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  if (!invite) {
    return (
      <div className="admin-page">
        <p>Loading invitation studio…</p>
      </div>
    )
  }

  const saveDetails = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const payload = Object.fromEntries(fd.entries()) as Record<string, unknown>
    payload.music_enabled = fd.get('music_enabled') === '1'
    await updateInvitation(invitationId, payload)
    setMessage('Overview saved')
    setDirty(false)
    await reload()
  }

  const saveCouple = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    await updateCouple(invitationId, Object.fromEntries(fd.entries()))
    setMessage('Couple saved')
    await reload()
  }

  const saveLegacyTheme = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    await updateTheme(invitationId, {
      ...Object.fromEntries(fd.entries()),
      enable_audio: fd.get('enable_audio') === 'on',
      particle_intensity: Number(fd.get('particle_intensity') || 0.6),
    })
    setMessage('Legacy theme settings saved')
    await reload()
  }

  const addNested = async (
    resource: 'family' | 'events' | 'venues' | 'gallery' | 'contacts',
    e: FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const payload = Object.fromEntries(fd.entries()) as Record<string, unknown>
    delete payload.file
    if (resource === 'gallery') {
      const file = fd.get('file') as File | null
      if (file && file.size > 0) {
        const uploaded = await uploadFile(file)
        payload.image_path = uploaded.path
      }
      if (!payload.image_path) {
        setMessage('Gallery item needs an image file or path')
        return
      }
    }
    await createNested(invitationId, resource, payload)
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

  const allTabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'theme', label: 'Theme' },
    { key: 'content', label: 'Content' },
    { key: 'family', label: 'Family' },
    { key: 'events', label: 'Events' },
    { key: 'venues', label: 'Venues' },
    { key: 'gallery', label: 'Gallery' },
    { key: 'contacts', label: 'Contacts' },
    { key: 'hero', label: 'Hero & overlays' },
    { key: 'rsvps', label: 'RSVPs' },
    { key: 'publish', label: 'Preview & Publish' },
    { key: 'legacy_theme', label: 'Legacy audio' },
  ]
  const tabs = allTabs.filter((t) => !isCustomer || t.key !== 'legacy_theme')

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <Link to={isCustomer ? `/account/invitations/${invitationId}` : '/admin/invitations'}>{isCustomer ? '← Invitation & sharing' : '← Invitations'}</Link>
          <h1>{invite.title}</h1>
          <p>
            {invite.status} · theme: {invite.catalog_theme?.slug || invite.theme_slug || 'royal'} ·{' '}
            {isCustomer ? <a href={`/i/${invite.slug}`} target="_blank" rel="noreferrer">/i/{invite.slug}</a> : <Link to={`/invite/${invite.slug}`}>/invite/{invite.slug}</Link>}
          </p>
        </div>
      </header>

      <div className="tab-bar">
        {tabs.map((t) => (
          <button key={t.key} type="button" className={tab === t.key ? 'active' : ''} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {message && <p className="admin-toast">{message}</p>}
      {dirty && <p className="admin-warn">Unsaved section changes — save before leaving.</p>}

      {tab === 'overview' && (
        <form
          className="admin-form"
          onSubmit={saveDetails}
          onChange={() => setDirty(true)}
        >
          <label>
            Title
            <input name="title" defaultValue={invite.title} required />
          </label>
          {!isCustomer && (
            <>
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
            </>
          )}
          <label>
            Wedding date
            <input type="date" name="wedding_date" defaultValue={invite.wedding_date?.slice?.(0, 10) || ''} />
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
            Cover image path
            <input name="cover_image" defaultValue={invite.cover_image || ''} />
          </label>
          <label>
            Music URL
            <input name="music_url" defaultValue={invite.music_url || ''} />
          </label>
          <label>
            Music enabled
            <select name="music_enabled" defaultValue={invite.music_enabled ? '1' : '0'}>
              <option value="1">Yes</option>
              <option value="0">No</option>
            </select>
          </label>
          <label>
            Primary color
            <input name="primary_color" type="color" defaultValue={invite.primary_color || '#4A0E1F'} />
          </label>
          <label>
            Accent color
            <input name="accent_color" type="color" defaultValue={invite.accent_color || '#D4AF7A'} />
          </label>
          <button className="gold-btn">Save overview</button>
        </form>
      )}

      {tab === 'theme' && (
        <div className="studio-split">
          <div>
            {!isCustomer && <h2>Pick catalog theme</h2>}
            <div className="theme-catalog-grid" hidden={isCustomer}>
              {themes
                .filter((t) => t.status === 'published' || t.id === invite.theme_id)
                .map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    className={`theme-tile ${invite.theme_id === theme.id ? 'is-active' : ''}`}
                    onClick={async () => {
                      if (!window.confirm(`Assign ${theme.name} and reset section defaults?`)) return
                      await assignCatalogTheme(invitationId, theme.id, true)
                      setMessage(`Theme set to ${theme.name}`)
                      await reload()
                    }}
                  >
                    <div className="theme-tile__preview" style={{ backgroundImage: `url(${theme.preview_image || ''})` }} />
                    <strong>{theme.name}</strong>
                    <span>{theme.slug}</span>
                  </button>
                ))}
            </div>

            <h2>Section order & visibility</h2>
            <ul className="section-list">
              {sections.map((section, index) => (
                <li key={section.id || index}>
                  <label className="section-list__toggle">
                    <input
                      type="checkbox"
                      checked={!!section.enabled}
                      onChange={(e) => {
                        const next = [...sections]
                        next[index] = { ...section, enabled: e.target.checked }
                        setSections(next)
                        setDirty(true)
                      }}
                    />
                    <strong>{section.theme_section_type}</strong>
                  </label>
                  <div className="admin-inline-form">
                    <button
                      type="button"
                      onClick={() => {
                        if (index === 0) return
                        const next = [...sections]
                        ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
                        setSections(next.map((s, i) => ({ ...s, sort_order: i })))
                        setDirty(true)
                      }}
                    >
                      Up
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (index >= sections.length - 1) return
                        const next = [...sections]
                        ;[next[index + 1], next[index]] = [next[index], next[index + 1]]
                        setSections(next.map((s, i) => ({ ...s, sort_order: i })))
                        setDirty(true)
                      }}
                    >
                      Down
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="gold-btn"
              onClick={async () => {
                await syncInvitationSections(invitationId, sections)
                setMessage('Sections saved')
                setDirty(false)
                await reload()
              }}
            >
              Save sections
            </button>

            <h2>Token overrides</h2>
            <form
              className="admin-form admin-form--grid"
              onSubmit={async (e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                await updateInvitationOverrides(invitationId, {
                  primary_color: fd.get('primary_color'),
                  accent_color: fd.get('accent_color'),
                  tokens: {
                    color: {
                      brand: fd.get('brand'),
                      accent: fd.get('accent'),
                      surface: fd.get('surface'),
                      ink: fd.get('ink'),
                      blush: fd.get('blush'),
                    },
                  },
                })
                setMessage('Overrides saved')
                await reload()
              }}
            >
              <label>
                Brand
                <input name="brand" type="color" defaultValue={invite.theme_override?.tokens?.color?.brand || invite.primary_color || '#4A0E1F'} />
              </label>
              <label>
                Accent
                <input name="accent" type="color" defaultValue={invite.theme_override?.tokens?.color?.accent || invite.accent_color || '#D4AF7A'} />
              </label>
              <label>
                Surface
                <input name="surface" type="color" defaultValue={invite.theme_override?.tokens?.color?.surface || '#f0d2c4'} />
              </label>
              <label>
                Ink
                <input name="ink" type="color" defaultValue={invite.theme_override?.tokens?.color?.ink || '#5a3038'} />
              </label>
              <label>
                Blush
                <input name="blush" type="color" defaultValue={invite.theme_override?.tokens?.color?.blush || '#ffd6e0'} />
              </label>
              <label>
                Primary (legacy field)
                <input name="primary_color" type="color" defaultValue={invite.primary_color || '#4A0E1F'} />
              </label>
              <label>
                Accent (legacy field)
                <input name="accent_color" type="color" defaultValue={invite.accent_color || '#D4AF7A'} />
              </label>
              <button className="gold-btn">Save tokens</button>
            </form>
          </div>
        </div>
      )}

      {tab === 'content' && (
        <form className="admin-form" onSubmit={saveCouple}>
          <label>
            Bride first
            <input name="bride_first_name" defaultValue={invite.couple?.bride_first_name || ''} />
          </label>
          <label>
            Bride last
            <input name="bride_last_name" defaultValue={invite.couple?.bride_last_name || ''} />
          </label>
          <label>
            Bride full name
            <input name="bride_full_name" defaultValue={invite.couple?.bride_full_name || ''} required />
          </label>
          <label>
            Bride photo path
            <input name="bride_photo" defaultValue={invite.couple?.bride_photo || ''} />
          </label>
          <label>
            Groom first
            <input name="groom_first_name" defaultValue={invite.couple?.groom_first_name || ''} />
          </label>
          <label>
            Groom last
            <input name="groom_last_name" defaultValue={invite.couple?.groom_last_name || ''} />
          </label>
          <label>
            Groom full name
            <input name="groom_full_name" defaultValue={invite.couple?.groom_full_name || ''} required />
          </label>
          <label>
            Groom photo path
            <input name="groom_photo" defaultValue={invite.couple?.groom_photo || ''} />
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

      {tab === 'hero' && (
        <div className="admin-panel">
          <h2>Hero & overlays</h2>
          <p>
            Palace flower composition stays code-locked. Toggle sections under Theme → Section order (`palace_hero`,
            `overlays`, `incoming_call`).
          </p>
          <ul className="section-list">
            {sections
              .filter((s) => ['incoming_call', 'palace_hero', 'overlays'].includes(s.theme_section_type))
              .map((section) => (
                <li key={section.id}>
                  <strong>{section.theme_section_type}</strong> — {section.enabled ? 'enabled' : 'disabled'}
                </li>
              ))}
          </ul>
        </div>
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
            <label>
              Photo path
              <input name="photo" />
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
                  <form
                    className="admin-inline-form"
                    onSubmit={async (e) => {
                      e.preventDefault()
                      const fd = new FormData(e.currentTarget)
                      await updateNested(invitationId, 'family', f.id, Object.fromEntries(fd.entries()))
                      setMessage('Family updated')
                      await reload()
                    }}
                  >
                    <input name="name" defaultValue={f.name} />
                    <input name="role" defaultValue={f.role} />
                    <button type="submit">Update</button>
                  </form>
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
              End
              <input type="time" name="end_time" />
            </label>
            <label>
              Venue
              <input name="venue_name" />
            </label>
            <label>
              Dress code
              <input name="dress_code" />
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
                  <form
                    className="admin-inline-form"
                    onSubmit={async (e) => {
                      e.preventDefault()
                      const fd = new FormData(e.currentTarget)
                      await updateNested(invitationId, 'events', ev.id, Object.fromEntries(fd.entries()))
                      setMessage('Event updated')
                      await reload()
                    }}
                  >
                    <input name="title" defaultValue={ev.title} />
                    <input name="venue_name" defaultValue={ev.venue_name || ''} />
                    <button type="submit">Update</button>
                  </form>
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
            <label>
              Map embed URL
              <input name="map_embed_url" />
            </label>
            <label>
              Latitude
              <input name="latitude" />
            </label>
            <label>
              Longitude
              <input name="longitude" />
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
                  <p>{[v.address, v.city].filter(Boolean).join(', ')}</p>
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
            <label>
              Title
              <input name="title" />
            </label>
            <label>
              Caption
              <input name="caption" />
            </label>
            <label>
              Image file
              <input name="file" type="file" accept="image/*" />
            </label>
            <label>
              Or image path
              <input name="image_path" />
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
              <input name="email" />
            </label>
            <label>
              WhatsApp
              <input name="whatsapp" />
            </label>
            <button className="gold-btn">Add contact</button>
          </form>
          <div className="table-list">
            {invite.contacts?.map((c: any) => (
              <article key={c.id}>
                <div>
                  <h3>{c.name}</h3>
                  <p>{c.label}</p>
                </div>
                <button type="button" onClick={() => void removeNested('contacts', c.id)}>
                  Remove
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'rsvps' && (
        <div className="table-list">
          {rsvps.map((r) => (
            <article key={r.id}>
              <div>
                <h3>{r.guest_name}</h3>
                <p>
                  {r.attendance} · {r.email} · guests: {r.guest_count}
                </p>
                {r.message && <p>{r.message}</p>}
              </div>
            </article>
          ))}
          {!rsvps.length && <p>No RSVPs yet.</p>}
        </div>
      )}

      {tab === 'publish' && (
        <div className="studio-split">
          <div>
            <div className="admin-actions">
              <button
                type="button"
                onClick={async () => {
                  const token = await issuePreviewToken(invitationId)
                  setPreviewUrl(token.url)
                  setMessage('Preview token issued')
                }}
              >
                Issue preview link
              </button>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  if (!window.confirm(isCustomer ? 'Publish these changes so guests see them?' : 'Publish immutable snapshot of this invitation?')) return
                  try {
                    await publishInvitation(invitationId)
                    setMessage('Published')
                  } catch (err) {
                    setMessage(apiError(err, 'Publishing failed.'))
                    return
                  }
                  await reload()
                  setSnapshots(await fetchSnapshots(invitationId))
                }}
              >
                Publish
              </button>
            </div>
            {previewUrl && (
              <p>
                Preview: <a href={previewUrl} target="_blank" rel="noreferrer">{previewUrl}</a>
              </p>
            )}
            <h2>Snapshots</h2>
            <ul className="snapshot-list">
              {snapshots.map((s) => (
                <li key={s.id}>
                  <span>
                    #{s.id} {s.label}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm('Rollback to this snapshot as draft?')) return
                      await rollbackInvitation(invitationId, s.id, false)
                      setMessage('Rolled back to draft')
                      await reload()
                    }}
                  >
                    Rollback
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="preview-pane">
            <div className="preview-pane__toolbar">
              {[1440, 1024, 768, 390].map((w) => (
                <button key={w} type="button" className={previewWidth === w ? 'is-active' : ''} onClick={() => setPreviewWidth(w)}>
                  {w}
                </button>
              ))}
            </div>
            <iframe
              title="Invite preview"
              src={previewUrl || `/invite/${invite.slug}`}
              style={{ width: previewWidth, maxWidth: '100%' }}
            />
          </div>
        </div>
      )}

      {tab === 'legacy_theme' && (
        <form className="admin-form" onSubmit={saveLegacyTheme}>
          <label>
            Ring instruction
            <input name="ring_instruction_text" defaultValue={invite.theme?.ring_instruction_text || ''} />
          </label>
          <label>
            Card headline
            <input name="card_headline" defaultValue={invite.theme?.card_headline || ''} />
          </label>
          <label>
            Hall ambiance
            <input name="hall_ambiance" defaultValue={invite.theme?.hall_ambiance || ''} />
          </label>
          <label>
            Particle intensity
            <input
              name="particle_intensity"
              type="number"
              step="0.1"
              min="0"
              max="2"
              defaultValue={invite.theme?.particle_intensity ?? 0.6}
            />
          </label>
          <label>
            Enable audio
            <input name="enable_audio" type="checkbox" defaultChecked={!!invite.theme?.enable_audio} />
          </label>
          <label className="full">
            Custom CSS
            <textarea name="custom_css" rows={4} defaultValue={invite.theme?.custom_css || ''} />
          </label>
          <button className="gold-btn">Save legacy theme</button>
        </form>
      )}
    </div>
  )
}
