import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/overlay'
import { confirm, toast } from '../ui/feedback'
import { Badge, Card, CopyButton, EmptyState, ErrorState, Field, InlineNotice, Input, PageHeader, Select, Skeleton, Stat, Switch, Tabs, Textarea } from '../ui/kit'
import { ColorInput, HEX } from '../ui/ColorInput'
import { DataTable, type Column } from '../ui/DataTable'
import { PreviewFrame } from '../ui/PreviewFrame'
import { PublishModal, VersionList, type PublishedVersion } from '../ui/publishing'
import { apiError, getData, getList, send } from '../lib/http'
import { ago, date, dateTime, num } from '../lib/format'
import { useResource, useUnsavedWarning } from '../lib/hooks'
import { INVITATION_STATUS, LIFECYCLE, statusOf } from '../lib/status'
import { useBreadcrumb } from '../shell/nav'
import { MediaField } from '../media/MediaField'
import { absoluteUrl } from '../media/media'
import { setStudioScope } from '../../lib/api'

type Scope = 'admin' | 'account'
type Tab = 'details' | 'couple' | 'family' | 'events' | 'venues' | 'gallery' | 'contacts' | 'design' | 'guests' | 'publish' | 'advanced'
type Row = Record<string, unknown> & { id: number; sort_order?: number | null }

interface Section {
  id?: number
  theme_section_type: string
  enabled: boolean
  sort_order: number
  layout_variant?: string | null
  content?: unknown
  style?: unknown
  visibility?: unknown
  media_refs?: unknown
}

interface Invite {
  id: number
  title: string
  slug: string
  status: 'draft' | 'published' | 'archived'
  lifecycle: string | null
  wedding_date: string | null
  wedding_time: string | null
  invitation_message: string | null
  closing_message: string | null
  cover_image: string | null
  music_url: string | null
  music_enabled: boolean
  primary_color: string | null
  accent_color: string | null
  theme_id: number | null
  published_at: string | null
  catalog_theme: { id: number; name: string; slug: string } | null
  couple: Record<string, string | null> | null
  family: Row[]
  events: Row[]
  venues: Row[]
  gallery: Row[]
  contacts: Row[]
  sections: Section[]
  theme: Record<string, unknown> | null
  theme_override: { tokens?: { color?: Record<string, string> } & Record<string, unknown>; section_style?: unknown; custom_css?: unknown } | null
}

interface Rsvp {
  id: number
  guest_name: string
  email: string | null
  phone: string | null
  attendance: 'attending' | 'not_attending' | 'maybe'
  guest_count: number | null
  meal_preference: string | null
  message: string | null
  created_at: string
}

const SECTION_LABELS: Record<string, { label: string; detail: string }> = {
  incoming_call: { label: 'Incoming call', detail: 'The ringing-phone opener guests tap to answer' },
  palace_hero: { label: 'Palace hero', detail: 'The palace and flower composition; its layout is fixed' },
  overlays: { label: 'Petals & lights', detail: 'Falling petals and glow over the hero' },
  meet_couple: { label: 'Meet the couple', detail: 'Names, photos and bios from Couple' },
  save_the_date: { label: 'Save the date', detail: 'Countdown to the wedding date' },
  gallery: { label: 'Gallery', detail: 'Photos from Gallery' },
  events: { label: 'Events', detail: 'Ceremonies from Events' },
  contacts: { label: 'Contacts', detail: 'People guests can call, from Contacts' },
  rsvp: { label: 'RSVP', detail: 'The reply form; answers arrive in Guests' },
  closing: { label: 'Closing', detail: 'The closing message from Details' },
}

const COLOR_TOKENS: { key: string; label: string; hint: string; fallback: string }[] = [
  { key: 'brand', label: 'Brand', hint: 'Headings and primary buttons', fallback: '#4A0E1F' },
  { key: 'accent', label: 'Accent', hint: 'Gold details and highlights', fallback: '#D4AF7A' },
  { key: 'surface', label: 'Surface', hint: 'Section backgrounds', fallback: '#F0D2C4' },
  { key: 'ink', label: 'Ink', hint: 'Body text', fallback: '#5A3038' },
  { key: 'blush', label: 'Blush', hint: 'Soft fills and petals', fallback: '#FFD6E0' },
]

