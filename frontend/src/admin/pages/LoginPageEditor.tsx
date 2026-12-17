import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { Icon } from '../ui/Icon'
import { confirm, toast } from '../ui/feedback'
import { Badge, ErrorState, Field, Input, PageHeader, Segmented, Select, Skeleton, Switch, Tabs, Textarea } from '../ui/kit'
import { PreviewFrame } from '../ui/PreviewFrame'
import { ColorInput, HEX } from '../ui/ColorInput'
import { PublishModal, VersionList, type PublishedVersion } from '../ui/publishing'
import { apiError, getData, send } from '../lib/http'
import { useResource, useUnsavedWarning } from '../lib/hooks'
import { MediaField } from '../media/MediaField'
import { mergeLoginAppearance, resolveMediaUrl, type LoginAppearanceConfig, type LoginNavLink } from '../../types/loginAppearance'

interface LoginAdmin {
  appearance: { id: number; status: 'draft' | 'published'; config: Partial<LoginAppearanceConfig>; updated_at: string | null }
  snapshots: PublishedVersion[]
}

type Tab = 'brand' | 'image' | 'signin' | 'chrome' | 'style' | 'versions'
type Errors = Record<string, string>

const HREF = /^(\/(?!\/)|https:\/\/|mailto:|tel:|#)/i
const BRAND_FONTS = [
  { value: 'fraktur', label: 'Wedding blackletter' },
  { value: 'display', label: 'Cormorant serif' },
  { value: 'script', label: 'Script' },
  { value: 'sans', label: 'Outfit sans' },
  { value: 'custom', label: 'Custom CSS font…' },
]

const TYPE_FONTS = [
  { value: '', label: 'Default' },
  { value: 'var(--font-display)', label: 'Cormorant Garamond' },
  { value: 'var(--font-serif)', label: 'Playfair Display' },
  { value: 'var(--font-sans)', label: 'Outfit' },
]

const GRADIENTS = [
  { value: 'linear-gradient(180deg, transparent 28%, rgba(11, 7, 8, 0.88) 100%)', label: 'Darken the bottom' },
  { value: 'linear-gradient(0deg, transparent 40%, rgba(11, 7, 8, 0.8) 100%)', label: 'Darken the top' },
  { value: 'linear-gradient(90deg, rgba(11, 7, 8, 0.75) 0%, transparent 60%)', label: 'Darken the left' },
  { value: 'none', label: 'No gradient' },
]

const COLORS: { key: keyof LoginAppearanceConfig['appearance']['colors']; label: string; hint: string; optional?: boolean }[] = [
  { key: 'black', label: 'Background', hint: 'Page behind the form' },
  { key: 'charcoal', label: 'Surface', hint: 'Fields and cards' },
  { key: 'ivory', label: 'Text', hint: 'Headings and labels' },
  { key: 'champagne', label: 'Gold', hint: 'Buttons and rules' },
  { key: 'champagne_bright', label: 'Gold highlight', hint: 'Hover and accents' },
  { key: 'burgundy', label: 'Burgundy', hint: 'Glows and the brand mark' },
  { key: 'accent', label: 'Button colour', hint: 'Solid and outline buttons', optional: true },
]

const RADII = [
  { value: '4', label: 'Square' },
  { value: '12', label: 'Rounded' },
  { value: '999', label: 'Pill' },
]

function brandFont(c: LoginAppearanceConfig) {
  const t = c.brand.text_style
  if (t.font_family !== 'custom') return t.font_family
  if (t.custom_font === 'var(--font-fraktur)') return 'fraktur'
  if (t.custom_font === 'var(--font-script)') return 'script'
  return 'custom'
}

function validate(c: LoginAppearanceConfig): Errors {
  const e: Errors = {}
  if (!c.auth.headline.trim()) e['auth.headline'] = 'Add a headline.'
  if (!c.auth.submit_label.trim()) e['auth.submit_label'] = 'The sign-in button needs a label.'
  if (c.brand.mode !== 'text' && !c.brand.logo_url) e['brand.logo_url'] = 'Choose a logo, or switch the brand to text.'
  if (c.brand.mode !== 'logo' && !c.brand.text.trim()) e['brand.text'] = 'Add the brand name.'
  if (c.auth.request_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.auth.request_email)) e['auth.request_email'] = 'Enter a valid email address.'
  for (const [path, value] of [
    ['auth.return_href', c.auth.return_href],
    ['nav.primary_cta_href', c.nav.primary_cta_href],
  ] as const) {
    if (value && !HREF.test(value)) e[path] = 'Start with / for a page on this site, or https:// for another site.'
  }
  for (const group of ['nav', 'footer'] as const) {
    c[group].links.forEach((l, i) => {
      if (!l.label.trim()) e[`${group}.links`] = `Link ${i + 1} needs a label.`
      else if (!HREF.test(l.href)) e[`${group}.links`] = `“${l.label}” needs a link starting with / or https://`
    })
  }
  for (const { key, optional } of COLORS) {
    const v = c.appearance.colors[key]
    if ((v || !optional) && !HEX.test(v) && !/^rgba?\(/.test(v)) e[`colors.${key}`] = 'Use a hex colour such as #C5A059.'
  }
  return e
}

export function LoginPageEditor() {
  const res = useResource((signal) => getData<LoginAdmin>('/admin/login-appearance', {}, signal), [])
  const [draft, setDraft] = useState<LoginAppearanceConfig | null>(null)
  const [saved, setSaved] = useState('')
  const [tab, setTab] = useState<Tab>('brand')
  const [busy, setBusy] = useState<'save' | 'publish' | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    if (!res.data) return
    const next = mergeLoginAppearance(res.data.appearance.config)
    setDraft(next)
    setSaved(JSON.stringify(next))
  }, [res.data])

  const dirty = !!draft && JSON.stringify(draft) !== saved
  useUnsavedWarning(dirty)
  const errors = useMemo(() => (draft ? validate(draft) : {}), [draft])
  const errorCount = Object.keys(errors).length
  const err = (id: string) => (showErrors ? errors[id] : undefined)

  const pushPreview = useCallback(() => {
    if (draft) frame.current?.contentWindow?.postMessage({ type: 'wb-login-draft', config: draft }, window.location.origin)
  }, [draft])

  useEffect(() => {
    const id = window.setTimeout(pushPreview, 200)
    return () => window.clearTimeout(id)
  }, [pushPreview])

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === 'wb-login-preview-ready') pushPreview()
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [pushPreview])

  /** Write one value at a dotted path, e.g. set('hero.copy.headline', 'Hello'). */
  const set = (path: string, value: unknown) =>
    setDraft((d) => {
      if (!d) return d
      const next = structuredClone(d) as unknown as Record<string, unknown>
      const keys = path.split('.')
      let node = next
      for (const k of keys.slice(0, -1)) node = node[k] as Record<string, unknown>
      node[keys[keys.length - 1]] = value
      return next as unknown as LoginAppearanceConfig
    })

  const save = async (quiet = false) => {
    if (!draft) return false
    if (errorCount > 0) {
      setShowErrors(true)
      const first = Object.keys(errors)[0]
      setTab(first.startsWith('brand') ? 'brand' : first.startsWith('auth') ? 'signin' : first.startsWith('colors') ? 'style' : 'chrome')
      toast.error('Some fields need attention', `${errorCount} ${errorCount === 1 ? 'field needs' : 'fields need'} fixing before saving.`)
      return false
    }
    setBusy('save')
    try {
      await send('put', '/admin/login-appearance', { config: draft, status: 'draft' })
      if (!quiet) toast.success('Draft saved', 'The live login page does not change until you publish.')
      res.reload()
      return true
    } catch (e) {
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
      await send('post', '/admin/login-appearance/publish', { label: label.trim() || undefined })
      toast.success('Login page published', 'Everyone signing in now sees this version.')
      setPublishing(false)
      res.reload()
    } catch (e) {
      toast.error('Could not publish', apiError(e, 'Please try again.'))
    } finally {
      setBusy(null)
    }
  }

  const restore = async (v: PublishedVersion) => {
    const ok = await confirm({
      title: `Restore “${v.label || `Version ${v.id}`}”?`,
      body: `The draft will be replaced with this version${dirty ? ' and your unsaved edits discarded' : ''}. The live login page does not change until you publish.`,
      confirmLabel: 'Restore to draft',
      tone: dirty ? 'danger' : 'default',
    })
    if (!ok) return
    try {
      await send('post', '/admin/login-appearance/rollback', { snapshot_id: v.id })
      toast.success('Version restored to the draft', 'Check it in the preview, then publish.')
      res.reload()
    } catch (e) {
      toast.error('Could not restore this version', apiError(e, 'Please try again.'))
    }
  }

  const reset = async () => {
    const ok = await confirm({
      title: 'Reset the draft to the original design?',
      body: 'Every setting on this page returns to the built-in default. The live login page does not change until you publish.',
      confirmLabel: 'Reset draft',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await send('post', '/admin/login-appearance/reset')
      toast.success('Draft reset to the original design')
      res.reload()
    } catch (e) {
      toast.error('Could not reset the draft', apiError(e, 'Please try again.'))
    }
  }

  const data = res.data
  const liveId = data?.snapshots[0]?.id ?? null
  const unpublished = dirty || data?.appearance.status === 'draft'
  const tabErrors = (prefixes: string[]) => (showErrors ? Object.keys(errors).filter((k) => prefixes.some((p) => k.startsWith(p))).length : 0)

  return (
    <div className="a-page">
      <PageHeader
        title="Login page"
        description="What the team sees at the studio sign-in. Changes stay in the draft until you publish."
        actions={
          <>
            {data && (dirty ? <Badge tone="wait">Unsaved edits</Badge> : unpublished ? <Badge tone="wait">Draft differs from live</Badge> : <Badge tone="ok">Live is up to date</Badge>)}
            <a className="a-btn a-btn--ghost" href="/admin/login" target="_blank" rel="noreferrer">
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
              label="Login page settings"
              value={tab}
              onChange={setTab}
              items={[
                { value: 'brand', label: 'Brand', count: tabErrors(['brand']) || undefined },
                { value: 'image', label: 'Image' },
                { value: 'signin', label: 'Sign-in', count: tabErrors(['auth']) || undefined },
                { value: 'chrome', label: 'Header & footer', count: tabErrors(['nav', 'footer']) || undefined },
                { value: 'style', label: 'Style', count: tabErrors(['colors']) || undefined },
                { value: 'versions', label: 'Versions', count: data?.snapshots.length },
              ]}
            />

            {!draft ? (
              <div className="a-stack">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} h={72} r={10} />
                ))}
              </div>
            ) : tab === 'brand' ? (
              <BrandPanel c={draft} set={set} err={err} />
            ) : tab === 'image' ? (
              <ImagePanel c={draft} set={set} />
            ) : tab === 'signin' ? (
              <SignInPanel c={draft} set={set} err={err} />
            ) : tab === 'chrome' ? (
              <ChromePanel c={draft} set={set} err={err} />
            ) : tab === 'style' ? (
              <StylePanel c={draft} set={set} err={err} />
            ) : (
              <div className="a-stack">
                <VersionList
                  versions={data?.snapshots ?? []}
                  liveId={liveId}
                  onRestore={restore}
                  emptyBody="Each time you publish, the login page is saved here as a version. You can restore any version into the draft later."
                />
                <div className="a-row">
                  <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => void reset()}>
                    <Icon name="refresh" />
                    Reset draft to the original design
                  </button>
                </div>
              </div>
            )}
          </div>

          <PreviewFrame
            frame={frame}
            src="/admin/login-preview"
            title="Login page preview"
            hint={dirty ? 'Showing unsaved edits' : 'Showing the saved draft'}
            widths={{ desktop: 1280, tablet: 834, mobile: 390 }}
          />
        </div>
      )}

      <PublishModal open={publishing} title="Publish the login page" busy={busy !== null} dirty={dirty} onClose={() => setPublishing(false)} onPublish={publish} />
    </div>
  )
}

