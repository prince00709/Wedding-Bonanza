import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { confirm, toast } from '../ui/feedback'
import { Badge, ErrorState, Field, Input, InlineNotice, PageHeader, Skeleton, Switch, Tabs, Textarea } from '../ui/kit'
import { PreviewFrame } from '../ui/PreviewFrame'
import { PublishModal, VersionList, type PublishedVersion } from '../ui/publishing'
import { apiError, getData, send } from '../lib/http'
import { useResource, useUnsavedWarning } from '../lib/hooks'
import { MediaField } from '../media/MediaField'

type Content = Record<string, unknown>

interface SiteSection {
  id?: number
  theme_section_type: string
  enabled: boolean
  sort_order: number
  layout_variant?: string | null
  content: Content | null
  style?: unknown
  visibility?: unknown
  media_refs?: unknown
}

interface SiteMeta {
  seo?: { title?: string; description?: string; image?: string }
  social?: Record<string, string>
  hero?: { image?: string }
}

type Snapshot = PublishedVersion

interface SiteAdmin {
  settings: { id: number; status: 'draft' | 'published'; meta: SiteMeta | null }
  sections: SiteSection[]
  snapshots: Snapshot[]
  live_snapshot_id: number | null
  has_unpublished_changes: boolean
}

interface Draft {
  sections: SiteSection[]
  meta: SiteMeta
}

type ListItem = { title: string; body: string }

type FieldDef =
  | { key: string; kind: 'headline'; label: string; max: number }
  | { key: string; kind: 'text'; label: string; max: number; hint?: string; required?: boolean }
  | { key: string; kind: 'textarea'; label: string; max: number; hint?: string }
  | { key: string; kind: 'link'; label: string; hint?: string }
  | { key: string; kind: 'list'; label: string; itemLabel: string; max: number }

interface SectionDef {
  label: string
  description: string
  target: string
  fields: FieldDef[]
}

const HEADLINE = (max = 90): FieldDef => ({ key: 'headline', kind: 'headline', label: 'Headline', max })

const SECTION_DEFS: Record<string, SectionDef> = {
  hero: {
    label: 'Opening film',
    description: 'The first screen, laid over the palace film.',
    target: 'top',
    fields: [
      HEADLINE(),
      { key: 'subcopy', kind: 'textarea', label: 'Introduction', max: 260 },
      { key: 'cta_label', kind: 'text', label: 'Button label', max: 40, required: true },
      { key: 'cta_href', kind: 'link', label: 'Button link', hint: 'A page on this site such as /samples, or a full https:// address.' },
    ],
  },
  value_props: {
    label: 'Why couples choose us',
    description: 'Three short reasons on the paper section.',
    target: 'values-title',
    fields: [HEADLINE(), { key: 'items', kind: 'list', label: 'Reasons', itemLabel: 'Reason', max: 6 }],
  },
  theme_showcase: {
    label: 'Theme worlds',
    description: 'Introduces the published themes. The cards come from Themes.',
    target: 'worlds-title',
    fields: [HEADLINE(), { key: 'body', kind: 'textarea', label: 'Introduction', max: 260 }],
  },
  how_it_works: {
    label: 'How it works',
    description: 'The numbered steps from choosing a design to sharing the link.',
    target: 'steps-title',
    fields: [HEADLINE(), { key: 'steps', kind: 'list', label: 'Steps', itemLabel: 'Step', max: 6 }],
  },
  pricing_or_cta: {
    label: 'Closing call to action',
    description: 'The last full screen before the footer.',
    target: 'finale-title',
    fields: [
      HEADLINE(),
      { key: 'cta_label', kind: 'text', label: 'Button label', max: 40 },
      { key: 'cta_href', kind: 'link', label: 'Button link', hint: 'Leave empty to show only the store buttons. Links into /admin are never shown to visitors.' },
    ],
  },
  footer: {
    label: 'Footer',
    description: 'The line under the wordmark on every marketing page.',
    target: 'footer',
    fields: [{ key: 'text', kind: 'textarea', label: 'Footer line', max: 200 }],
  },
}

