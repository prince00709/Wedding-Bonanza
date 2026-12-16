import { useEffect, useState, type FormEvent } from 'react'
import { deleteMedia, fetchMedia, replaceMedia, updateMedia, uploadMedia } from '../../lib/api'

export function MediaLibraryPage() {
  const [items, setItems] = useState<any[]>([])
  const [folder, setFolder] = useState('uploads')
  const [message, setMessage] = useState('')
  const [selected, setSelected] = useState<any | null>(null)

  const reload = async () => {
    const data = await fetchMedia({ folder })
    setItems(data.data || data)
  }

  useEffect(() => {
    void reload()
  }, [folder])

  const onUpload = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const file = fd.get('file') as File
    if (!file) return
    await uploadMedia(file, {
      folder,
      alt: String(fd.get('alt') || ''),
    })
    e.currentTarget.reset()
    setMessage('Uploaded')
    await reload()
  }

  const onSaveMeta = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!selected) return
    const fd = new FormData(e.currentTarget)
    await updateMedia(selected.id, {
      alt: fd.get('alt'),
      folder: fd.get('folder'),
      cdn_url: fd.get('cdn_url') || null,
    })
    setMessage('Asset updated')
    setSelected(null)
    await reload()
  }

  const onReplace = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!selected) return
    const fd = new FormData(e.currentTarget)
    const file = fd.get('file') as File
    if (!file) return
    await replaceMedia(selected.id, file)
    setMessage('Asset replaced')
    setSelected(null)
    await reload()
  }

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <h1>Media Library</h1>
          <p>Upload, tag, replace, and attach assets across invitations and marketing.</p>
        </div>
      </header>
      {message && <p className="admin-toast">{message}</p>}

      <div className="admin-toolbar">
        <label>
          Folder
          <select value={folder} onChange={(e) => setFolder(e.target.value)}>
            <option value="uploads">uploads</option>
            <option value="marketing">marketing</option>
            <option value="login">login</option>
            <option value="themes">themes</option>
            <option value="invitations">invitations</option>
            <option value="themes">themes</option>
            <option value="invitations">invitations</option>
          </select>
        </label>
        <form className="admin-inline-form" onSubmit={onUpload}>
          <input name="alt" placeholder="Alt text" />
          <input name="file" type="file" required accept="image/*,audio/*,video/mp4" />
          <button type="submit">Upload</button>
        </form>
      </div>

      <div className="media-grid">
        {items.map((item) => (
          <button key={item.id} type="button" className="media-card" onClick={() => setSelected(item)}>
            {String(item.mime || '').startsWith('image/') ? (
              <img src={item.cdn_url || item.url} alt={item.alt || ''} />
            ) : (
              <div className="media-card__file">{item.mime || 'file'}</div>
            )}
            <span>{item.alt || item.path}</span>
          </button>
        ))}
      </div>

      {selected && (
        <div className="admin-drawer">
          <h2>Edit asset #{selected.id}</h2>
          <form onSubmit={onSaveMeta} className="admin-form">
            <label>
              Alt
              <input name="alt" defaultValue={selected.alt || ''} />
            </label>
            <label>
              Folder
              <input name="folder" defaultValue={selected.folder || 'uploads'} />
            </label>
            <label>
              CDN URL (Phase 4)
              <input name="cdn_url" defaultValue={selected.cdn_url || ''} placeholder="https://cdn.example/..." />
            </label>
            <div className="admin-actions">
              <button type="submit">Save</button>
              <button
                type="button"
                className="danger"
                onClick={async () => {
                  await deleteMedia(selected.id)
                  setSelected(null)
                  setMessage('Deleted')
                  await reload()
                }}
              >
                Delete
              </button>
              <button type="button" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </form>
          <form onSubmit={onReplace} className="admin-form">
            <label>
              Replace file
              <input name="file" type="file" required accept="image/*,audio/*,video/mp4" />
            </label>
            <button type="submit">Replace in place</button>
          </form>
        </div>
      )}
    </div>
  )
}
