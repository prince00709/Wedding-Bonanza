import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchDashboard } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { StudioIcon } from './AdminLayout'
import { ensureGsap, prefersReducedMotion } from '../../site/motion'
import { fetchSalesSummary, money } from '../../lib/commerce'
import './commerce-admin.css'

function SalesPanel() {
  const can = useAuthStore((s) => (s.user as { permissions?: string[] } | null)?.permissions?.includes('sales'))
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchSalesSummary>> | null>(null)

  useEffect(() => {
    if (can) void fetchSalesSummary().then(setData).catch(() => undefined)
  }, [can])

  if (!can || !data) return null
  const max = Math.max(1, ...data.daily.map((d) => Number(d.revenue)))

  return (
    <section className="studio-card" aria-labelledby="sales-title">
      <header className="studio-card__head">
        <h2 id="sales-title">Sales · last 30 days</h2>
        <Link to="/admin/orders" className="studio-link">
          All orders
        </Link>
      </header>
      <div className="c-kpis">
        <div className="c-kpi">
          <strong>{money(data.revenue_30d)}</strong>
          <span>Revenue</span>
        </div>
        <div className="c-kpi">
          <strong>{data.orders_30d}</strong>
          <span>Paid orders</span>
        </div>
        <Link to="/admin/orders?status=awaiting_verification" className={`c-kpi${data.awaiting_verification ? ' is-alert' : ''}`}>
          <strong>{data.awaiting_verification}</strong>
          <span>Payments to verify</span>
        </Link>
        <Link to="/admin/customers" className="c-kpi">
          <strong>{data.customers}</strong>
          <span>Customers</span>
        </Link>
        <Link to="/admin/support" className={`c-kpi${data.open_support ? ' is-alert' : ''}`}>
          <strong>{data.open_support}</strong>
          <span>Open messages</span>
        </Link>
      </div>
      <div className="c-bars" aria-hidden="true">
        {Array.from({ length: 30 }, (_, i) => {
          const day = new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10)
          const revenue = Number(data.daily.find((d) => String(d.day).slice(0, 10) === day)?.revenue || 0)
          return <i key={day} style={{ height: `${Math.max(3, (revenue / max) * 100)}%`, opacity: revenue ? 1 : 0.2 }} title={`${day}: ${money(revenue)}`} />
        })}
      </div>
    </section>
  )
}

interface DashboardStats {
  invitations: number
  published: number
  drafts: number
  rsvps: number
  attending: number
  pending: number
  media: number
  themes: number
  site_status: string
  recent_drafts: { id: number; title: string; slug?: string; updated_at?: string }[]
  recent_publishes: { id: number; surface: string; subject_id: number; label: string; created_at?: string }[]
}

const EMPTY: DashboardStats = {
  invitations: 0,
  published: 0,
  drafts: 0,
  rsvps: 0,
  attending: 0,
  pending: 0,
  media: 0,
  themes: 0,
  site_status: 'draft',
  recent_drafts: [],
  recent_publishes: [],
}

