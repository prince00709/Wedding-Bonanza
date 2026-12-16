import { useEffect, useMemo, useState } from 'react'
import { StudioLoginView } from '../../components/admin/StudioLoginView'
import {
  fetchLoginAppearanceAdmin,
  publishLoginAppearance,
  resetLoginAppearance,
  rollbackLoginAppearance,
  updateLoginAppearance,
  uploadMedia,
} from '../../lib/api'
import {
  DEFAULT_LOGIN_APPEARANCE,
  mergeLoginAppearance,
  resolveMediaUrl,
  type LoginAppearanceConfig,
} from '../../types/loginAppearance'
import './LoginAppearancePage.css'

type Tab = 'brand' | 'hero' | 'auth' | 'appearance' | 'history'

export function LoginAppearancePage() {
  const [config, setConfig] = useState<LoginAppearanceConfig>(DEFAULT_LOGIN_APPEARANCE)
  const [status, setStatus] = useState('draft')
  const [snapshots, setSnapshots] = useState<Array<{ id: number; label: string; created_at: string }>>([])
  const [tab, setTab] = useState<Tab>('brand')
  const [previewWidth, setPreviewWidth] = useState(1180)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const previewForm = useMemo(
    () => ({
      email: '',
      password: '',
      remember: true,
      showPassword: false,
      fieldErrors: {},
      formError: '',
      loading: false,
      success: false,
      touched: { email: false, password: false },
    }),
    [],
  )

  const reload = async () => {
    const data = await fetchLoginAppearanceAdmin()
    setConfig(mergeLoginAppearance(data.appearance.config as Partial<LoginAppearanceConfig>))
    setStatus(data.appearance.status)
    setSnapshots(data.snapshots || [])
    setLoaded(true)
  }

  useEffect(() => {
    void reload().catch(() => setLoaded(true))
  }, [])

  const patch = <K extends keyof LoginAppearanceConfig>(section: K, value: Partial<LoginAppearanceConfig[K]>) => {
    setConfig((prev) => ({
      ...prev,
      [section]: { ...prev[section], ...value },
    }))
  }

  const saveDraft = async () => {
    setBusy(true)
    try {
      await updateLoginAppearance({ config: config as unknown as Record<string, unknown>, status: 'draft' })
      setMessage('Draft saved')
      setStatus('draft')
      await reload()
    } catch {
      setMessage('Could not save draft')
    } finally {
      setBusy(false)
    }
  }

  const publish = async () => {
    if (!window.confirm('Publish this login appearance? Guests of /admin/login will see it immediately.')) return
    setBusy(true)
    try {
      await updateLoginAppearance({ config: config as unknown as Record<string, unknown>, status: 'draft' })
      await publishLoginAppearance()
      setMessage('Published')
      await reload()
    } catch {
      setMessage('Publish failed')
    } finally {
      setBusy(false)
    }
  }

  const uploadLogo = async (file: File, which: 'desktop' | 'mobile') => {
    setBusy(true)
    try {
      const asset = await uploadMedia(file, { folder: 'login', alt: 'Login brand logo' })
      const url = resolveMediaUrl(asset.url || asset.cdn_url)
      if (which === 'desktop') {
        patch('brand', {
          logo_url: url,
          logo_media_id: asset.id,
          mode: config.brand.mode === 'text' ? 'logo_text' : config.brand.mode,
        })
      } else {
        patch('brand', { logo_url_mobile: url, logo_media_id_mobile: asset.id })
      }
      setMessage('Logo uploaded — save draft to keep it')
    } catch {
      setMessage('Logo upload failed')
    } finally {
      setBusy(false)
    }
  }

  const uploadHero = async (file: File, which: 'desktop' | 'mobile') => {
    setBusy(true)
    try {
      const asset = await uploadMedia(file, { folder: 'login', alt: 'Login hero' })
      const url = resolveMediaUrl(asset.url || asset.cdn_url)
      if (which === 'desktop') {
        patch('hero', { image_url: url, media_id: asset.id })
      } else {
        patch('hero', { image_url_mobile: url, media_id_mobile: asset.id })
      }
      setMessage('Hero image uploaded — save draft to keep it')
    } catch {
      setMessage('Hero upload failed')
    } finally {
      setBusy(false)
    }
  }

  if (!loaded) {
    return (
      <div className="admin-page">
        <p>Loading login appearance…</p>
      </div>
    )
  }

  return (
    <div className="admin-page login-appearance">
      <header className="admin-page__head">
        <div>
          <h1>Login Appearance</h1>
          <p>
            Customize the Studio login brand, hero, copy, and theme. Status: <strong>{status}</strong>
          </p>
        </div>
        <div className="admin-actions">
          <button type="button" disabled={busy} onClick={() => void saveDraft()}>
            Save draft
          </button>
          <button type="button" className="primary" disabled={busy} onClick={() => void publish()}>
            Publish
          </button>
        </div>
      </header>
      {message && <p className="admin-toast">{message}</p>}

      <div className="login-appearance__tabs" role="tablist">
        {(
          [
            ['brand', 'Brand'],
            ['hero', 'Hero'],
            ['auth', 'Auth copy'],
            ['appearance', 'Theme'],
            ['history', 'History'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'is-active' : ''}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="studio-split login-appearance__split">
        <div className="login-appearance__editor">
          {tab === 'brand' && (
            <section className="admin-form admin-form--grid">
              <label>
                Brand mode
                <select
                  value={config.brand.mode}
                  onChange={(e) => patch('brand', { mode: e.target.value as LoginAppearanceConfig['brand']['mode'] })}
                >
                  <option value="text">Text only</option>
                  <option value="logo">Logo only</option>
                  <option value="logo_text">Logo + text</option>
                </select>
              </label>
              <label>
                Brand text
                <input value={config.brand.text} onChange={(e) => patch('brand', { text: e.target.value })} />
              </label>
              <label>
                Font family
                <select
                  value={config.brand.text_style.font_family}
                  onChange={(e) =>
                    patch('brand', {
                      text_style: {
                        ...config.brand.text_style,
                        font_family: e.target.value as LoginAppearanceConfig['brand']['text_style']['font_family'],
                      },
                    })
                  }
                >
                  <option value="display">Display</option>
                  <option value="sans">Sans</option>
                  <option value="custom">Custom</option>
                </select>
              </label>
              <label>
                Custom font CSS
                <input
                  value={config.brand.text_style.custom_font}
                  placeholder='"Cormorant Garamond", serif'
                  onChange={(e) =>
                    patch('brand', { text_style: { ...config.brand.text_style, custom_font: e.target.value } })
                  }
                />
              </label>
              <label>
                Size (px)
                <input
                  type="number"
                  min={12}
                  max={48}
                  value={config.brand.text_style.font_size}
                  onChange={(e) =>
                    patch('brand', {
                      text_style: { ...config.brand.text_style, font_size: Number(e.target.value) || 17 },
                    })
                  }
                />
              </label>
              <label>
                Weight
                <input
                  type="number"
                  min={300}
                  max={800}
                  step={100}
                  value={config.brand.text_style.font_weight}
                  onChange={(e) =>
                    patch('brand', {
                      text_style: { ...config.brand.text_style, font_weight: Number(e.target.value) || 500 },
                    })
                  }
                />
              </label>
              <label>
                Letter spacing (em)
                <input
                  type="number"
                  step={0.01}
                  value={config.brand.text_style.letter_spacing}
                  onChange={(e) =>
                    patch('brand', {
                      text_style: {
                        ...config.brand.text_style,
                        letter_spacing: Number(e.target.value) || 0,
                      },
                    })
                  }
                />
              </label>
              <label>
                Transform
                <select
                  value={config.brand.text_style.text_transform}
                  onChange={(e) =>
                    patch('brand', {
                      text_style: {
                        ...config.brand.text_style,
                        text_transform: e.target.value as LoginAppearanceConfig['brand']['text_style']['text_transform'],
                      },
                    })
                  }
                >
                  <option value="uppercase">Uppercase</option>
                  <option value="none">None</option>
                  <option value="capitalize">Capitalize</option>
                </select>
              </label>
              <label>
                Brand color
                <input
                  type="color"
                  value={config.brand.text_style.color || '#f4efe6'}
                  onChange={(e) =>
                    patch('brand', { text_style: { ...config.brand.text_style, color: e.target.value } })
                  }
                />
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={config.brand.show_mark}
                  onChange={(e) => patch('brand', { show_mark: e.target.checked })}
                />
                Show accent mark (text mode)
              </label>
              <label>
                Logo height desktop
                <input
                  type="number"
                  min={16}
                  max={96}
                  value={config.brand.logo_height}
                  onChange={(e) => patch('brand', { logo_height: Number(e.target.value) || 36 })}
                />
              </label>
              <label>
                Logo height mobile
                <input
                  type="number"
                  min={14}
                  max={72}
                  value={config.brand.logo_height_mobile}
                  onChange={(e) => patch('brand', { logo_height_mobile: Number(e.target.value) || 28 })}
                />
              </label>
              <div className="full login-appearance__upload">
                <div>
                  <p>Desktop logo</p>
                  {config.brand.logo_url ? (
                    <img src={resolveMediaUrl(config.brand.logo_url)} alt="" className="login-appearance__thumb" />
                  ) : (
                    <p className="muted">No logo</p>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) void uploadLogo(file, 'desktop')
                    }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patch('brand', { logo_url: null, logo_media_id: null })
                    }
                  >
                    Remove desktop logo
                  </button>
                </div>
                <div>
                  <p>Mobile logo</p>
                  {config.brand.logo_url_mobile ? (
                    <img
                      src={resolveMediaUrl(config.brand.logo_url_mobile)}
                      alt=""
                      className="login-appearance__thumb"
                    />
                  ) : (
                    <p className="muted">Falls back to desktop</p>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) void uploadLogo(file, 'mobile')
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => patch('brand', { logo_url_mobile: null, logo_media_id_mobile: null })}
                  >
                    Remove mobile logo
                  </button>
                </div>
              </div>
            </section>
          )}

          {tab === 'hero' && (
            <section className="admin-form admin-form--grid">
              <div className="full login-appearance__upload">
                <div>
                  <p>Desktop hero</p>
                  {config.hero.image_url ? (
                    <img src={resolveMediaUrl(config.hero.image_url)} alt="" className="login-appearance__thumb wide" />
                  ) : (
                    <p className="muted">No image</p>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) void uploadHero(file, 'desktop')
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => patch('hero', { image_url: null, media_id: null })}
                  >
                    Remove desktop image
                  </button>
                </div>
                <div>
                  <p>Mobile hero</p>
                  {config.hero.image_url_mobile ? (
                    <img
                      src={resolveMediaUrl(config.hero.image_url_mobile)}
                      alt=""
                      className="login-appearance__thumb wide"
                    />
                  ) : (
                    <p className="muted">Falls back to desktop</p>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) void uploadHero(file, 'mobile')
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => patch('hero', { image_url_mobile: null, media_id_mobile: null })}
                  >
                    Remove mobile image
                  </button>
                </div>
              </div>
              <label>
                Object fit
                <select
                  value={config.hero.object_fit}
                  onChange={(e) =>
                    patch('hero', { object_fit: e.target.value as LoginAppearanceConfig['hero']['object_fit'] })
                  }
                >
                  <option value="cover">Cover</option>
                  <option value="contain">Contain</option>
                  <option value="fill">Fill</option>
                </select>
              </label>
              <label>
                Focal point desktop
                <input
                  value={config.hero.object_position}
                  placeholder="50% 40%"
                  onChange={(e) => patch('hero', { object_position: e.target.value })}
                />
              </label>
              <label>
                Focal point mobile
                <input
                  value={config.hero.object_position_mobile}
                  placeholder="50% 35%"
                  onChange={(e) => patch('hero', { object_position_mobile: e.target.value })}
                />
              </label>
              <label>
                Overlay opacity
                <input
                  type="range"
                  min={0}
                  max={0.9}
                  step={0.01}
                  value={config.hero.overlay_opacity}
                  onChange={(e) => patch('hero', { overlay_opacity: Number(e.target.value) })}
                />
              </label>
              <label>
                Overlay color
                <input
                  type="color"
                  value={config.hero.overlay_color || '#0b0708'}
                  onChange={(e) => patch('hero', { overlay_color: e.target.value })}
                />
              </label>
              <label className="full">
                Gradient CSS
                <input
                  value={config.hero.gradient}
                  onChange={(e) => patch('hero', { gradient: e.target.value })}
                />
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={config.hero.show_hairline}
                  onChange={(e) => patch('hero', { show_hairline: e.target.checked })}
                />
                Show hairline divider
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={config.hero.copy.visible}
                  onChange={(e) => patch('hero', { copy: { ...config.hero.copy, visible: e.target.checked } })}
                />
                Show hero copy
              </label>
              <label>
                Copy position
                <select
                  value={config.hero.copy.position}
                  onChange={(e) =>
                    patch('hero', {
                      copy: {
                        ...config.hero.copy,
                        position: e.target.value as LoginAppearanceConfig['hero']['copy']['position'],
                      },
                    })
                  }
                >
                  <option value="bottom">Bottom</option>
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                </select>
              </label>
              <label>
                Copy align
                <select
                  value={config.hero.copy.align}
                  onChange={(e) =>
                    patch('hero', {
                      copy: {
                        ...config.hero.copy,
                        align: e.target.value as LoginAppearanceConfig['hero']['copy']['align'],
                      },
                    })
                  }
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </label>
              <label>
                Hero kicker
                <input
                  value={config.hero.copy.kicker}
                  onChange={(e) => patch('hero', { copy: { ...config.hero.copy, kicker: e.target.value } })}
                />
              </label>
              <label className="full">
                Hero headline
                <input
                  value={config.hero.copy.headline}
                  onChange={(e) => patch('hero', { copy: { ...config.hero.copy, headline: e.target.value } })}
                />
              </label>
              <label className="full">
                Hero body
                <textarea
                  rows={3}
                  value={config.hero.copy.body}
                  onChange={(e) => patch('hero', { copy: { ...config.hero.copy, body: e.target.value } })}
                />
              </label>
            </section>
          )}

          {tab === 'auth' && (
            <section className="admin-form admin-form--grid">
              <label>
                Kicker
                <input value={config.auth.kicker} onChange={(e) => patch('auth', { kicker: e.target.value })} />
              </label>
              <label className="full">
                Headline
                <input value={config.auth.headline} onChange={(e) => patch('auth', { headline: e.target.value })} />
              </label>
              <label className="full">
                Supporting text
                <textarea rows={3} value={config.auth.lede} onChange={(e) => patch('auth', { lede: e.target.value })} />
              </label>
              <label>
                Submit label
                <input
                  value={config.auth.submit_label}
                  onChange={(e) => patch('auth', { submit_label: e.target.value })}
                />
              </label>
              <label>
                Return label
                <input
                  value={config.auth.return_label}
                  onChange={(e) => patch('auth', { return_label: e.target.value })}
                />
              </label>
              <label>
                Request email
                <input
                  value={config.auth.request_email}
                  onChange={(e) => patch('auth', { request_email: e.target.value })}
                />
              </label>
              <label>
                Request link label
                <input
                  value={config.auth.request_label}
                  onChange={(e) => patch('auth', { request_label: e.target.value })}
                />
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={config.nav.enabled}
                  onChange={(e) => patch('nav', { enabled: e.target.checked })}
                />
                Show header navigation
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={config.nav.show_actions}
                  onChange={(e) => patch('nav', { show_actions: e.target.checked })}
                />
                Show header actions
              </label>
              <label className="full">
                Nav links (JSON)
                <textarea
                  rows={5}
                  value={JSON.stringify(config.nav.links, null, 2)}
                  onChange={(e) => {
                    try {
                      const links = JSON.parse(e.target.value)
                      if (Array.isArray(links)) patch('nav', { links })
                    } catch {
                      /* keep typing */
                    }
                  }}
                />
              </label>
              <label className="full">
                Footer links (JSON)
                <textarea
                  rows={4}
                  value={JSON.stringify(config.footer.links, null, 2)}
                  onChange={(e) => {
                    try {
                      const links = JSON.parse(e.target.value)
                      if (Array.isArray(links)) patch('footer', { links })
                    } catch {
                      /* keep typing */
                    }
                  }}
                />
              </label>
              <label className="full">
                Footer copyright
                <input
                  value={config.footer.copyright}
                  onChange={(e) => patch('footer', { copyright: e.target.value })}
                />
              </label>
            </section>
          )}

          {tab === 'appearance' && (
            <section className="admin-form admin-form--grid">
              {(
                [
                  ['black', 'Background'],
                  ['burgundy', 'Burgundy'],
                  ['champagne', 'Champagne'],
                  ['champagne_bright', 'Champagne bright'],
                  ['ivory', 'Ivory'],
                ] as const
              ).map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    type="color"
                    value={config.appearance.colors[key] || '#000000'}
                    onChange={(e) =>
                      patch('appearance', {
                        colors: { ...config.appearance.colors, [key]: e.target.value },
                      })
                    }
                  />
                </label>
              ))}
              <label>
                Hero proportion
                <input
                  type="range"
                  min={0.35}
                  max={0.65}
                  step={0.01}
                  value={config.appearance.layout.hero_ratio}
                  onChange={(e) =>
                    patch('appearance', {
                      layout: { ...config.appearance.layout, hero_ratio: Number(e.target.value) },
                    })
                  }
                />
              </label>
              <label>
                Auth max width
                <input
                  type="number"
                  min={320}
                  max={560}
                  value={config.appearance.layout.auth_max_width}
                  onChange={(e) =>
                    patch('appearance', {
                      layout: {
                        ...config.appearance.layout,
                        auth_max_width: Number(e.target.value) || 420,
                      },
                    })
                  }
                />
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={config.appearance.layout.show_shadows}
                  onChange={(e) =>
                    patch('appearance', {
                      layout: { ...config.appearance.layout, show_shadows: e.target.checked },
                    })
                  }
                />
                Shadows
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={config.appearance.layout.show_decorative}
                  onChange={(e) =>
                    patch('appearance', {
                      layout: { ...config.appearance.layout, show_decorative: e.target.checked },
                    })
                  }
                />
                Decorative marks
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={config.appearance.motion.entrance_enabled}
                  onChange={(e) =>
                    patch('appearance', {
                      motion: { ...config.appearance.motion, entrance_enabled: e.target.checked },
                    })
                  }
                />
                Entrance animation
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={config.appearance.motion.parallax_enabled}
                  onChange={(e) =>
                    patch('appearance', {
                      motion: { ...config.appearance.motion, parallax_enabled: e.target.checked },
                    })
                  }
                />
                Hero parallax
              </label>
              <label>
                Motion scale
                <input
                  type="range"
                  min={0.6}
                  max={1.4}
                  step={0.05}
                  value={config.appearance.motion.duration_scale}
                  onChange={(e) =>
                    patch('appearance', {
                      motion: { ...config.appearance.motion, duration_scale: Number(e.target.value) },
                    })
                  }
                />
              </label>
              <label className="full">
                Display font CSS
                <input
                  value={config.appearance.typography.display_font}
                  placeholder='var(--font-display) or "Playfair Display", serif'
                  onChange={(e) =>
                    patch('appearance', {
                      typography: { ...config.appearance.typography, display_font: e.target.value },
                    })
                  }
                />
              </label>
              <label className="full">
                Body font CSS
                <input
                  value={config.appearance.typography.body_font}
                  placeholder='var(--font-sans)'
                  onChange={(e) =>
                    patch('appearance', {
                      typography: { ...config.appearance.typography, body_font: e.target.value },
                    })
                  }
                />
              </label>
            </section>
          )}

          {tab === 'history' && (
            <section className="login-appearance__history">
              <div className="admin-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (!window.confirm('Reset to default login appearance (draft)?')) return
                    setBusy(true)
                    try {
                      await resetLoginAppearance()
                      setMessage('Reset to defaults')
                      await reload()
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  Reset to defaults
                </button>
              </div>
              <ul className="section-list">
                {snapshots.length === 0 && <li>No published snapshots yet.</li>}
                {snapshots.map((snap) => (
                  <li key={snap.id}>
                    <div>
                      <strong>{snap.label}</strong>
                      <small> {new Date(snap.created_at).toLocaleString()}</small>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        if (!window.confirm('Restore this snapshot as the working draft?')) return
                        setBusy(true)
                        try {
                          await rollbackLoginAppearance(snap.id)
                          setMessage('Snapshot restored as draft')
                          await reload()
                        } finally {
                          setBusy(false)
                        }
                      }}
                    >
                      Restore
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="login-appearance__preview">
          <div className="login-appearance__preview-toolbar">
            <span>Live preview</span>
            <div className="admin-actions">
              <button type="button" className={previewWidth === 1180 ? 'primary' : ''} onClick={() => setPreviewWidth(1180)}>
                Desktop
              </button>
              <button type="button" className={previewWidth === 834 ? 'primary' : ''} onClick={() => setPreviewWidth(834)}>
                Tablet
              </button>
              <button type="button" className={previewWidth === 390 ? 'primary' : ''} onClick={() => setPreviewWidth(390)}>
                Mobile
              </button>
            </div>
          </div>
          <div
            className="login-appearance__preview-frame"
            style={{
              width: Math.min(previewWidth, 560) || previewWidth * Math.min(1, 560 / previewWidth),
              height: 720 * Math.min(1, 560 / previewWidth),
            }}
          >
            <div
              className="login-appearance__preview-scale"
              style={{
                width: previewWidth,
                height: 720,
                transform: `scale(${Math.min(1, 560 / previewWidth)})`,
              }}
            >
              <StudioLoginView config={config} preview form={previewForm} />
            </div>
          </div>
          <p className="muted">
            Preview reflects unsaved edits. Save draft, then Publish to update the live login page.
          </p>
        </aside>
      </div>
    </div>
  )
}