const errorsOf = (e: unknown): Record<string, string> => {
  const errs = (e as { response?: { data?: { errors?: Record<string, string[]> } } })?.response?.data?.errors ?? {}
  return Object.fromEntries(Object.entries(errs).map(([k, v]) => [k, v[0]]))
}

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v))
const hm = (v: unknown) => str(v).slice(0, 5)
const ymd = (v: unknown) => str(v).slice(0, 10)
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Draft state for one form, compared to what the server last returned. */
function useDraft<T>(source: T, onDirty: (dirty: boolean) => void) {
  const [draft, setDraft] = useState(source)
  const sourceKey = JSON.stringify(source)
  useEffect(() => setDraft(source), [sourceKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = !same(draft, source)
  useEffect(() => onDirty(dirty), [dirty, onDirty])
  const set = <K extends keyof T>(key: K, value: T[K]) => setDraft((d) => ({ ...d, [key]: value }))
  return { draft, set, dirty, reset: () => setDraft(source) }
}

function SaveBar({ dirty, busy, onSave, onReset, label = 'Save changes' }: { dirty: boolean; busy: boolean; onSave: () => void; onReset: () => void; label?: string }) {
  return (
    <div className="a-savebar" data-dirty={dirty || undefined}>
      <span>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
      <div className="a-row">
        {dirty && (
          <button type="button" className="a-btn a-btn--ghost" disabled={busy} onClick={onReset}>
            Discard
          </button>
        )}
        <button type="button" className="a-btn a-btn--primary" disabled={!dirty || busy} onClick={onSave}>
          {busy ? 'Saving…' : label}
        </button>
      </div>
    </div>
  )
}

export function InvitationStudio({ scope = 'admin' }: { scope?: Scope }) {
  setStudioScope(scope)
  useEffect(() => {
    setStudioScope(scope)
    return () => setStudioScope('admin')
  }, [scope])

  const isCustomer = scope === 'account'
  const { id = '' } = useParams()
  const invitationId = Number(id)
  const res = useResource((signal) => getData<Invite>(`/admin/invitations/${invitationId}`, {}, signal), [invitationId])
  const invite = res.data
  useBreadcrumb(isCustomer ? null : invite?.title)

  const [params, setParams] = useSearchParams()
  const [dirty, setDirtyState] = useState(false)
  useUnsavedWarning(dirty)
  const setDirty = useRef((v: boolean) => setDirtyState(v)).current

  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: 'details', label: 'Details' },
    { value: 'couple', label: 'Couple' },
    { value: 'family', label: 'Family', count: invite?.family.length },
    { value: 'events', label: 'Events', count: invite?.events.length },
    { value: 'venues', label: 'Venues', count: invite?.venues.length },
    { value: 'gallery', label: 'Gallery', count: invite?.gallery.length },
    { value: 'contacts', label: 'Contacts', count: invite?.contacts.length },
    { value: 'design', label: 'Design' },
    { value: 'guests', label: 'Guests' },
    { value: 'publish', label: isCustomer ? 'Preview' : 'Preview & publish' },
    ...(isCustomer ? [] : [{ value: 'advanced' as const, label: 'Advanced' }]),
  ]
  const requested = params.get('tab') as Tab | null
  const tab: Tab = tabs.some((t) => t.value === requested) ? (requested as Tab) : 'details'

  const changeTab = async (next: Tab) => {
    if (next === tab) return
    if (dirty && !(await confirm({ title: 'Discard unsaved changes?', body: 'You have edits on this tab that haven’t been saved.', confirmLabel: 'Discard', tone: 'danger' }))) return
    setDirtyState(false)
    setParams((p) => {
      const n = new URLSearchParams(p)
      if (next === 'details') n.delete('tab')
      else n.set('tab', next)
      return n
    })
  }

  const patch = (next: Partial<Invite>) => res.setData((prev) => (prev ? { ...prev, ...next } : prev))

  if (res.error && !invite) {
    return (
      <div className="a-page">
        <ErrorState message={res.error} onRetry={res.reload} />
      </div>
    )
  }

  if (!invite) {
    return (
      <div className="a-page" aria-busy="true">
        <Skeleton w={260} h={28} r={6} />
        <Skeleton w="100%" h={40} r={8} />
        <Skeleton w="100%" h={360} r={14} />
      </div>
    )
  }

  const status = statusOf(INVITATION_STATUS, invite.status)
  const guestUrl = isCustomer ? `/i/${invite.slug}` : `/invite/${invite.slug}`
  const live = invite.status === 'published'

  return (
    <div className="a-page a-studio">
      <PageHeader
        back={isCustomer ? undefined : { to: '/admin/invitations', label: 'Invitations' }}
        title={invite.title}
        description={
          <span className="a-row a-row--tight">
            <Badge tone={status.tone}>{status.label}</Badge>
            {invite.lifecycle && !isCustomer && <Badge tone={statusOf(LIFECYCLE, invite.lifecycle).tone} dot={false}>{statusOf(LIFECYCLE, invite.lifecycle).label}</Badge>}
            <span className="a-muted">{invite.catalog_theme?.name ?? 'Royal'} design</span>
          </span>
        }
        actions={
          <a className="a-btn a-btn--secondary" href={guestUrl} target="_blank" rel="noreferrer">
            <Icon name="external" />
            Open invitation
          </a>
        }
      />
      {live && (
        <InlineNotice tone="info">This invitation is live. Saved changes show to guests straight away.</InlineNotice>
      )}
      <Tabs<Tab> label="Invitation sections" value={tab} onChange={(v) => void changeTab(v)} items={tabs} />

      {tab === 'details' && <DetailsTab invite={invite} isCustomer={isCustomer} onDirty={setDirty} onSaved={patch} />}
      {tab === 'couple' && <CoupleTab invite={invite} isCustomer={isCustomer} onDirty={setDirty} onSaved={(couple) => patch({ couple })} />}
      {tab === 'family' && <NestedList invite={invite} spec={FAMILY} isCustomer={isCustomer} onChange={(items) => patch({ family: items })} />}
      {tab === 'events' && <NestedList invite={invite} spec={EVENTS} isCustomer={isCustomer} onChange={(items) => patch({ events: items })} />}
      {tab === 'venues' && <NestedList invite={invite} spec={VENUES} isCustomer={isCustomer} onChange={(items) => patch({ venues: items })} />}
      {tab === 'gallery' && <NestedList invite={invite} spec={GALLERY} isCustomer={isCustomer} onChange={(items) => patch({ gallery: items })} />}
      {tab === 'contacts' && <NestedList invite={invite} spec={CONTACTS} isCustomer={isCustomer} onChange={(items) => patch({ contacts: items })} />}
      {tab === 'design' && <DesignTab invite={invite} isCustomer={isCustomer} onDirty={setDirty} onSaved={patch} />}
      {tab === 'guests' && <GuestsTab invite={invite} />}
      {tab === 'publish' && <PublishTab invite={invite} isCustomer={isCustomer} onChanged={res.reload} />}
      {tab === 'advanced' && !isCustomer && <AdvancedTab invite={invite} onDirty={setDirty} onSaved={(theme) => patch({ theme })} />}
    </div>
  )
}

/* ——— Details ——— */

function DetailsTab({ invite, isCustomer, onDirty, onSaved }: { invite: Invite; isCustomer: boolean; onDirty: (d: boolean) => void; onSaved: (i: Partial<Invite>) => void }) {
  const source = useMemo(
    () => ({
      title: invite.title,
      slug: invite.slug,
      wedding_date: ymd(invite.wedding_date),
      wedding_time: hm(invite.wedding_time),
      invitation_message: str(invite.invitation_message),
      closing_message: str(invite.closing_message),
      cover_image: str(invite.cover_image),
      music_url: str(invite.music_url),
      music_enabled: !!invite.music_enabled,
    }),
    [invite],
  )
  const { draft: f, set, dirty, reset } = useDraft(source, onDirty)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const e: Record<string, string> = {}
    if (!f.title.trim()) e.title = 'Give the invitation a title.'
    if (!isCustomer && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.slug)) e.slug = 'Use lowercase letters, numbers and single hyphens.'
    if (f.music_enabled && !f.music_url) e.music_url = 'Choose a track, or turn music off.'
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const { slug, ...rest } = f
      const body = { ...rest, title: f.title.trim(), wedding_date: f.wedding_date || null, wedding_time: f.wedding_time || null, ...(isCustomer ? {} : { slug }) }
      const out = await send<Invite>('put', `/admin/invitations/${invite.id}`, body)
      onSaved({ ...out.data, family: invite.family, events: invite.events, venues: invite.venues, gallery: invite.gallery, contacts: invite.contacts })
      toast.success('Details saved')
    } catch (err) {
      setErrors(errorsOf(err))
      toast.error('Could not save', apiError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="a-stack">
      <div className="a-split">
        <Card title="Basics">
          <div className="a-form-grid">
            <Field label="Title" error={errors.title} className="is-wide" hint="Shown in the browser tab and when the link is shared.">
              <Input value={f.title} maxLength={190} onChange={(e) => set('title', e.target.value)} />
            </Field>
            {!isCustomer && (
              <Field label="Link" error={errors.slug} className="is-wide" hint={`Guests open /invite/${f.slug || '…'}. Changing it breaks links already sent.`}>
                <Input value={f.slug} maxLength={190} spellCheck={false} onChange={(e) => set('slug', e.target.value.toLowerCase())} />
              </Field>
            )}
            <Field label="Wedding date" optional error={errors.wedding_date}>
              <Input type="date" value={f.wedding_date} onChange={(e) => set('wedding_date', e.target.value)} />
            </Field>
            <Field label="Time" optional error={errors.wedding_time}>
              <Input type="time" value={f.wedding_time} onChange={(e) => set('wedding_time', e.target.value)} />
            </Field>
            <Field label="Invitation message" optional className="is-wide" hint="The opening words under the couple’s names." counter={{ value: f.invitation_message.length, max: 2000 }}>
              <Textarea rows={4} value={f.invitation_message} onChange={(e) => set('invitation_message', e.target.value)} />
            </Field>
            <Field label="Closing message" optional className="is-wide" hint="The last thing guests read, in the Closing section." counter={{ value: f.closing_message.length, max: 2000 }}>
              <Textarea rows={3} value={f.closing_message} onChange={(e) => set('closing_message', e.target.value)} />
            </Field>
          </div>
        </Card>
        <div className="a-stack">
          <Card title="Cover image">
            <MediaField
              label="Cover"
              optional
              uploadOnly={isCustomer}
              folder="invitations"
              aspect="4 / 3"
              value={f.cover_image}
              error={errors.cover_image}
              hint="Used for link previews when the invitation is shared."
              onChange={(url) => set('cover_image', url)}
            />
          </Card>
          <Card title="Music">
            <div className="a-stack">
              <Switch checked={f.music_enabled} onChange={(v) => set('music_enabled', v)} label="Play music" description="Starts after the guest taps to open, never on its own." />
              <MediaField label="Track" optional kinds={['audio']} uploadOnly={isCustomer} folder="invitations" value={f.music_url} error={errors.music_url} onChange={(url) => set('music_url', url)} />
            </div>
          </Card>
        </div>
      </div>
      <SaveBar dirty={dirty} busy={busy} onSave={() => void save()} onReset={() => (reset(), setErrors({}))} />
    </div>
  )
}