/** The home page in reading order. Fixed rows are built from live data and have no copy to edit. */
const OUTLINE: ({ type: string } | { fixed: string; note: string })[] = [
  { type: 'hero' },
  { fixed: 'Guest journey', note: 'The call, terrace, RSVP and ring scenes. Always shown.' },
  { type: 'value_props' },
  { type: 'theme_showcase' },
  { type: 'how_it_works' },
  { fixed: 'Prices', note: 'Pulled from Designs & pricing. Always shown.' },
  { type: 'pricing_or_cta' },
  { type: 'footer' },
]

const SOCIAL: { key: string; label: string; placeholder: string }[] = [
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/weddingbonanza' },
  { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/weddingbonanza' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@weddingbonanza' },
  { key: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@weddingbonanza' },
  { key: 'whatsapp', label: 'WhatsApp', placeholder: 'https://wa.me/8801XXXXXXXXX' },
  { key: 'email', label: 'Email', placeholder: 'hello@example.com' },
]

type Tab = 'content' | 'seo' | 'versions'

const str = (v: unknown) => (typeof v === 'string' ? v : '')

function normalise(data: SiteAdmin): Draft {
  return {
    sections: [...data.sections].sort((a, b) => a.sort_order - b.sort_order).map((s) => ({ ...s, content: s.content ?? {} })),
    meta: { seo: { ...(data.settings.meta?.seo ?? {}) }, social: { ...(data.settings.meta?.social ?? {}) }, hero: { ...(data.settings.meta?.hero ?? {}) } },
  }
}

function validate(draft: Draft) {
  const errors: Record<string, string> = {}
  for (const s of draft.sections) {
    const def = SECTION_DEFS[s.theme_section_type]
    if (!def || !s.enabled) continue
    const c = s.content ?? {}
    for (const f of def.fields) {
      const id = `${s.theme_section_type}.${f.key}`
      const v = str(c[f.key]).trim()
      if (f.kind === 'headline' && !v) errors[id] = 'Add a headline.'
      if ((f.kind === 'text' || f.kind === 'textarea' || f.kind === 'headline') && v.length > f.max) errors[id] = `Keep this under ${f.max} characters.`
      if (f.kind === 'text' && f.required && !v) errors[id] = `Add a ${f.label.toLowerCase()}.`
      if (f.kind === 'link' && v && !/^(\/(?!\/)|https:\/\/)/.test(v)) errors[id] = 'Start with / for a page on this site, or https:// for another site.'
      if (f.kind === 'list') {
        const items = (Array.isArray(c[f.key]) ? c[f.key] : []) as ListItem[]
        if (items.some((it) => !str(it?.title).trim())) errors[id] = `Every ${f.itemLabel.toLowerCase()} needs a title.`
      }
    }
  }
  const seo = draft.meta.seo ?? {}
  if (str(seo.title).length > 70) errors['seo.title'] = 'Search engines cut titles after about 70 characters.'
  if (str(seo.description).length > 170) errors['seo.description'] = 'Keep the description under 170 characters.'
  for (const { key } of SOCIAL) {
    const v = str(draft.meta.social?.[key]).trim()
    if (!v) continue
    if (key === 'email' ? !/^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/i.test(v) : !/^https:\/\//i.test(v)) {
      errors[`social.${key}`] = key === 'email' ? 'Enter a valid email address.' : 'Use the full address, starting with https://'
    }
  }
  return errors
}

function serverErrors(err: unknown): Record<string, string> {
  const raw = (err as { response?: { data?: { errors?: Record<string, string[]> } } })?.response?.data?.errors ?? {}
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.replace(/^meta\./, ''), v[0]]))
}