type PanelProps = { c: LoginAppearanceConfig; set: (path: string, value: unknown) => void; err: (id: string) => string | undefined }

function Group({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="a-fieldset">
      <h3 className="a-fieldset__title">{title}</h3>
      {description && <p className="a-muted">{description}</p>}
      {children}
    </section>
  )
}

function BrandPanel({ c, set, err }: PanelProps) {
  const font = brandFont(c)
  const t = c.brand.text_style
  return (
    <div className="a-stack a-stack--lg">
      <Group title="Brand">
        <Field label="Show as">
          <Segmented
            label="Brand display"
            value={c.brand.mode}
            onChange={(v) => set('brand.mode', v)}
            items={[
              { value: 'text', label: 'Name' },
              { value: 'logo', label: 'Logo' },
              { value: 'logo_text', label: 'Logo and name' },
            ]}
          />
        </Field>
        {c.brand.mode !== 'logo' && (
          <Field label="Brand name" error={err('brand.text')}>
            <Input value={c.brand.text} maxLength={60} onChange={(e) => set('brand.text', e.target.value)} />
          </Field>
        )}
        {c.brand.mode !== 'text' && (
          <>
            <MediaField
              label="Logo"
              folder="login"
              aspect="3 / 1"
              value={resolveMediaUrl(c.brand.logo_url)}
              error={err('brand.logo_url')}
              hint="A transparent PNG or SVG reads best on the dark header."
              onChange={(url, asset) => {
                set('brand.logo_url', url || null)
                set('brand.logo_media_id', asset?.id ?? null)
              }}
            />
            <MediaField
              label="Phone logo"
              optional
              compact
              folder="login"
              value={resolveMediaUrl(c.brand.logo_url_mobile)}
              hint="Leave empty to use the main logo."
              onChange={(url, asset) => {
                set('brand.logo_url_mobile', url || null)
                set('brand.logo_media_id_mobile', asset?.id ?? null)
              }}
            />
            <div className="a-form-grid">
              <Field label="Logo height">
                <Unit unit="px">
                  <Input type="number" min={16} max={96} value={c.brand.logo_height} onChange={(e) => set('brand.logo_height', clamp(e.target.value, 16, 96, 36))} />
                </Unit>
              </Field>
              <Field label="On phones">
                <Unit unit="px">
                  <Input type="number" min={14} max={72} value={c.brand.logo_height_mobile} onChange={(e) => set('brand.logo_height_mobile', clamp(e.target.value, 14, 72, 28))} />
                </Unit>
              </Field>
            </div>
          </>
        )}
      </Group>

      {c.brand.mode !== 'logo' && (
        <Group title="Name lettering">
          <div className="a-form-grid">
            <Field label="Typeface">
              <Select
                value={font}
                options={BRAND_FONTS}
                onChange={(e) => {
                  const v = e.target.value
                  if (v === 'display' || v === 'sans') set('brand.text_style.font_family', v)
                  else {
                    set('brand.text_style.font_family', 'custom')
                    if (v === 'fraktur') set('brand.text_style.custom_font', 'var(--font-fraktur)')
                    else if (v === 'script') set('brand.text_style.custom_font', 'var(--font-script)')
                    else set('brand.text_style.custom_font', '')
                  }
                }}
              />
            </Field>
            <Field label="Weight">
              <Select
                value={String(t.font_weight)}
                options={[300, 400, 500, 600, 700].map((w) => ({ value: String(w), label: { 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold' }[w]! }))}
                onChange={(e) => set('brand.text_style.font_weight', Number(e.target.value))}
              />
            </Field>
          </div>
          {font === 'custom' && (
            <Field label="CSS font family" hint="A font already loaded on the site, for example “Playfair Display”, serif.">
              <Input value={t.custom_font} spellCheck={false} onChange={(e) => set('brand.text_style.custom_font', e.target.value)} />
            </Field>
          )}
          <div className="a-form-grid">
            <Field label="Size">
              <Unit unit="px">
                <Input type="number" min={12} max={48} value={t.font_size} onChange={(e) => set('brand.text_style.font_size', clamp(e.target.value, 12, 48, 30))} />
              </Unit>
            </Field>
            <Field label="Letter spacing">
              <Unit unit="em">
                <Input type="number" min={-0.05} max={0.4} step={0.01} value={t.letter_spacing} onChange={(e) => set('brand.text_style.letter_spacing', Number(e.target.value) || 0)} />
              </Unit>
            </Field>
          </div>
          <Field label="Capitals">
            <Segmented
              label="Letter case"
              value={t.text_transform}
              onChange={(v) => set('brand.text_style.text_transform', v)}
              items={[
                { value: 'none', label: 'As typed' },
                { value: 'uppercase', label: 'All caps' },
                { value: 'capitalize', label: 'Title Case' },
              ]}
            />
          </Field>
          <ColorInput label="Colour" optional value={t.color} fallback="#f4efe6" onChange={(v) => set('brand.text_style.color', v)} hint="Leave empty to match the page text." />
          <Switch label="Show the accent mark" description="A small gold dot next to the name." checked={c.brand.show_mark} onChange={(v) => set('brand.show_mark', v)} />
        </Group>
      )}
    </div>
  )
}

function ImagePanel({ c, set }: Omit<PanelProps, 'err'>) {
  const gradientPreset = GRADIENTS.some((g) => g.value === c.hero.gradient) ? c.hero.gradient : 'custom'
  const desktop = resolveMediaUrl(c.hero.image_url)
  const mobile = resolveMediaUrl(c.hero.image_url_mobile)
  return (
    <div className="a-stack a-stack--lg">
      <Group title="Photo">
        <MediaField
          label="Photo"
          folder="login"
          aspect="4 / 3"
          value={desktop}
          hint="A tall or square photo works best. It fills the side opposite the form."
          onChange={(url, asset) => {
            set('hero.image_url', url || null)
            set('hero.media_id', asset?.id ?? null)
          }}
        />
        {desktop && <FocalPoint label="Keep in view" src={desktop} value={c.hero.object_position} onChange={(v) => set('hero.object_position', v)} />}
        <MediaField
          label="Phone photo"
          optional
          compact
          folder="login"
          value={mobile}
          hint="Leave empty to use the main photo."
          onChange={(url, asset) => {
            set('hero.image_url_mobile', url || null)
            set('hero.media_id_mobile', asset?.id ?? null)
          }}
        />
        {(mobile || desktop) && (
          <FocalPoint label="Keep in view on phones" src={mobile || desktop} value={c.hero.object_position_mobile} onChange={(v) => set('hero.object_position_mobile', v)} />
        )}
        <Field label="Fit">
          <Segmented
            label="Photo fit"
            value={c.hero.object_fit}
            onChange={(v) => set('hero.object_fit', v)}
            items={[
              { value: 'cover', label: 'Fill and crop' },
              { value: 'contain', label: 'Show whole photo' },
            ]}
          />
        </Field>
      </Group>

      <Group title="Shade">
        <Field label={`Overlay strength · ${Math.round(c.hero.overlay_opacity * 100)}%`}>
          <input className="a-slider" type="range" min={0} max={0.9} step={0.01} value={c.hero.overlay_opacity} onChange={(e) => set('hero.overlay_opacity', Number(e.target.value))} />
        </Field>
        <ColorInput label="Overlay colour" value={c.hero.overlay_color} fallback="#0b0708" onChange={(v) => set('hero.overlay_color', v || '#0b0708')} />
        <Field label="Gradient" hint="Keeps the caption readable over bright photos.">
          <Select
            value={gradientPreset}
            options={[...GRADIENTS, { value: 'custom', label: 'Custom CSS…' }]}
            onChange={(e) => set('hero.gradient', e.target.value === 'custom' ? c.hero.gradient : e.target.value)}
          />
        </Field>
        {gradientPreset === 'custom' && (
          <Field label="CSS gradient">
            <Input value={c.hero.gradient} spellCheck={false} onChange={(e) => set('hero.gradient', e.target.value)} />
          </Field>
        )}
        <Switch label="Gold hairline" description="A thin rule between the photo and the form." checked={c.hero.show_hairline} onChange={(v) => set('hero.show_hairline', v)} />
      </Group>

      <Group title="Caption">
        <Switch label="Show a caption on the photo" checked={c.hero.copy.visible} onChange={(v) => set('hero.copy.visible', v)} />
        {c.hero.copy.visible && (
          <>
            <Field label="Small heading">
              <Input value={c.hero.copy.kicker} maxLength={60} onChange={(e) => set('hero.copy.kicker', e.target.value)} />
            </Field>
            <Field label="Headline">
              <Input value={c.hero.copy.headline} maxLength={90} onChange={(e) => set('hero.copy.headline', e.target.value)} />
            </Field>
            <Field label="Text" counter={{ value: c.hero.copy.body.length, max: 240 }}>
              <Textarea rows={3} value={c.hero.copy.body} onChange={(e) => set('hero.copy.body', e.target.value)} />
            </Field>
            <div className="a-form-grid">
              <Field label="Position">
                <Segmented
                  label="Caption position"
                  value={c.hero.copy.position}
                  onChange={(v) => set('hero.copy.position', v)}
                  items={[
                    { value: 'top', label: 'Top' },
                    { value: 'center', label: 'Middle' },
                    { value: 'bottom', label: 'Bottom' },
                  ]}
                />
              </Field>
              <Field label="Alignment">
                <Segmented
                  label="Caption alignment"
                  value={c.hero.copy.align}
                  onChange={(v) => set('hero.copy.align', v)}
                  items={[
                    { value: 'left', label: 'Left' },
                    { value: 'center', label: 'Centre' },
                    { value: 'right', label: 'Right' },
                  ]}
                />
              </Field>
            </div>
          </>
        )}
      </Group>
    </div>
  )
}

function SignInPanel({ c, set, err }: PanelProps) {
  return (
    <div className="a-stack a-stack--lg">
      <Group title="Heading">
        <Field label="Small heading">
          <Input value={c.auth.kicker} maxLength={60} onChange={(e) => set('auth.kicker', e.target.value)} />
        </Field>
        <Field label="Headline" error={err('auth.headline')}>
          <Input value={c.auth.headline} maxLength={80} onChange={(e) => set('auth.headline', e.target.value)} />
        </Field>
        <Field label="Introduction" counter={{ value: c.auth.lede.length, max: 200 }}>
          <Textarea rows={3} value={c.auth.lede} onChange={(e) => set('auth.lede', e.target.value)} />
        </Field>
      </Group>
      <Group title="Form">
        <div className="a-form-grid">
          <Field label="Email placeholder">
            <Input value={c.auth.email_placeholder} maxLength={60} onChange={(e) => set('auth.email_placeholder', e.target.value)} />
          </Field>
          <Field label="Password placeholder">
            <Input value={c.auth.password_placeholder} maxLength={60} onChange={(e) => set('auth.password_placeholder', e.target.value)} />
          </Field>
        </div>
        <Field label="Sign-in button" error={err('auth.submit_label')}>
          <Input value={c.auth.submit_label} maxLength={30} onChange={(e) => set('auth.submit_label', e.target.value)} />
        </Field>
      </Group>
      <Group title="Below the form">
        <div className="a-form-grid">
          <Field label="Back link label">
            <Input value={c.auth.return_label} maxLength={50} onChange={(e) => set('auth.return_label', e.target.value)} />
          </Field>
          <Field label="Back link" error={err('auth.return_href')}>
            <Input value={c.auth.return_href} spellCheck={false} placeholder="/" onChange={(e) => set('auth.return_href', e.target.value.trim())} />
          </Field>
        </div>
        <div className="a-form-grid">
          <Field label="Access question">
            <Input value={c.auth.request_prefix} maxLength={60} onChange={(e) => set('auth.request_prefix', e.target.value)} />
          </Field>
          <Field label="Access link label">
            <Input value={c.auth.request_label} maxLength={40} onChange={(e) => set('auth.request_label', e.target.value)} />
          </Field>
        </div>
        <Field label="Access requests go to" error={err('auth.request_email')} hint="Opens the visitor’s email app addressed to this inbox.">
          <Input type="email" value={c.auth.request_email} spellCheck={false} onChange={(e) => set('auth.request_email', e.target.value.trim())} />
        </Field>
      </Group>
    </div>
  )
}

function ChromePanel({ c, set, err }: PanelProps) {
  return (
    <div className="a-stack a-stack--lg">
      <Group title="Header">
        <Switch label="Show navigation links" checked={c.nav.enabled} onChange={(v) => set('nav.enabled', v)} />
        {c.nav.enabled && <LinkList label="Navigation links" value={c.nav.links} max={6} error={err('nav.links')} onChange={(v) => set('nav.links', v)} />}
        <Switch label="Show header buttons" description="A secondary button and the current-page Login pill." checked={c.nav.show_actions} onChange={(v) => set('nav.show_actions', v)} />
        {c.nav.show_actions && (
          <div className="a-form-grid">
            <Field label="Button label">
              <Input value={c.nav.primary_cta_label} maxLength={30} onChange={(e) => set('nav.primary_cta_label', e.target.value)} />
            </Field>
            <Field label="Button link" error={err('nav.primary_cta_href')}>
              <Input value={c.nav.primary_cta_href} spellCheck={false} placeholder="/samples" onChange={(e) => set('nav.primary_cta_href', e.target.value.trim())} />
            </Field>
            <Field label="Login pill label">
              <Input value={c.nav.login_label} maxLength={20} onChange={(e) => set('nav.login_label', e.target.value)} />
            </Field>
          </div>
        )}
      </Group>
      <Group title="Footer">
        <Field label="Copyright line" hint="The year is added in front automatically.">
          <Input value={c.footer.copyright} maxLength={80} onChange={(e) => set('footer.copyright', e.target.value)} />
        </Field>
        <LinkList label="Footer links" value={c.footer.links} max={6} error={err('footer.links')} onChange={(v) => set('footer.links', v)} />
      </Group>
    </div>
  )
}

function StylePanel({ c, set, err }: PanelProps) {
  const a = c.appearance
  const radius = String(a.button.radius)
  return (
    <div className="a-stack a-stack--lg">
      <Group title="Colours">
        <div className="a-token-grid">
          {COLORS.map(({ key, label, hint, optional }) => (
            <ColorInput
              key={key}
              label={label}
              hint={hint}
              optional={optional}
              value={a.colors[key]}
              fallback={key === 'accent' ? a.colors.champagne || '#c5a059' : '#000000'}
              error={err(`colors.${key}`)}
              onChange={(v) => set(`appearance.colors.${key}`, v)}
            />
          ))}
        </div>
      </Group>

      <Group title="Buttons">
        <Field label="Style">
          <Segmented
            label="Button style"
            value={a.button.style}
            onChange={(v) => set('appearance.button.style', v)}
            items={[
              { value: 'gold', label: 'Gold gradient' },
              { value: 'solid', label: 'Solid' },
              { value: 'outline', label: 'Outline' },
            ]}
          />
        </Field>
        <Field label="Corners">
          <div className="a-row">
            <Segmented
              label="Button corners"
              value={RADII.some((r) => r.value === radius) ? radius : ''}
              onChange={(v) => set('appearance.button.radius', Number(v))}
              items={RADII}
            />
            <Unit unit="px">
              <Input className="a-input--sm" type="number" min={0} max={999} aria-label="Corner radius in pixels" value={a.button.radius} onChange={(e) => set('appearance.button.radius', clamp(e.target.value, 0, 999, 999))} />
            </Unit>
          </div>
        </Field>
      </Group>

      <Group title="Layout">
        <Field label={`Photo width · ${Math.round(a.layout.hero_ratio * 100)}% of the screen`}>
          <input className="a-slider" type="range" min={0.35} max={0.65} step={0.01} value={a.layout.hero_ratio} onChange={(e) => set('appearance.layout.hero_ratio', Number(e.target.value))} />
        </Field>
        <Field label="Form width">
          <Unit unit="px">
            <Input type="number" min={320} max={560} step={10} value={a.layout.auth_max_width} onChange={(e) => set('appearance.layout.auth_max_width', clamp(e.target.value, 320, 560, 420))} />
          </Unit>
        </Field>
        <Switch label="Soft shadows" checked={a.layout.show_shadows} onChange={(v) => set('appearance.layout.show_shadows', v)} />
        <Switch label="Decorative glows" description="The slow burgundy light behind the form." checked={a.layout.show_decorative} onChange={(v) => set('appearance.layout.show_decorative', v)} />
      </Group>

      <Group title="Type">
        <FontSelect label="Headings" value={a.typography.display_font} onChange={(v) => set('appearance.typography.display_font', v)} />
        <FontSelect label="Body text" value={a.typography.body_font} onChange={(v) => set('appearance.typography.body_font', v)} />
      </Group>

      <Group title="Motion" description="Visitors who ask their device for reduced motion never see these.">
        <Switch label="Entrance animation" checked={a.motion.entrance_enabled} onChange={(v) => set('appearance.motion.entrance_enabled', v)} />
        <Switch label="Photo parallax" description="The photo drifts slightly with the pointer." checked={a.motion.parallax_enabled} onChange={(v) => set('appearance.motion.parallax_enabled', v)} />
        {a.motion.entrance_enabled && (
          <Field label={`Speed · ${a.motion.duration_scale <= 0.85 ? 'quicker' : a.motion.duration_scale >= 1.15 ? 'slower' : 'standard'}`}>
            <input className="a-slider" type="range" min={0.6} max={1.4} step={0.05} value={a.motion.duration_scale} onChange={(e) => set('appearance.motion.duration_scale', Number(e.target.value))} />
          </Field>
        )}
      </Group>
    </div>
  )
}

function clamp(raw: string, min: number, max: number, fallback: number) {
  const n = Number(raw)
  return Number.isFinite(n) && raw !== '' ? Math.max(min, Math.min(max, n)) : fallback
}

function Unit({ unit, children }: { unit: string; children: ReactNode }) {
  return (
    <div className="a-unit">
      {children}
      <span>{unit}</span>
    </div>
  )
}

function FontSelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const known = TYPE_FONTS.some((f) => f.value === value)
  const [custom, setCustom] = useState(!known)
  return (
    <div className="a-stack a-stack--tight">
      <Field label={label}>
        <Select
          value={custom ? 'custom' : value}
          options={[...TYPE_FONTS, { value: 'custom', label: 'Custom CSS font…' }]}
          onChange={(e) => {
            const v = e.target.value
            setCustom(v === 'custom')
            if (v !== 'custom') onChange(v)
          }}
        />
      </Field>
      {custom && <Input value={value} spellCheck={false} aria-label={`${label} CSS font family`} placeholder="“Playfair Display”, serif" onChange={(e) => onChange(e.target.value)} />}
    </div>
  )
}

function FocalPoint({ label, src, value, onChange }: { label: string; src: string; value: string; onChange: (v: string) => void }) {
  const [x, y] = (value || '50% 50%').split(/\s+/).map((p) => Math.max(0, Math.min(100, parseFloat(p) || 50)))
  const put = (nx: number, ny: number) => onChange(`${Math.round(Math.max(0, Math.min(100, nx)))}% ${Math.round(Math.max(0, Math.min(100, ny)))}%`)
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    put(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100)
  }
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 10 : 2
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const m = moves[e.key]
    if (!m) return
    e.preventDefault()
    put(x + m[0], y + m[1])
  }
  return (
    <div className="a-field">
      <span className="a-field__label">
        {label}
        <small>
          {Math.round(x)}% · {Math.round(y)}%
        </small>
      </span>
      <button type="button" className="a-focal" aria-label={`${label}: click the part of the photo that must stay visible, or use the arrow keys`} onClick={onClick} onKeyDown={onKey}>
        <img src={src} alt="" />
        <i style={{ left: `${x}%`, top: `${y}%` }} aria-hidden />
      </button>
      <span className="a-field__hint">Click the part of the photo that must stay visible when it is cropped.</span>
    </div>
  )
}

function LinkList({ label, value, max, error, onChange }: { label: string; value: LoginNavLink[]; max: number; error?: string; onChange: (v: LoginNavLink[]) => void }) {
  const update = (i: number, patch: Partial<LoginNavLink>) => onChange(value.map((l, k) => (k === i ? { ...l, ...patch } : l)))
  const move = (i: number, by: number) => {
    const next = [...value]
    const [item] = next.splice(i, 1)
    next.splice(i + by, 0, item)
    onChange(next)
  }
  return (
    <fieldset className="a-fieldset">
      <legend>
        {label}
        <small>
          {value.length}/{max}
        </small>
      </legend>
      {value.length === 0 && <p className="a-muted">No links. Add one to show it here.</p>}
      <ol className="a-items">
        {value.map((l, i) => (
          <li key={i} className="a-items__row a-items__row--link">
            <span className="a-items__num">{i + 1}</span>
            <div className="a-form-grid a-form-grid--tight">
              <Input value={l.label} maxLength={40} placeholder="Label" aria-label={`Link ${i + 1} label`} onChange={(e) => update(i, { label: e.target.value })} />
              <Input value={l.href} spellCheck={false} placeholder="/page or https://" aria-label={`Link ${i + 1} address`} onChange={(e) => update(i, { href: e.target.value.trim() })} />
            </div>
            <div className="a-items__actions a-items__actions--row">
              <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                <Icon name="arrowUp" />
              </button>
              <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label="Move down" disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                <Icon name="arrowDown" />
              </button>
              <button type="button" className="a-iconbtn a-iconbtn--sm" aria-label={`Remove ${l.label || `link ${i + 1}`}`} onClick={() => onChange(value.filter((_, k) => k !== i))}>
                <Icon name="trash" />
              </button>
            </div>
          </li>
        ))}
      </ol>
      {error && <span className="a-field__error">{error}</span>}
      {value.length < max && (
        <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => onChange([...value, { label: '', href: '/' }])}>
          <Icon name="plus" />
          Add link
        </button>
      )}
    </fieldset>
  )
}
