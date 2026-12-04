import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchDashboard } from '../../lib/api'

export function DashboardPage() {
  const [stats, setStats] = useState({
    invitations: 0,
    published: 0,
    rsvps: 0,
    attending: 0,
    pending: 0,
  })

  useEffect(() => {
    void fetchDashboard().then(setStats).catch(() => undefined)
  }, [])

  return (
    <div className="admin-page">
      <header>
        <h1>Dashboard</h1>
        <Link className="gold-btn" to="/admin/invitations">
          Manage invitations
        </Link>
      </header>
      <div className="stat-grid">
        {[
          ['Invitations', stats.invitations],
          ['Published', stats.published],
          ['RSVPs', stats.rsvps],
          ['Attending', stats.attending],
          ['Pending RSVPs', stats.pending],
        ].map(([label, value]) => (
          <article key={label as string}>
            <p>{label}</p>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
    </div>
  )
}
