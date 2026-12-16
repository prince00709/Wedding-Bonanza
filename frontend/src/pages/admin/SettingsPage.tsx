import { useEffect, useState } from 'react'
import { fetchAuditLogs, fetchSiteAdmin, fetchThemes, updateSiteSettings } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'

export function SettingsPage() {
  const user = useAuthStore((s) => s.user)
  const [themes, setThemes] = useState<any[]>([])
  const [settings, setSettings] = useState<any>(null)
  const [logs, setLogs] = useState<any[]>([])
  const [message, setMessage] = useState('')

  useEffect(() => {
    void (async () => {
      const site = await fetchSiteAdmin()
      setSettings(site.settings)
      setThemes(await fetchThemes())
      const audit = await fetchAuditLogs()
      setLogs(audit.data || audit)
    })()
  }, [])

  if (!settings) {
    return (
      <div className="admin-page">
        <p>Loading settings…</p>
      </div>
    )
  }

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <h1>Settings</h1>
          <p>Site defaults, roles, and audit trail.</p>
        </div>
      </header>
      {message && <p className="admin-toast">{message}</p>}

      <section className="admin-panel">
        <h2>Signed-in admin</h2>
        <p>
          {user?.name} · {user?.email} · role: {(user as any)?.role || 'admin'}
        </p>
        <p className="muted">Role checks use Sanctum + `users.role` (`admin`). Expansion packs inherit the same gate.</p>
      </section>

      <section className="admin-panel">
        <h2>Default site theme</h2>
        <form
          className="admin-form"
          onSubmit={async (e) => {
            e.preventDefault()
            const fd = new FormData(e.currentTarget)
            await updateSiteSettings({
              active_theme_id: Number(fd.get('active_theme_id')) || null,
            })
            setMessage('Default theme saved')
          }}
        >
          <label>
            Active marketing theme
            <select name="active_theme_id" defaultValue={settings.active_theme_id || ''}>
              <option value="">None</option>
              {themes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit">Save</button>
        </form>
      </section>

      <section className="admin-panel">
        <h2>CDN / media</h2>
        <p>
          Media assets support optional <code>cdn_url</code> per file (Media Library). When set, guest and marketing
          surfaces prefer the CDN URL over the local disk URL.
        </p>
      </section>

      <section className="admin-panel">
        <h2>Audit log</h2>
        <ul className="snapshot-list">
          {logs.map((log) => (
            <li key={log.id}>
              <span>
                {log.created_at} · {log.action} · {log.user?.email || 'system'}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