export function MarketingSitePage() {
  const res = useResource((signal) => getData<SiteAdmin>('/admin/site', {}, signal), [])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saved, setSaved] = useState('')
  const [tab, setTab] = useState<Tab>('content')
  const [open, setOpen] = useState<string | null>('hero')
  const [busy, setBusy] = useState<'save' | 'publish' | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [remoteErrors, setRemoteErrors] = useState<Record<string, string>>({})
  const frame = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    if (!res.data) return
    const next = normalise(res.data)
    setDraft(next)
    setSaved(JSON.stringify(next))
  }, [res.data])

  const dirty = !!draft && JSON.stringify(draft) !== saved
  useUnsavedWarning(dirty)
  const errors = useMemo(() => ({ ...(draft ? validate(draft) : {}), ...remoteErrors }), [draft, remoteErrors])
  const errorCount = Object.keys(errors).length
  const err = (id: string) => (showErrors || remoteErrors[id] ? errors[id] : undefined)

  const pushPreview = useCallback(() => {
    if (draft) frame.current?.contentWindow?.postMessage({ type: 'wb-site-draft', sections: draft.sections, meta: draft.meta }, window.location.origin)
  }, [draft])

  useEffect(() => {
    const id = window.setTimeout(pushPreview, 250)
    return () => window.clearTimeout(id)
  }, [pushPreview])

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === 'wb-site-preview-ready') pushPreview()
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [pushPreview])

  const focusPreview = (type: string) => {
    const target = SECTION_DEFS[type]?.target
    if (target) frame.current?.contentWindow?.postMessage({ type: 'wb-site-focus', target }, window.location.origin)
  }

  const updateSection = (type: string, patch: Partial<SiteSection>) => {
    setRemoteErrors({})
    setDraft((d) => (d ? { ...d, sections: d.sections.map((s) => (s.theme_section_type === type ? { ...s, ...patch } : s)) } : d))
  }
  const updateContent = (type: string, key: string, value: unknown) => {
    const current = draft?.sections.find((s) => s.theme_section_type === type)
    updateSection(type, { content: { ...(current?.content ?? {}), [key]: value } })
  }
  const addSection = (type: string) => {
    setDraft((d) => (d ? { ...d, sections: [...d.sections, { theme_section_type: type, enabled: true, sort_order: d.sections.length, content: {} }] } : d))
    setOpen(type)
  }
  const updateMeta = (group: 'seo' | 'social', key: string, value: string) => {
    setRemoteErrors({})
    setDraft((d) => (d ? { ...d, meta: { ...d.meta, [group]: { ...(d.meta[group] ?? {}), [key]: value } } } : d))
  }

  const save = async (quiet = false) => {
    if (!draft) return false
    if (errorCount > 0) {
      setShowErrors(true)
      const first = Object.keys(errors)[0]
      if (first.startsWith('seo.') || first.startsWith('social.')) setTab('seo')
      else {
        setTab('content')
        setOpen(first.split('.')[0])
      }
      toast.error('Some fields need attention', `${errorCount} ${errorCount === 1 ? 'field needs' : 'fields need'} fixing before saving.`)
      return false
    }
    setBusy('save')
    try {
      const social = Object.fromEntries(Object.entries(draft.meta.social ?? {}).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v))
      await send('put', '/admin/site/sections', { sections: draft.sections.map((s, i) => ({ ...s, sort_order: i })) })
      await send('put', '/admin/site/settings', { meta: { seo: draft.meta.seo ?? {}, social, hero: draft.meta.hero ?? {} } })
      if (!quiet) toast.success('Draft saved', 'Visitors still see the live version until you publish.')
      res.reload()
      return true
    } catch (e) {
      const fields = serverErrors(e)
      setRemoteErrors(fields)
      if (Object.keys(fields).length) setTab('seo')
      toast.error('Could not save the draft', apiError(e, 'Please try again.'))
      return false
    } finally {
      setBusy(null)
    }
  }

  const publish = async (label: string) => {
    if (dirty && !(await save(true))) return
    setBusy('publish')
    try {
      await send('post', '/admin/site/publish', { label: label.trim() || undefined })
      toast.success('Site published', 'The home page now shows this version.')
      setPublishing(false)
      res.reload()
    } catch (e) {
      toast.error('Could not publish', apiError(e, 'Please try again.'))
    } finally {
      setBusy(null)
    }
  }

  const restore = async (snap: Snapshot) => {
    const ok = await confirm({
      title: `Restore “${snap.label || `Version ${snap.id}`}”?`,
      body: dirty
        ? 'Your unsaved edits will be discarded and the draft replaced with this version. The live site does not change until you publish.'
        : 'The draft will be replaced with this version. The live site does not change until you publish.',
      confirmLabel: 'Restore to draft',
      tone: dirty ? 'danger' : 'default',
    })
    if (!ok) return
    try {
      await send('post', '/admin/site/rollback', { snapshot_id: snap.id })
      toast.success('Version restored to the draft', 'Review it in the preview, then publish.')
      setRemoteErrors({})
      res.reload()
    } catch (e) {
      toast.error('Could not restore this version', apiError(e, 'Please try again.'))
    }
  }

  const data = res.data
  const unpublished = dirty || !!data?.has_unpublished_changes
  const status = !data ? null : dirty ? (
    <Badge tone="wait">Unsaved edits</Badge>
  ) : unpublished ? (
    <Badge tone="wait">Draft differs from live</Badge>
  ) : (
    <Badge tone="ok">Live is up to date</Badge>
  )

  return (
    <div className="a-page">
      <PageHeader
        title="Marketing site"
        description="The public home page. Edit the copy, check it in the preview, then publish. Visitors only see published versions."
        actions={
          <>
            {status}
            <a className="a-btn a-btn--ghost" href="/" target="_blank" rel="noreferrer">
              <Icon name="external" />
              View live
            </a>
            <button type="button" className="a-btn a-btn--secondary" disabled={!dirty || busy !== null} onClick={() => void save()}>
              {busy === 'save' ? 'Saving…' : 'Save draft'}
            </button>
            <button type="button" className="a-btn a-btn--primary" disabled={!data || !unpublished || busy !== null} onClick={() => setPublishing(true)}>
              <Icon name="send" />
              Publish
            </button>
          </>
        }
      />

      {res.error && !data ? (
        <ErrorState message={res.error} onRetry={res.reload} />
      ) : (
        <div className="a-site">
          <div className="a-site__editor">
            <Tabs<Tab>
              label="Editor sections"
              value={tab}
              onChange={setTab}
              items={[
                { value: 'content', label: 'Page content' },
                { value: 'seo', label: 'Search & sharing' },
                { value: 'versions', label: 'Versions', count: data?.snapshots.length },
              ]}
            />

            {data && !data.live_snapshot_id && (
              <InlineNotice tone="wait">Nothing has been published yet, so visitors see the working draft. Publish once to lock a version.</InlineNotice>
            )}

            {!draft ? (
              <div className="a-stack">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} h={56} r={10} />
                ))}
              </div>
            ) : tab === 'content' ? (
              <ol className="a-outline">
                {OUTLINE.map((row) => {
                  if ('fixed' in row) {
                    return (
                      <li key={row.fixed} className="a-outline__item is-fixed">
                        <div className="a-outline__head">
                          <Icon name="lock" />
                          <span className="a-outline__title">
                            <strong>{row.fixed}</strong>
                            <small>{row.note}</small>
                          </span>
                        </div>
                      </li>
                    )
                  }
                  const def = SECTION_DEFS[row.type]
                  const section = draft.sections.find((s) => s.theme_section_type === row.type)
                  const isOpen = open === row.type && !!section
                  const sectionErrors = Object.keys(errors).filter((k) => k.startsWith(`${row.type}.`)).length
                  return (
                    <li key={row.type} className={`a-outline__item${isOpen ? ' is-open' : ''}${section && !section.enabled ? ' is-hidden' : ''}`}>
                      <div className="a-outline__head">
                        <button
                          type="button"
                          className="a-outline__toggle"
                          aria-expanded={isOpen}
                          disabled={!section}
                          onClick={() => {
                            setOpen(isOpen ? null : row.type)
                            if (!isOpen) focusPreview(row.type)
                          }}
                        >
                          <Icon name={isOpen ? 'chevronDown' : 'chevronRight'} />
                          <span className="a-outline__title">
                            <strong>{def.label}</strong>
                            <small>{section ? (section.enabled ? def.description : 'Hidden from visitors') : 'Not on the page yet'}</small>
                          </span>
                          {showErrors && sectionErrors > 0 && <Badge tone="bad">{sectionErrors === 1 ? '1 issue' : `${sectionErrors} issues`}</Badge>}
                        </button>
                        {section ? (
                          <Switch label={<span className="a-sr">Show {def.label}</span>} checked={section.enabled} onChange={(v) => updateSection(row.type, { enabled: v })} />
                        ) : (
                          <button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={() => addSection(row.type)}>
                            <Icon name="plus" />
                            Add
                          </button>
                        )}
                      </div>
                      {isOpen && section && (
                        <div className="a-outline__body">
                          {def.fields.map((f) => (
                            <SectionField key={f.key} field={f} value={section.content?.[f.key]} error={err(`${row.type}.${f.key}`)} onChange={(v) => updateContent(row.type, f.key, v)} />
                          ))}
                        </div>
                      )}
                    </li>
                  )
                })}
                {draft.sections
                  .filter((s) => !SECTION_DEFS[s.theme_section_type])
                  .map((s) => (
                    <li key={s.theme_section_type} className="a-outline__item is-fixed">
                      <div className="a-outline__head">
                        <Icon name="layers" />
                        <span className="a-outline__title">
                          <strong>{s.theme_section_type}</strong>
                          <small>Saved content the current home page does not display. It is kept as is.</small>
                        </span>
                      </div>
                    </li>
                  ))}
              </ol>
            ) : tab === 'seo' ? (
              <SeoPanel meta={draft.meta} err={err} onChange={updateMeta} />
            ) : (
              <VersionList
                versions={data?.snapshots ?? []}
                liveId={data?.live_snapshot_id ?? null}
                onRestore={restore}
                emptyBody="Each time you publish, the page is saved here as a version. You can restore any version into the draft later."
              />
            )}
          </div>

          <PreviewFrame frame={frame} src="/?preview=1" title="Home page preview" hint={dirty ? 'Showing unsaved edits' : 'Showing the saved draft'} />
        </div>
      )}

      <PublishModal open={publishing} title="Publish the home page" busy={busy === 'publish' || busy === 'save'} dirty={dirty} onClose={() => setPublishing(false)} onPublish={publish} />
    </div>
  )
}

