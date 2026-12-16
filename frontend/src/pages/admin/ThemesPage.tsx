import { useEffect, useState, type FormEvent } from 'react'
import { cloneTheme, fetchThemes, updateThemeCatalog } from '../../lib/api'

export function ThemesPage() {
  const [themes, setThemes] = useState<any[]>([])
  const [selected, setSelected] = useState<any | null>(null)
  const [message, setMessage] = useState('')
  const [cloneName, setCloneName] = useState('')

  const reload = async () => {
    setThemes(await fetchThemes())
  }

  useEffect(() => {
    void reload()
  }, [])

  const saveTokens = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!selected) return
    const fd = new FormData(e.currentTarget)
    const tokens = {
      ...(selected.default_tokens || {}),
      color: {
        ...(selected.default_tokens?.color || {}),
        brand: String(fd.get('brand')),
        accent: String(fd.get('accent')),
        surface: String(fd.get('surface')),
        ink: String(fd.get('ink')),
        blush: String(fd.get('blush')),
      },
    }
    const updated = await updateThemeCatalog(selected.id, {
      name: fd.get('name'),
      description: fd.get('description'),
      status: fd.get('status'),
      default_tokens: tokens,
    })
    setSelected(updated)
    setMessage('Theme saved')
    await reload()
  }

  const onClone = async () => {
    if (!selected || !cloneName.trim()) return
    await cloneTheme(selected.id, { name: cloneName.trim() })
    setCloneName('')
    setMessage('Theme cloned as draft')
    await reload()
  }

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <h1>Theme Catalog</h1>
          <p>Global theme worlds — publish to make them available in Invitation Studio.</p>
        </div>
      </header>
      {message && <p className="admin-toast">{message}</p>}

      <div className="theme-catalog-grid">
        {themes.map((theme) => (
          <button
            key={theme.id}
            type="button"
            className={`theme-tile ${selected?.id === theme.id ? 'is-active' : ''}`}
            onClick={() => setSelected(theme)}
          >
            <div
              className="theme-tile__preview"
              style={{ backgroundImage: `url(${theme.preview_image || ''})` }}
            />
            <strong>{theme.name}</strong>
            <span>{theme.slug} · {theme.status}</span>
          </button>
        ))}
      </div>

      {selected && (
        <div className="admin-panel">
          <h2>{selected.name}</h2>
          <p>{selected.description}</p>
          <form className="admin-form admin-form--grid" onSubmit={saveTokens}>
            <label>
              Name
              <input name="name" defaultValue={selected.name} />
            </label>
            <label>
              Status
              <select name="status" defaultValue={selected.status}>
                <option value="draft">draft</option>
                <option value="published">published</option>
              </select>
            </label>
            <label className="full">
              Description
              <textarea name="description" rows={2} defaultValue={selected.description || ''} />
            </label>
            <label>
              Brand
              <input name="brand" type="color" defaultValue={selected.default_tokens?.color?.brand || '#4A0E1F'} />
            </label>
            <label>
              Accent
              <input name="accent" type="color" defaultValue={selected.default_tokens?.color?.accent || '#D4AF7A'} />
            </label>
            <label>
              Surface
              <input name="surface" type="color" defaultValue={selected.default_tokens?.color?.surface || '#f0d2c4'} />
            </label>
            <label>
              Ink
              <input name="ink" type="color" defaultValue={selected.default_tokens?.color?.ink || '#5a3038'} />
            </label>
            <label>
              Blush
              <input name="blush" type="color" defaultValue={selected.default_tokens?.color?.blush || '#ffd6e0'} />
            </label>
            <div className="admin-actions full">
              <button type="submit">Save tokens</button>
            </div>
          </form>

          <div className="admin-clone">
            <h3>Clone wizard</h3>
            <p>Duplicate registry + tokens into a new draft pack.</p>
            <div className="admin-inline-form">
              <input
                value={cloneName}
                onChange={(e) => setCloneName(e.target.value)}
                placeholder={`Copy of ${selected.name}`}
              />
              <button type="button" onClick={() => void onClone()}>
                Clone theme
              </button>
            </div>
          </div>

          <div className="token-preview" style={{
            background: selected.default_tokens?.color?.surface,
            color: selected.default_tokens?.color?.ink,
            borderColor: selected.default_tokens?.color?.accent,
          }}>
            <p style={{ color: selected.default_tokens?.color?.brand }}>Mini preview</p>
            <strong>{selected.name}</strong>
          </div>
        </div>
      )}
    </div>
  )
}