/* ——— Couple ——— */

const COUPLE_KEYS = ['bride_first_name', 'bride_last_name', 'bride_full_name', 'bride_bio', 'bride_photo', 'groom_first_name', 'groom_last_name', 'groom_full_name', 'groom_bio', 'groom_photo', 'couple_story'] as const
type CoupleForm = Record<(typeof COUPLE_KEYS)[number], string>

function CoupleTab({ invite, isCustomer, onDirty, onSaved }: { invite: Invite; isCustomer: boolean; onDirty: (d: boolean) => void; onSaved: (c: Invite['couple']) => void }) {
  const source = useMemo(() => Object.fromEntries(COUPLE_KEYS.map((k) => [k, str(invite.couple?.[k])])) as CoupleForm, [invite.couple])
  const { draft: f, set, dirty, reset } = useDraft(source, onDirty)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const e: Record<string, string> = {}
    if (!f.bride_full_name.trim()) e.bride_full_name = 'Add the bride’s full name.'
    if (!f.groom_full_name.trim()) e.groom_full_name = 'Add the groom’s full name.'
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const out = await send<Invite['couple']>('put', `/admin/invitations/${invite.id}/couple`, f)
      onSaved(out.data)
      toast.success('Couple saved')
    } catch (err) {
      setErrors(errorsOf(err))
      toast.error('Could not save', apiError(err))
    } finally {
      setBusy(false)
    }
  }

  const person = (who: 'bride' | 'groom') => (
    <Card title={who === 'bride' ? 'Bride' : 'Groom'}>
      <div className="a-form-grid">
        <Field label="Full name" error={errors[`${who}_full_name`]} className="is-wide" hint="As it should appear on the invitation.">
          <Input value={f[`${who}_full_name`]} maxLength={190} onChange={(e) => set(`${who}_full_name`, e.target.value)} />
        </Field>
        <Field label="First name" optional hint="Used in the large display names.">
          <Input value={f[`${who}_first_name`]} maxLength={120} onChange={(e) => set(`${who}_first_name`, e.target.value)} />
        </Field>
        <Field label="Last name" optional>
          <Input value={f[`${who}_last_name`]} maxLength={120} onChange={(e) => set(`${who}_last_name`, e.target.value)} />
        </Field>
        <div className="is-wide">
          <MediaField label="Photo" optional compact uploadOnly={isCustomer} folder="invitations" value={f[`${who}_photo`]} onChange={(url) => set(`${who}_photo`, url)} />
        </div>
        <Field label="Short bio" optional className="is-wide">
          <Textarea rows={3} value={f[`${who}_bio`]} onChange={(e) => set(`${who}_bio`, e.target.value)} />
        </Field>
      </div>
    </Card>
  )

  return (
    <div className="a-stack">
      <div className="a-grid-2 a-studio__pair">
        {person('bride')}
        {person('groom')}
      </div>
      <Card title="Your story" description="Shown in Meet the couple. A few sentences reads best on a phone.">
        <Textarea rows={5} aria-label="Couple story" value={f.couple_story} onChange={(e) => set('couple_story', e.target.value)} />
      </Card>
      <SaveBar dirty={dirty} busy={busy} onSave={() => void save()} onReset={() => (reset(), setErrors({}))} />
    </div>
  )
}

/* ——— Family, events, venues, gallery, contacts ——— */

type FieldKind = 'text' | 'textarea' | 'date' | 'time' | 'email' | 'tel' | 'url' | 'number' | 'select' | 'image'
interface FieldDef {
  key: string
  label: string
  kind?: FieldKind
  required?: boolean
  max?: number
  options?: { value: string; label: string }[]
  hint?: string
  wide?: boolean
  placeholder?: string
}
interface NestedSpec {
  resource: 'family' | 'events' | 'venues' | 'gallery' | 'contacts'
  title: string
  noun: string
  sortable: boolean
  fields: FieldDef[]
  summary: (row: Row) => { title: string; meta: string; image?: string }
  empty: { title: string; body: string }
}

const FAMILY: NestedSpec = {
  resource: 'family',
  title: 'Family',
  noun: 'family member',
  sortable: true,
  fields: [
    { key: 'name', label: 'Name', required: true, max: 190 },
    { key: 'role', label: 'Relation', required: true, max: 120, placeholder: 'Father of the bride' },
    { key: 'side', label: 'Side', kind: 'select', required: true, options: [{ value: 'bride', label: 'Bride’s family' }, { value: 'groom', label: 'Groom’s family' }] },
    { key: 'photo', label: 'Photo', kind: 'image', wide: true },
    { key: 'description', label: 'A line about them', kind: 'textarea', wide: true },
  ],
  summary: (r) => ({ title: str(r.name), meta: `${r.side === 'groom' ? 'Groom’s family' : 'Bride’s family'} · ${str(r.role)}`, image: str(r.photo) || undefined }),
  empty: { title: 'No family members yet', body: 'Add parents, grandparents and siblings to introduce both families to your guests.' },
}

