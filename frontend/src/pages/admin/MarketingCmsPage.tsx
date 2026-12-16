import { useEffect, useState, type FormEvent } from 'react'
import {
  fetchSiteAdmin,
  fetchThemes,
  publishSite,
  rollbackSite,
  syncSiteSections,
  updateSiteSettings,
} from '../../lib/api'

export function MarketingCmsPage() {
  const [settings, setSettings] = useState<any>(null)
  const [sections, setSections] = useState<any[]>([])
  const [snapshots, setSnapshots] = useState<any[]>([])
  const [themes, setThemes] = useState<any[]>([])
  const [message, setMessage] = useState('')
  const [previewWidth, setPreviewWidth] = useState(1024)

  const reload = async () => {
    const data = await fetchSiteAdmin()
    setSettings(data.settings)
    setSections(data.sections || [])
    setSnapshots(data.snapshots || [])
    setThemes(await fetchThemes())
  }

  useEffect(() => {
    void reload()
  }, [])

  const saveSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    await updateSiteSettings({
      active_theme_id: Number(fd.get('active_theme_id')) || null,
      status: fd.get('status'),
    })
    setMessage('Settings saved')
    await reload()
  }

  const saveSections = async () => {
    await syncSiteSections(sections)
    setMessage('Sections saved')
    await reload()
  }

  const move = (index: number, dir: -1 | 1) => {
    const next = [...sections]
    const target = index + dir
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setSections(next.map((s, i) => ({ ...s, sort_order: i })))
  }

  if (!settings) {
    return (
      <div className="admin-page">
        <p>Loading marketing CMS…</p>
      </div>
    )
  }

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <h1>Marketing Homepage</h1>
          <p>Edit `/` sections, preview breakpoints, publish or roll back.</p>
        </div>
        <div className="admin-actions">
          <button type="button" onClick={() => void saveSections()}>
            Save sections
          </button>
          <button
            type="button"
            className="primary"
            onClick={async () => {
              if (!window.confirm('Publish marketing homepage snapshot?')) return
              await publishSite()
              setMessage('Published')
              await reload()
            }}
          >
            Publish
          </button>
        </div>
      </header>
      {message && <p className="admin-toast">{message}</p>}

      <div className="studio-split">
        <div>
          <form className="admin-form" onSubmit={saveSettings}>
            <label>
              Site theme
              <select name="active_theme_id" defaultValue={settings.active_theme_id || ''}>
                <option value="">None</option>
                {themes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select name="status" defaultValue={settings.status}>
                <option value="draft">draft</option>
                <option value="published">published</option>
              </select>
            </label>
            <button type="submit">Save settings</button>
          </form>

          <h2>Sections</h2>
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
                    }}
                  />
                  <strong>{section.theme_section_type}</strong>
                </label>
                <textarea
                  rows={3}
                  value={JSON.stringify(section.content || {}, null, 0)}
                  onChange={(e) => {
                    try {
                      const content = JSON.parse(e.target.value)
                      const next = [...sections]
                      next[index] = { ...section, content }
                      setSections(next)
                    } catch {
                      /* keep typing */
                    }
                  }}
                />
                <div className="admin-inline-form">
                  <button type="button" onClick={() => move(index, -1)}>
                    Up
                  </button>
                  <button type="button" onClick={() => move(index, 1)}>
                    Down
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <h2>Publish history</h2>
          <ul className="snapshot-list">
            {snapshots.map((s) => (
              <li key={s.id}>
                <span>
                  #{s.id} {s.label}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm('Rollback to this snapshot?')) return
                    await rollbackSite(s.id)
                    setMessage('Rolled back')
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
          <iframe title="Marketing preview" src="/" style={{ width: previewWidth, maxWidth: '100%' }} />
        </div>
      </div>
    </div>
  )
}