function SectionField({ field, value, error, onChange }: { field: FieldDef; value: unknown; error?: string; onChange: (v: unknown) => void }) {
  const text = str(value)
  if (field.kind === 'headline') {
    const shown = text.replace(/\|/g, '\n')
    return (
      <Field label={field.label} error={error} counter={{ value: shown.length, max: field.max }} hint="Each line shows as its own row. Wrap words in *asterisks* for the gold italic accent.">
        <Textarea rows={2} value={shown} onChange={(e) => onChange(e.target.value.replace(/\r?\n/g, '|'))} />
      </Field>
    )
  }
  if (field.kind === 'text') {
    return (
      <Field label={field.label} error={error} hint={field.hint}>
        <Input value={text} maxLength={field.max} onChange={(e) => onChange(e.target.value)} />
      </Field>
    )
  }
  if (field.kind === 'textarea') {
    return (
      <Field label={field.label} error={error} hint={field.hint} counter={{ value: text.length, max: field.max }}>
        <Textarea rows={3} value={text} onChange={(e) => onChange(e.target.value)} />
      </Field>
    )
  }
  if (field.kind === 'link') {
    return (
      <Field label={field.label} error={error} hint={field.hint} optional>
        <Input value={text} placeholder="/samples" inputMode="url" spellCheck={false} onChange={(e) => onChange(e.target.value.trim())} />
      </Field>
    )
  }
  return <ListEditor field={field} value={(Array.isArray(value) ? value : []) as ListItem[]} error={error} onChange={onChange} />
}