const EVENTS: NestedSpec = {
  resource: 'events',
  title: 'Events',
  noun: 'event',
  sortable: true,
  fields: [
    { key: 'title', label: 'Event', required: true, max: 190, placeholder: 'Holud, Nikah, Reception…', wide: true },
    { key: 'event_date', label: 'Date', kind: 'date' },
    { key: 'start_time', label: 'Starts', kind: 'time' },
    { key: 'end_time', label: 'Ends', kind: 'time' },
    { key: 'dress_code', label: 'Dress code', max: 120 },
    { key: 'venue_name', label: 'Venue', max: 190 },
    { key: 'venue_address', label: 'Address', max: 255 },
    { key: 'map_url', label: 'Map link', kind: 'url', wide: true, hint: 'A Google Maps share link works best.' },
    { key: 'description', label: 'Details', kind: 'textarea', wide: true },
  ],
  summary: (r) => ({
    title: str(r.title),
    meta: [r.event_date ? date(str(r.event_date)) : null, r.start_time ? `${hm(r.start_time)}${r.end_time ? `–${hm(r.end_time)}` : ''}` : null, str(r.venue_name) || null].filter(Boolean).join(' · ') || 'No date yet',
  }),
  empty: { title: 'No events yet', body: 'Add each ceremony with its date, time and venue. Guests see them in order on the invitation.' },
}

const VENUES: NestedSpec = {
  resource: 'venues',
  title: 'Venues',
  noun: 'venue',
  sortable: false,
  fields: [
    { key: 'name', label: 'Name', required: true, max: 190, wide: true },
    { key: 'address', label: 'Address', max: 255, wide: true },
    { key: 'city', label: 'City', max: 120 },
    { key: 'state', label: 'State / division', max: 120 },
    { key: 'country', label: 'Country', max: 120 },
    { key: 'postal_code', label: 'Postal code', max: 40 },
    { key: 'map_link', label: 'Map link', kind: 'url', wide: true },
    { key: 'map_embed_url', label: 'Map embed URL', kind: 'url', wide: true, hint: 'From Google Maps → Share → Embed a map → the src address.' },
    { key: 'latitude', label: 'Latitude', kind: 'number' },
    { key: 'longitude', label: 'Longitude', kind: 'number' },
    { key: 'image', label: 'Photo', kind: 'image', wide: true },
    { key: 'description', label: 'Directions or notes', kind: 'textarea', wide: true },
  ],
  summary: (r) => ({ title: str(r.name), meta: [r.address, r.city].filter(Boolean).map(str).join(', ') || 'No address yet', image: str(r.image) || undefined }),
  empty: { title: 'No venues yet', body: 'Add where things happen, with a map link so guests can find their way.' },
}

const GALLERY: NestedSpec = {
  resource: 'gallery',
  title: 'Gallery',
  noun: 'photo',
  sortable: true,
  fields: [
    { key: 'image_path', label: 'Photo', kind: 'image', required: true, wide: true },
    { key: 'title', label: 'Title', max: 190 },
    { key: 'category', label: 'Group', max: 80, placeholder: 'Engagement' },
    { key: 'caption', label: 'Caption', max: 255, wide: true },
  ],
  summary: (r) => ({ title: str(r.title) || str(r.caption) || 'Untitled photo', meta: [r.category, r.caption && r.title ? r.caption : null].filter(Boolean).map(str).join(' · '), image: str(r.image_path) }),
  empty: { title: 'No photos yet', body: 'Add a handful of favourites. Six to twelve photos keeps the gallery quick to scroll.' },
}

const CONTACTS: NestedSpec = {
  resource: 'contacts',
  title: 'Contacts',
  noun: 'contact',
  sortable: true,
  fields: [
    { key: 'name', label: 'Name', required: true, max: 190 },
    { key: 'label', label: 'Who they are', required: true, max: 120, placeholder: 'Bride’s brother' },
    { key: 'phone', label: 'Phone', kind: 'tel', max: 40 },
    { key: 'whatsapp', label: 'WhatsApp', kind: 'tel', max: 40 },
    { key: 'email', label: 'Email', kind: 'email', max: 190, wide: true },
  ],
  summary: (r) => ({ title: str(r.name), meta: [r.label, r.phone || r.whatsapp].filter(Boolean).map(str).join(' · ') }),
  empty: { title: 'No contacts yet', body: 'Add one or two people guests can call with questions about travel or timing.' },
}