const SURFACE_LABEL: Record<string, string> = {
  marketing: 'Marketing site',
  invitation: 'Invitation',
  admin_login: 'Login page',
}

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function relative(iso?: string) {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.round(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  if (d < 30) return `${d} d ago`
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

/** Counts up once when the real value arrives. */
function Count({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (prefersReducedMotion() || value === 0) {
      el.textContent = String(value)
      return
    }
    const { gsap } = ensureGsap()
    const obj = { n: Number(el.textContent) || 0 }
    const tween = gsap.to(obj, {
      n: value,
      duration: 1.1,
      ease: 'power3.out',
      onUpdate: () => {
        el.textContent = String(Math.round(obj.n))
      },
    })
    return () => {
      tween.kill()
    }
  }, [value])
  return <span ref={ref}>0</span>
}

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const [stats, setStats] = useState<DashboardStats>(EMPTY)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    void fetchDashboard()
      .then((data) => setStats({ ...EMPTY, ...data }))
      .catch(() => setFailed(true))
      .finally(() => setLoaded(true))
  }, [])

  const firstName = (user?.name || '').trim()
  const replyRate = stats.rsvps ? Math.round((stats.attending / stats.rsvps) * 100) : 0
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="admin-page overview">
      <header className="overview__head">
        <div>
          <p className="studio-kicker">{today}</p>
          <h1 className="studio-title">
            {greeting()}
            {firstName ? `, ${firstName}` : ''}.
          </h1>
          <p className="studio-sub">
            {loaded && !failed ? (
              <>
                {stats.published} live · {stats.drafts} in draft · marketing site{' '}
                <span className={`studio-pill studio-pill--${stats.site_status === 'published' ? 'ok' : 'draft'}`}>
                  {stats.site_status}
                </span>
              </>
            ) : failed ? (
              'Could not load studio numbers. Refresh to try again.'
            ) : (
              'Loading your studio…'
            )}
          </p>
        </div>
        <div className="overview__head-actions">
          <Link to="/admin/invitations" className="studio-btn studio-btn--primary">
            New invitation
          </Link>
          <Link to="/admin/marketing" className="studio-btn studio-btn--ghost">
            Edit site
          </Link>
        </div>
      </header>

      <SalesPanel />

      <section className="overview__feature" aria-labelledby="feature-title">
        <div className="overview__feature-media" aria-hidden>
          <img src="/invitation/royal/Dreamy-Pink-Palace-Lake-Terrace.webp" alt="" />
        </div>
        <div className="overview__feature-body">
          <p className="studio-kicker studio-kicker--light">Guest experience</p>
          <h2 id="feature-title">See exactly what your guests see.</h2>
          <p>The demo invitation runs the full Royal Palace sequence: wedding call, terrace, events and RSVP.</p>
          <div className="overview__feature-actions">
            <a href="/invite/demo" target="_blank" rel="noreferrer" className="studio-btn studio-btn--gold">
              Open live invite
              <StudioIcon name="external" />
            </a>
            <Link to="/admin/invitations" className="studio-btn studio-btn--on-dark">
              Edit invitations
            </Link>
          </div>
        </div>
      </section>

      <section className="overview__metrics" aria-label="Studio numbers">
        <article>
          <p>Invitations</p>
          <strong>
            <Count value={stats.invitations} />
          </strong>
          <small>
            {stats.published} published · {stats.drafts} drafts
          </small>
        </article>
        <article>
          <p>Guest replies</p>
          <strong>
            <Count value={stats.rsvps} />
          </strong>
          <small>
            {stats.attending} attending · {stats.pending} pending
          </small>
          <span className="overview__bar" aria-hidden>
            <span style={{ transform: `scaleX(${replyRate / 100})` }} />
          </span>
        </article>
        <article>
          <p>Media</p>
          <strong>
            <Count value={stats.media} />
          </strong>
          <small>assets in the library</small>
        </article>
        <article>
          <p>Themes</p>
          <strong>
            <Count value={stats.themes} />
          </strong>
          <small>published worlds</small>
        </article>
      </section>

      <div className="overview__split">
        <section className="studio-card" aria-labelledby="drafts-title">
          <header className="studio-card__head">
            <h2 id="drafts-title">Drafts in progress</h2>
            <Link to="/admin/invitations" className="studio-link">
              All invitations
            </Link>
          </header>
          {stats.recent_drafts.length ? (
            <ul className="overview__list">
              {stats.recent_drafts.map((d) => (
                <li key={d.id}>
                  <Link to={`/admin/invitations/${d.id}`}>
                    <span className="overview__list-title">{d.title || 'Untitled invitation'}</span>
                    <span className="overview__list-meta">
                      {d.slug ? `/invite/${d.slug}` : 'No link yet'}
                      {d.updated_at ? ` · edited ${relative(d.updated_at)}` : ''}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="studio-empty">
              <p>No drafts right now.</p>
              <Link to="/admin/invitations" className="studio-link">
                Start a new invitation
              </Link>
            </div>
          )}
        </section>

        <section className="studio-card" aria-labelledby="publish-title">
          <header className="studio-card__head">
            <h2 id="publish-title">Publish history</h2>
          </header>
          {stats.recent_publishes.length ? (
            <ol className="overview__timeline">
              {stats.recent_publishes.map((p) => (
                <li key={p.id}>
                  <span className="overview__dot" aria-hidden />
                  <div>
                    <p className="overview__list-title">{p.label || 'Snapshot'}</p>
                    <p className="overview__list-meta">
                      {SURFACE_LABEL[p.surface] || p.surface}
                      {p.surface === 'invitation' ? ` #${p.subject_id}` : ''}
                      {p.created_at ? ` · ${relative(p.created_at)}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="studio-empty">
              <p>Nothing published yet. Snapshots appear here with one-click rollback.</p>
            </div>
          )}
        </section>
      </div>

      <section aria-labelledby="shortcuts-title">
        <h2 id="shortcuts-title" className="studio-section-title">
          Shortcuts
        </h2>
        <div className="overview__shortcuts">
          {(
            [
              ['/admin/themes', 'themes', 'Theme catalog', 'Tokens, clones and previews'],
              ['/admin/media', 'media', 'Media library', 'Upload and organise imagery'],
              ['/admin/marketing', 'site', 'Marketing site', 'Edit copy, publish, roll back'],
              ['/admin/login-appearance', 'login', 'Login page', 'Brand, hero and colours'],
            ] as const
          ).map(([to, icon, title, body]) => (
            <Link key={to} to={to} className="overview__shortcut">
              <StudioIcon name={icon} />
              <span>
                <strong>{title}</strong>
                <small>{body}</small>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