function ListEditor({ field, value, error, onChange }: { field: Extract<FieldDef, { kind: 'list' }>; value: ListItem[]; error?: string; onChange: (v: ListItem[]) => void }) {
  const set = (i: number, patch: Partial<ListItem>) => onChange(value.map((it, k) => (k === i ? { ...it, ...patch } : it)))
  const move = (i: number, by: number) => {
    const next = [...value]
    const [item] = next.splice(i, 1)
    next.splice(i + by, 0, item)
    onChange(next)
  }
  return (
    <fieldset className="a-fieldset">
      <legend>
        {field.label}
        <small>
          {value.length}/{field.max}
        </small>
      </legend>
      {value.length === 0 && <p className="a-muted">No {field.label.toLowerCase()} yet. The page shows its built-in copy until you add one.</p>}
      <ol className="a-items">
        {value.map((it, i) => (
          <li key={i} className="a-items__row">
            <span className="a-items__num">{i + 1}</span>
            <div className="a-stack a-stack--tight">
              <Input value={str(it.title)} maxLength={80} placeholder="Title" aria-label={`${field.itemLabel} ${i + 1} title`} onChange={(e) => set(i, { title: e.target.value })} />
              <Textarea rows={2} value={str(it.body)} maxLength={240} placeholder="One or two sentences" aria-label={`${field.itemLabel} ${i + 1} text`} onChange={(e) => set(i, { body: e.target.value })} />
            </div>
            <div className="a-items__actions">
              <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                <Icon name="arrowUp" />
              </button>
              <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label="Move down" disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                <Icon name="arrowDown" />
              </button>
              <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label={`Remove ${field.itemLabel.toLowerCase()} ${i + 1}`} onClick={() => onChange(value.filter((_, k) => k !== i))}>
                <Icon name="trash" />
              </button>
            </div>
          </li>
        ))}
      </ol>
      {error && <span className="a-field__error">{error}</span>}
      {value.length < field.max && (
        <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => onChange([...value, { title: '', body: '' }])}>
          <Icon name="plus" />
          Add {field.itemLabel.toLowerCase()}
        </button>
      )}
    </fieldset>
  )
}