function validateItem(fields: FieldDef[], v: Record<string, string>) {
  const e: Record<string, string> = {}
  for (const f of fields) {
    const val = (v[f.key] ?? '').trim()
    if (f.required && !val) e[f.key] = `${f.label} is required.`
    else if (val && f.max && val.length > f.max) e[f.key] = `Keep it under ${f.max} characters.`
    else if (val && f.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) e[f.key] = 'Enter a valid email address.'
    else if (val && f.kind === 'url' && !/^https:\/\//i.test(val)) e[f.key] = 'Use a full link starting with https://'
    else if (val && f.kind === 'number' && Number.isNaN(Number(val))) e[f.key] = 'Enter a number.'
  }
  if (v.latitude && Math.abs(Number(v.latitude)) > 90) e.latitude = 'Latitude is between -90 and 90.'
  if (v.longitude && Math.abs(Number(v.longitude)) > 180) e.longitude = 'Longitude is between -180 and 180.'
  if (v.start_time && v.end_time && v.end_time <= v.start_time) e.end_time = 'Ends after it starts.'
  return e
}

function NestedList({ invite, spec, isCustomer, onChange }: { invite: Invite; spec: NestedSpec; isCustomer: boolean; onChange: (items: Row[]) => void }) {
  const items = useMemo(() => [...(invite[spec.resource] as Row[])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id), [invite, spec.resource])
  const [editing, setEditing] = useState<Row | 'new' | null>(null)
  const [moving, setMoving] = useState(false)
  const base = `/admin/invitations/${invite.id}/${spec.resource}`

  const remove = async (row: Row) => {
    const { title } = spec.summary(row)
    if (!(await confirm({ title: `Remove ${title}?`, body: `This ${spec.noun} disappears from the invitation.`, confirmLabel: 'Remove', tone: 'danger' }))) return
    try {
      await send('delete', `${base}/${row.id}`)
      onChange(items.filter((r) => r.id !== row.id))
      toast.success('Removed', title)
    } catch (e) {
      toast.error('Could not remove', apiError(e))
    }
  }

  const move = async (index: number, dir: -1 | 1) => {
    const next = [...items]
    const target = index + dir
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    const ordered = next.map((r, i) => ({ ...r, sort_order: i }))
    const changed = ordered.filter((r, i) => (items.find((o) => o.id === r.id)?.sort_order ?? -1) !== i)
    onChange(ordered)
    setMoving(true)
    try {
      await Promise.all(changed.map((r) => send('put', `${base}/${r.id}`, { sort_order: r.sort_order })))
    } catch (e) {
      onChange(items)
      toast.error('Could not reorder', apiError(e))
    } finally {
      setMoving(false)
    }
  }

  return (
    <Card
      title={spec.title}
      flush
      actions={
        <button type="button" className="a-btn a-btn--primary a-btn--sm" onClick={() => setEditing('new')}>
          <Icon name="plus" />
          Add {spec.noun}
        </button>
      }
    >
      {items.length === 0 ? (
        <EmptyState
          icon="plus"
          title={spec.empty.title}
          action={
            <button type="button" className="a-btn a-btn--secondary" onClick={() => setEditing('new')}>
              Add the first {spec.noun}
            </button>
          }
        >
          {spec.empty.body}
        </EmptyState>
      ) : (
        <ul className="a-list a-nested" aria-busy={moving || undefined}>
          {items.map((row, i) => {
            const s = spec.summary(row)
            return (
              <li key={row.id} className="a-list__item">
                {spec.resource === 'gallery' || s.image ? (
                  <span className="a-nested__thumb">{s.image ? <img src={s.image} alt="" loading="lazy" /> : <Icon name="media" />}</span>
                ) : null}
                <span className="a-cell__text">
                  <strong>{s.title}</strong>
                  {s.meta && <small>{s.meta}</small>}
                </span>
                <span className="a-row a-row--tight">
                  {spec.sortable && (
                    <>
                      <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label={`Move ${s.title} up`} disabled={i === 0 || moving} onClick={() => void move(i, -1)}>
                        <Icon name="arrowUp" />
                      </button>
                      <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label={`Move ${s.title} down`} disabled={i === items.length - 1 || moving} onClick={() => void move(i, 1)}>
                        <Icon name="arrowDown" />
                      </button>
                    </>
                  )}
                  <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => setEditing(row)}>
                    Edit
                  </button>
                  <button type="button" className="a-iconbtn a-iconbtn--sm a-iconbtn--danger" aria-label={`Remove ${s.title}`} onClick={() => void remove(row)}>
                    <Icon name="trash" />
                  </button>
                </span>
              </li>
            )
          })}
        </ul>
      )}
      <ItemModal
        spec={spec}
        row={editing}
        isCustomer={isCustomer}
        onClose={() => setEditing(null)}
        onSave={async (values) => {
          const body = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim() === '' ? null : v.trim()]))
          if (editing === 'new') {
            const out = await send<Row>('post', base, { ...body, ...(spec.sortable ? { sort_order: items.length } : {}) })
            onChange([...items, out.data])
            toast.success(`${spec.noun[0].toUpperCase()}${spec.noun.slice(1)} added`)
          } else if (editing) {
            const out = await send<Row>('put', `${base}/${editing.id}`, body)
            onChange(items.map((r) => (r.id === editing.id ? { ...r, ...out.data } : r)))
            toast.success('Saved')
          }
          setEditing(null)
        }}
      />
    </Card>
  )
}

function ItemModal({ spec, row, isCustomer, onClose, onSave }: { spec: NestedSpec; row: Row | 'new' | null; isCustomer: boolean; onClose: () => void; onSave: (v: Record<string, string>) => Promise<void> }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!row) return
    setErrors({})
    setValues(
      Object.fromEntries(
        spec.fields.map((f) => {
          const raw = row === 'new' ? (f.kind === 'select' ? f.options?.[0]?.value : '') : row[f.key]
          return [f.key, f.kind === 'time' ? hm(raw) : f.kind === 'date' ? ymd(raw) : str(raw)]
        }),
      ),
    )
  }, [row, spec])

  const submit = async () => {
    const e = validateItem(spec.fields, values)
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      await onSave(values)
    } catch (err) {
      setErrors(errorsOf(err))
      toast.error('Could not save', apiError(err))
    } finally {
      setBusy(false)
    }
  }

  const set = (k: string, v: string) => setValues((p) => ({ ...p, [k]: v }))

  return (
    <Modal
      open={row !== null}
      onClose={busy ? () => undefined : onClose}
      title={row === 'new' ? `Add ${spec.noun}` : `Edit ${spec.noun}`}
      footer={
        <>
          <button type="button" className="a-btn a-btn--ghost" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="a-btn a-btn--primary" disabled={busy} onClick={() => void submit()}>
            {busy ? 'Saving…' : row === 'new' ? 'Add' : 'Save'}
          </button>
        </>
      }
    >
      <form
        className="a-form-grid"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        {spec.fields.map((f) => {
          const common = { value: values[f.key] ?? '', placeholder: f.placeholder }
          if (f.kind === 'image') {
            return (
              <div key={f.key} className={f.wide ? 'is-wide' : undefined}>
                <MediaField label={f.label} optional={!f.required} compact={spec.resource !== 'gallery'} uploadOnly={isCustomer} folder="invitations" value={values[f.key]} error={errors[f.key]} onChange={(url) => set(f.key, url)} />
              </div>
            )
          }
          return (
            <Field key={f.key} label={f.label} optional={!f.required} error={errors[f.key]} hint={f.hint} className={f.wide || f.kind === 'textarea' ? 'is-wide' : undefined}>
              {f.kind === 'textarea' ? (
                <Textarea rows={3} {...common} onChange={(e) => set(f.key, e.target.value)} />
              ) : f.kind === 'select' ? (
                <Select options={f.options ?? []} value={common.value} onChange={(e) => set(f.key, e.target.value)} />
              ) : (
                <Input
                  {...common}
                  type={f.kind === 'number' ? 'text' : f.kind ?? 'text'}
                  inputMode={f.kind === 'number' ? 'decimal' : undefined}
                  maxLength={f.max}
                  onChange={(e) => set(f.key, e.target.value)}
                />
              )}
            </Field>
          )
        })}
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}

/* ——— Design ——— */

interface ThemeOption {
  id: number
  name: string
  slug: string
  status: string
  preview_image: string | null
}

function DesignTab({ invite, isCustomer, onDirty, onSaved }: { invite: Invite; isCustomer: boolean; onDirty: (d: boolean) => void; onSaved: (i: Partial<Invite>) => void }) {
  const themes = useResource((signal) => (isCustomer ? Promise.resolve(null) : getList<ThemeOption>('/admin/themes', { sort: 'name', dir: 'asc' }, signal)), [isCustomer])
  const sourceSections = useMemo(() => [...invite.sections].sort((a, b) => a.sort_order - b.sort_order), [invite.sections])
  const tokens = invite.theme_override?.tokens?.color ?? {}
  const sourceColors = useMemo(
    () => ({
      brand: tokens.brand || invite.primary_color || '',
      accent: tokens.accent || invite.accent_color || '',
      surface: tokens.surface || '',
      ink: tokens.ink || '',
      blush: tokens.blush || '',
    }),
    [tokens.brand, tokens.accent, tokens.surface, tokens.ink, tokens.blush, invite.primary_color, invite.accent_color],
  )
  const [sections, setSections] = useState(sourceSections)
  const [colors, setColors] = useState(sourceColors)
  const [busy, setBusy] = useState<'sections' | 'colors' | 'theme' | null>(null)
  useEffect(() => setSections(sourceSections), [sourceSections])
  useEffect(() => setColors(sourceColors), [sourceColors])
  const sectionsDirty = !same(sections, sourceSections)
  const colorsDirty = !same(colors, sourceColors)
  useEffect(() => onDirty(sectionsDirty || colorsDirty), [sectionsDirty, colorsDirty, onDirty])

  const move = (i: number, dir: -1 | 1) => {
    const t = i + dir
    if (t < 0 || t >= sections.length) return
    const next = [...sections]
    ;[next[i], next[t]] = [next[t], next[i]]
    setSections(next.map((s, idx) => ({ ...s, sort_order: idx })))
  }

  const saveSections = async () => {
    setBusy('sections')
    try {
      const out = await send<Section[]>('put', `/admin/invitations/${invite.id}/sections`, { sections })
      onSaved({ sections: out.data })
      toast.success('Sections saved')
    } catch (e) {
      toast.error('Could not save sections', apiError(e))
    } finally {
      setBusy(null)
    }
  }

  const colorErrors = Object.fromEntries(Object.entries(colors).filter(([, v]) => v && !HEX.test(v)).map(([k]) => [k, 'Use a hex colour.']))

  const saveColors = async () => {
    if (Object.keys(colorErrors).length) return
    setBusy('colors')
    try {
      const existing = invite.theme_override?.tokens ?? {}
      const color = Object.fromEntries(Object.entries(colors).filter(([, v]) => v))
      const out = await send<{ invitation: Partial<Invite> & { theme_override: Invite['theme_override'] } }>('put', `/admin/invitations/${invite.id}/overrides`, {
        tokens: { ...existing, color },
        primary_color: colors.brand || null,
        accent_color: colors.accent || null,
      })
      onSaved({ theme_override: out.data.invitation.theme_override, primary_color: out.data.invitation.primary_color ?? invite.primary_color, accent_color: out.data.invitation.accent_color ?? invite.accent_color })
      toast.success('Colours saved')
    } catch (e) {
      toast.error('Could not save colours', apiError(e))
    } finally {
      setBusy(null)
    }
  }

  const assign = async (theme: ThemeOption) => {
    if (theme.id === invite.theme_id) return
    const ok = await confirm({
      title: `Switch to ${theme.name}?`,
      body: 'Sections reset to that design’s defaults. Names, photos, events and other details stay as they are.',
      confirmLabel: 'Switch design',
    })
    if (!ok) return
    setBusy('theme')
    try {
      const out = await send<Partial<Invite>>('put', `/admin/invitations/${invite.id}/catalog-theme`, { theme_id: theme.id, reset_sections: true })
      onSaved({ theme_id: theme.id, catalog_theme: out.data.catalog_theme ?? { id: theme.id, name: theme.name, slug: theme.slug }, sections: out.data.sections ?? invite.sections })
      toast.success('Design changed', theme.name)
    } catch (e) {
      toast.error('Could not change design', apiError(e))
    } finally {
      setBusy(null)
    }
  }

  const choices = (themes.data?.data ?? []).filter((t) => t.status === 'published' || t.id === invite.theme_id)

  return (
    <div className="a-stack">
      {!isCustomer && (
        <Card title="Design" description="Switching design resets section order and visibility to that design’s defaults.">
          {themes.error ? (
            <ErrorState message={themes.error} onRetry={themes.reload} />
          ) : !themes.data ? (
            <div className="a-design-grid">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} h={150} r={10} />
              ))}
            </div>
          ) : choices.length === 0 ? (
            <EmptyState icon="themes" title="No published designs">
              Publish a design in Themes to offer it here.
            </EmptyState>
          ) : (
            <div className="a-design-grid" role="radiogroup" aria-label="Design">
              {choices.map((t) => (
                <button key={t.id} type="button" role="radio" aria-checked={t.id === invite.theme_id} className={`a-design${t.id === invite.theme_id ? ' is-active' : ''}`} disabled={busy === 'theme'} onClick={() => void assign(t)}>
                  <span className="a-design__img">{t.preview_image ? <img src={t.preview_image} alt="" loading="lazy" /> : <Icon name="themes" />}</span>
                  <span className="a-design__name">
                    <strong>{t.name}</strong>
                    {t.id === invite.theme_id ? <Badge tone="ok">In use</Badge> : t.status !== 'published' && <Badge tone="muted">Draft</Badge>}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      <div className="a-split">
        <Card title="Sections" description="Turn sections on or off and set the order guests scroll through.">
          {sections.length === 0 ? (
            <EmptyState icon="layers" title="No sections">
              Pick a design to load its sections.
            </EmptyState>
          ) : (
            <ol className="a-sections">
              {sections.map((s, i) => {
                const meta = SECTION_LABELS[s.theme_section_type] ?? { label: s.theme_section_type.replace(/_/g, ' '), detail: '' }
                return (
                  <li key={s.id ?? s.theme_section_type} className={s.enabled ? '' : 'is-off'}>
                    <span className="a-sections__num">{i + 1}</span>
                    <Switch
                      checked={s.enabled}
                      label={meta.label}
                      description={meta.detail}
                      onChange={(v) => setSections((prev) => prev.map((x, idx) => (idx === i ? { ...x, enabled: v } : x)))}
                    />
                    <span className="a-row a-row--tight">
                      <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label={`Move ${meta.label} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                        <Icon name="arrowUp" />
                      </button>
                      <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label={`Move ${meta.label} down`} disabled={i === sections.length - 1} onClick={() => move(i, 1)}>
                        <Icon name="arrowDown" />
                      </button>
                    </span>
                  </li>
                )
              })}
            </ol>
          )}
          <SaveBar dirty={sectionsDirty} busy={busy === 'sections'} label="Save sections" onSave={() => void saveSections()} onReset={() => setSections(sourceSections)} />
        </Card>

        <Card title="Colours" description="Leave a colour empty to use the design’s own.">
          <div className="a-stack a-stack--tight">
            {COLOR_TOKENS.map((t) => (
              <ColorInput key={t.key} label={t.label} hint={t.hint} optional value={colors[t.key as keyof typeof colors]} fallback={t.fallback} error={colorErrors[t.key]} onChange={(v) => setColors((c) => ({ ...c, [t.key]: v }))} />
            ))}
          </div>
          <SaveBar dirty={colorsDirty} busy={busy === 'colors'} label="Save colours" onSave={() => void saveColors()} onReset={() => setColors(sourceColors)} />
        </Card>
      </div>
    </div>
  )
}

/* ——— Guests ——— */

const ATTENDANCE: Record<Rsvp['attendance'], { label: string; tone: 'ok' | 'bad' | 'wait' }> = {
  attending: { label: 'Attending', tone: 'ok' },
  not_attending: { label: 'Can’t make it', tone: 'bad' },
  maybe: { label: 'Maybe', tone: 'wait' },
}

function csvCell(v: unknown) {
  const s = str(v)
  return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s
}

function GuestsTab({ invite }: { invite: Invite }) {
  const res = useResource((signal) => getData<Rsvp[]>(`/admin/invitations/${invite.id}/rsvps`, {}, signal), [invite.id])
  const [filter, setFilter] = useState<'all' | Rsvp['attendance']>('all')
  const rows = res.data ?? []
  const attending = rows.filter((r) => r.attendance === 'attending')
  const shown = filter === 'all' ? rows : rows.filter((r) => r.attendance === filter)

  const download = () => {
    const head = ['Name', 'Email', 'Phone', 'Reply', 'Guests', 'Meal', 'Message', 'Received']
    const lines = rows.map((r) => [r.guest_name, r.email, r.phone, ATTENDANCE[r.attendance]?.label ?? r.attendance, r.guest_count, r.meal_preference, r.message, dateTime(r.created_at)].map(csvCell).join(','))
    const blob = new Blob(['\uFEFF' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${invite.slug}-rsvps.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const columns: Column<Rsvp>[] = [
    {
      key: 'guest',
      header: 'Guest',
      primary: true,
      render: (r) => (
        <span className="a-cell__text">
          <strong>{r.guest_name}</strong>
          <small>{[r.email, r.phone].filter(Boolean).join(' · ') || '—'}</small>
        </span>
      ),
    },
    { key: 'reply', header: 'Reply', render: (r) => <Badge tone={ATTENDANCE[r.attendance]?.tone ?? 'muted'}>{ATTENDANCE[r.attendance]?.label ?? r.attendance}</Badge> },
    { key: 'count', header: 'Guests', align: 'end', render: (r) => (r.attendance === 'attending' ? num(r.guest_count ?? 1) : '—') },
    { key: 'meal', header: 'Meal', hideOnMobile: true, render: (r) => r.meal_preference || <span className="a-faint">—</span> },
    { key: 'message', header: 'Message', hideOnMobile: true, render: (r) => (r.message ? <span className="a-clamp">{r.message}</span> : <span className="a-faint">—</span>) },
    { key: 'when', header: 'Received', align: 'end', render: (r) => <span className="a-nowrap a-faint" title={dateTime(r.created_at)}>{ago(r.created_at)}</span> },
  ]

  return (
    <div className="a-stack">
      <div className="a-grid-3">
        <Stat label="Replies" value={res.data ? num(rows.length) : '—'} />
        <Stat label="Guests coming" value={res.data ? num(attending.reduce((n, r) => n + (r.guest_count ?? 1), 0)) : '—'} />
        <Stat label="Can’t make it" value={res.data ? num(rows.filter((r) => r.attendance === 'not_attending').length) : '—'} />
      </div>
      <div className="a-row a-row--between">
        <Tabs
          label="Filter replies"
          value={filter}
          onChange={setFilter}
          items={[
            { value: 'all', label: 'All', count: rows.length },
            { value: 'attending', label: 'Attending', count: attending.length },
            { value: 'maybe', label: 'Maybe', count: rows.filter((r) => r.attendance === 'maybe').length },
            { value: 'not_attending', label: 'Can’t make it', count: rows.filter((r) => r.attendance === 'not_attending').length },
          ]}
        />
        <button type="button" className="a-btn a-btn--secondary" disabled={!rows.length} onClick={download}>
          <Icon name="download" />
          Download CSV
        </button>
      </div>
      <DataTable
        caption="RSVP replies"
        columns={columns}
        rows={res.data ? shown : undefined}
        rowKey={(r) => r.id}
        loading={res.loading}
        initial={res.initial}
        error={res.error}
        onRetry={res.reload}
        empty={
          <EmptyState icon="users" title={rows.length ? 'No replies in this group' : 'No replies yet'}>
            {rows.length ? 'Try another filter.' : 'Replies from the RSVP section arrive here. Share the invitation link to start collecting them.'}
          </EmptyState>
        }
      />
    </div>
  )
}

/* ——— Preview & publish ——— */

function PublishTab({ invite, isCustomer, onChanged }: { invite: Invite; isCustomer: boolean; onChanged: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [preview, setPreview] = useState<{ url: string; expires_at: string } | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [busy, setBusy] = useState(false)
  const versions = useResource((signal) => getData<PublishedVersion[]>(`/admin/invitations/${invite.id}/snapshots`, {}, signal), [invite.id])
  const live = invite.status === 'published'

  const issue = async () => {
    setPreviewError(null)
    try {
      const out = await send<{ url: string; expires_at: string }>('post', `/admin/invitations/${invite.id}/preview-token`)
      setPreview(out.data)
    } catch (e) {
      setPreviewError(apiError(e, 'Could not create a preview.'))
    }
  }

  useEffect(() => {
    void issue()
  }, [invite.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const publish = async (label: string) => {
    setBusy(true)
    try {
      const out = await send('post', `/admin/invitations/${invite.id}/publish`, isCustomer ? {} : { label })
      toast.success(isCustomer ? 'Your invitation is live' : 'Published', out.message)
      setPublishing(false)
      versions.reload()
      onChanged()
    } catch (e) {
      toast.error('Could not publish', apiError(e))
    } finally {
      setBusy(false)
    }
  }

  const restore = async (v: PublishedVersion) => {
    const ok = await confirm({
      title: 'Restore this version?',
      body: isCustomer
        ? 'Your text, photos, colours and sections go back to how they were in this version.'
        : live
          ? 'The invitation’s content goes back to this version and stays live.'
          : 'The invitation’s content goes back to this version. It stays a draft until you publish.',
      confirmLabel: 'Restore',
    })
    if (!ok) return
    try {
      await send('post', `/admin/invitations/${invite.id}/rollback`, { snapshot_id: v.id, republish: live })
      toast.success('Version restored')
      onChanged()
      void issue()
    } catch (e) {
      toast.error('Could not restore', apiError(e))
    }
  }

  const setStatus = async (next: 'draft' | 'archived') => {
    const ok = await confirm({
      title: next === 'draft' ? 'Take the invitation offline?' : 'Archive this invitation?',
      body: next === 'draft' ? 'Guests who open the link see that it isn’t available until you publish again.' : 'It goes offline and moves to the archive. You can publish it again later.',
      confirmLabel: next === 'draft' ? 'Take offline' : 'Archive',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await send('put', `/admin/invitations/${invite.id}/status`, { status: next })
      toast.success(next === 'draft' ? 'Moved to drafts' : 'Archived')
      onChanged()
    } catch (e) {
      toast.error('Could not change status', apiError(e))
    }
  }

  const liveId = live ? (versions.data?.[0]?.id ?? null) : null

  return (
    <div className="a-site">
      <div className="a-site__editor a-stack">
        <Card title="Status">
          <div className="a-stack">
            <p className="a-settings__note">
              {live
                ? `Live since ${invite.published_at ? date(invite.published_at) : 'publishing'}. Guests see saved changes straight away; publishing again keeps a version you can restore.`
                : isCustomer
                  ? 'Publish when you’re happy with the preview. Guests can open the link once it’s live.'
                  : 'Not live. Publish to make the link work for guests and to save a version you can restore.'}
            </p>
            <div className="a-row">
              <button type="button" className="a-btn a-btn--primary" disabled={busy} onClick={() => (isCustomer ? void publish('') : setPublishing(true))}>
                <Icon name="send" />
                {live ? 'Publish a new version' : 'Publish'}
              </button>
              {!isCustomer && live && (
                <button type="button" className="a-btn a-btn--ghost" onClick={() => void setStatus('draft')}>
                  Take offline
                </button>
              )}
              {!isCustomer && invite.status !== 'archived' && (
                <button type="button" className="a-btn a-btn--ghost" onClick={() => void setStatus('archived')}>
                  Archive
                </button>
              )}
            </div>
          </div>
        </Card>

        <Card title="Share a preview" description="A private link that shows the current draft. It works for one hour.">
          {previewError ? (
            <InlineNotice tone="bad" action={<button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={() => void issue()}>Try again</button>}>
              {previewError}
            </InlineNotice>
          ) : !preview ? (
            <Skeleton h={38} r={8} />
          ) : (
            <div className="a-stack a-stack--tight">
              <div className="a-row">
                <Input readOnly value={absoluteUrl(preview.url)} aria-label="Preview link" onFocus={(e) => e.currentTarget.select()} className="a-grow" />
                <CopyButton value={absoluteUrl(preview.url)} label="Copy link" />
              </div>
              <small className="a-muted">Expires {dateTime(preview.expires_at)}.</small>
            </div>
          )}
        </Card>

        <Card title="Versions" description="Each publish is kept here. Restoring replaces the current content.">
          {versions.error ? (
            <ErrorState message={versions.error} onRetry={versions.reload} />
          ) : !versions.data ? (
            <div className="a-stack a-stack--tight">
              <Skeleton h={44} r={8} />
              <Skeleton h={44} r={8} />
            </div>
          ) : (
            <VersionList versions={versions.data} liveId={liveId} onRestore={(v) => void restore(v)} emptyBody="Publishing saves a version here that you can come back to." />
          )}
        </Card>
      </div>
      <div className="a-site__preview">
        {preview ? (
          <PreviewFrame frame={frame} src={preview.url} title="Invitation preview" hint="Draft preview" />
        ) : (
          <div className="a-site__skel">
            <Skeleton w="100%" h="100%" r={10} />
          </div>
        )}
      </div>
      <PublishModal open={publishing} title="Publish invitation" busy={busy} dirty={false} onClose={() => setPublishing(false)} onPublish={(label) => void publish(label)} />
    </div>
  )
}

/* ——— Advanced (legacy palace settings) ——— */

function AdvancedTab({ invite, onDirty, onSaved }: { invite: Invite; onDirty: (d: boolean) => void; onSaved: (t: Invite['theme']) => void }) {
  const t = invite.theme ?? {}
  const source = useMemo(
    () => ({
      ring_instruction_text: str(t.ring_instruction_text),
      card_headline: str(t.card_headline),
      hall_ambiance: str(t.hall_ambiance),
      particle_intensity: str(t.particle_intensity ?? 0.6),
      enable_audio: !!t.enable_audio,
      custom_css: str(t.custom_css),
    }),
    [t.ring_instruction_text, t.card_headline, t.hall_ambiance, t.particle_intensity, t.enable_audio, t.custom_css],
  )
  const { draft: f, set, dirty, reset } = useDraft(source, onDirty)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const n = Number(f.particle_intensity)
    const e: Record<string, string> = {}
    if (Number.isNaN(n) || n < 0 || n > 2) e.particle_intensity = 'Use a number from 0 to 2.'
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const out = await send<Invite['theme']>('put', `/admin/invitations/${invite.id}/theme`, { ...f, particle_intensity: n })
      onSaved(out.data)
      toast.success('Advanced settings saved')
    } catch (err) {
      setErrors(errorsOf(err))
      toast.error('Could not save', apiError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="a-stack">
      <InlineNotice tone="info">These settings belong to the original palace experience. Most invitations don’t need them.</InlineNotice>
      <Card title="Palace experience">
        <div className="a-form-grid">
          <Field label="Ring prompt" optional hint="Text on the incoming-call screen.">
            <Input value={f.ring_instruction_text} maxLength={255} onChange={(e) => set('ring_instruction_text', e.target.value)} />
          </Field>
          <Field label="Card headline" optional>
            <Input value={f.card_headline} maxLength={255} onChange={(e) => set('card_headline', e.target.value)} />
          </Field>
          <Field label="Hall ambience" optional hint="Name of the ambient sound set.">
            <Input value={f.hall_ambiance} maxLength={50} onChange={(e) => set('hall_ambiance', e.target.value)} />
          </Field>
          <Field label="Petal density" error={errors.particle_intensity} hint="0 turns petals off; 1 is normal; 2 is the most.">
            <Input type="number" step="0.1" min={0} max={2} value={f.particle_intensity} onChange={(e) => set('particle_intensity', e.target.value)} />
          </Field>
          <div className="is-wide">
            <Switch checked={f.enable_audio} onChange={(v) => set('enable_audio', v)} label="Ambient audio" description="Plays the hall ambience after the guest opens the invitation." />
          </div>
          <Field label="Custom CSS" optional className="is-wide" hint="Applied to this invitation only. Test on a phone before publishing." error={errors.custom_css}>
            <Textarea rows={6} className="a-mono" spellCheck={false} value={f.custom_css} onChange={(e) => set('custom_css', e.target.value)} />
          </Field>
        </div>
      </Card>
      <SaveBar dirty={dirty} busy={busy} onSave={() => void save()} onReset={() => (reset(), setErrors({}))} />
    </div>
  )
}