function SeoPanel({ meta, err, onChange }: { meta: SiteMeta; err: (id: string) => string | undefined; onChange: (group: 'seo' | 'social', key: string, value: string) => void }) {
  const seo = meta.seo ?? {}
  const title = str(seo.title)
  const description = str(seo.description)
  const shownTitle = `${title || 'Cinematic wedding invitations'} · Wedding Bonanza`
  const shownDescription = description || 'Luxury digital wedding invitations with cinematic 3D openings, RSVPs and one link to share on WhatsApp and Messenger.'
  return (
    <div className="a-stack a-stack--lg">
      <section className="a-fieldset">
        <h3 className="a-fieldset__title">Search results</h3>
        <Field label="Page title" optional error={err('seo.title')} counter={{ value: title.length, max: 70 }} hint="Shown in the browser tab and as the search result headline.">
          <Input value={title} placeholder="Cinematic wedding invitations" onChange={(e) => onChange('seo', 'title', e.target.value)} />
        </Field>
        <Field label="Description" optional error={err('seo.description')} counter={{ value: description.length, max: 170 }} hint="One or two sentences under the search result headline.">
          <Textarea rows={3} value={description} onChange={(e) => onChange('seo', 'description', e.target.value)} />
        </Field>
        <div className="a-serp" aria-label="Search result preview">
          <span className="a-serp__url">{window.location.host} › home</span>
          <strong className="a-serp__title">{shownTitle}</strong>
          <p className="a-serp__desc">{shownDescription}</p>
        </div>
      </section>

      <section className="a-fieldset">
        <h3 className="a-fieldset__title">Link preview</h3>
        <MediaField
          label="Share image"
          optional
          folder="marketing"
          aspect="1.91 / 1"
          value={seo.image}
          error={err('seo.image')}
          hint="Shown when the link is shared on WhatsApp, Facebook or Messenger. 1200 × 630 works best."
          onChange={(url) => onChange('seo', 'image', url)}
        />
        <div className="a-sharecard" aria-label="Shared link preview">
          <div className="a-sharecard__img">{seo.image ? <img src={seo.image} alt="" /> : <span>Default palace image</span>}</div>
          <div className="a-sharecard__body">
            <small>{window.location.host}</small>
            <strong>{shownTitle}</strong>
            <p>{shownDescription}</p>
          </div>
        </div>
      </section>

      <section className="a-fieldset">
        <h3 className="a-fieldset__title">Social links</h3>
        <p className="a-muted">Filled links appear in a Follow column in the site footer. Leave a field empty to hide it.</p>
        <div className="a-form-grid">
          {SOCIAL.map(({ key, label, placeholder }) => {
            const raw = str(meta.social?.[key])
            const isEmail = key === 'email'
            return (
              <Field key={key} label={label} optional error={err(`social.${key}`)}>
                <Input
                  type={isEmail ? 'email' : 'url'}
                  inputMode={isEmail ? 'email' : 'url'}
                  spellCheck={false}
                  placeholder={placeholder}
                  value={isEmail ? raw.replace(/^mailto:/i, '') : raw}
                  onChange={(e) => {
                    const v = e.target.value.trim()
                    onChange('social', key, isEmail && v ? `mailto:${v}` : v)
                  }}
                />
              </Field>
            )
          })}
        </div>
      </section>
    </div>
  )
}

