import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { useAuthStore } from '../../store/authStore'
import './studio.css'

type IconName = 'home' | 'invite' | 'themes' | 'media' | 'site' | 'login' | 'settings' | 'external' | 'logout' | 'cart' | 'users' | 'tag' | 'chat' | 'price'

const ICONS: Record<IconName, ReactNode> = {
  home: <path d="M3 8.5 10 3l7 5.5V17H12.5v-4.5h-5V17H3z" />,
  invite: (
    <>
      <rect x="3" y="5" width="14" height="11" rx="1.5" />
      <path d="m3.5 6 6.5 5 6.5-5" />
    </>
  ),
  themes: (
    <>
      <path d="M10 3v14M3 10h14" opacity=".35" />
      <rect x="3" y="3" width="14" height="14" rx="2" />
      <circle cx="10" cy="10" r="3.2" />
    </>
  ),
  media: (
    <>
      <rect x="3" y="4" width="14" height="12" rx="1.5" />
      <circle cx="7.5" cy="8.5" r="1.4" />
      <path d="m3.5 14.5 4-4 3 3 2.5-2.5 3.5 3.5" />
    </>
  ),
  site: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M3 10h14M10 3c2 2.2 3 4.5 3 7s-1 4.8-3 7c-2-2.2-3-4.5-3-7s1-4.8 3-7z" />
    </>
  ),
  login: (
    <>
      <rect x="4" y="9" width="12" height="8" rx="1.5" />
      <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
    </>
  ),
  settings: (
    <>
      <circle cx="10" cy="10" r="2.6" />
      <path d="M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M4.7 15.3l1.6-1.6M13.7 6.3l1.6-1.6" />
    </>
  ),
  external: <path d="M8 4H4v12h12v-4M11 3h6v6M17 3l-8 8" />,
  logout: <path d="M8 4H4v12h4M12 6l4 4-4 4M16 10H8" />,
  cart: (
    <>
      <path d="M2.5 3.5h2l1.8 9h9l1.7-6.5H5.4" />
      <circle cx="7.5" cy="16" r="1.1" />
      <circle cx="14.5" cy="16" r="1.1" />
    </>
  ),
  users: (
    <>
      <circle cx="7.5" cy="7" r="2.7" />
      <path d="M2.5 16.5c.6-2.8 2.6-4.3 5-4.3s4.4 1.5 5 4.3M13 4.6a2.6 2.6 0 0 1 0 4.9M14.5 12.4c1.6.5 2.7 1.9 3 4.1" />
    </>
  ),
  tag: (
    <>
      <path d="M3 3h6.5l7.5 7.5-6.5 6.5L3 9.5z" />
      <circle cx="6.8" cy="6.8" r="1.2" />
    </>
  ),
  chat: <path d="M3.5 4.5h13v9h-7l-4 3v-3h-2z" />,
  price: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M12.3 7.4c-.4-.8-1.3-1.3-2.3-1.3-1.4 0-2.4.8-2.4 1.9 0 2.6 4.9 1.4 4.9 4 0 1.1-1.1 1.9-2.5 1.9-1.1 0-2-.5-2.4-1.3M10 4.8v1.3M10 13.9v1.3" />
    </>
  ),
}

export function StudioIcon({ name }: { name: IconName }) {
  return (
    <svg
      className="studio-icon"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  )
}

const NAV_GROUPS: { label: string; items: { to: string; label: string; icon: IconName; end?: boolean; perm?: string }[] }[] = [
  {
    label: 'Create',
    items: [
      { to: '/admin', label: 'Overview', icon: 'home', end: true },
      { to: '/admin/invitations', label: 'Invitations', icon: 'invite', perm: 'invitations' },
      { to: '/admin/themes', label: 'Themes', icon: 'themes', perm: 'catalog' },
      { to: '/admin/media', label: 'Media library', icon: 'media', perm: 'content' },
    ],
  },
  {
    label: 'Sell',
    items: [
      { to: '/admin/orders', label: 'Orders', icon: 'cart', perm: 'sales' },
      { to: '/admin/customers', label: 'Customers', icon: 'users', perm: 'customers' },
      { to: '/admin/designs', label: 'Designs & pricing', icon: 'price', perm: 'catalog' },
      { to: '/admin/coupons', label: 'Coupons', icon: 'tag', perm: 'sales' },
      { to: '/admin/support', label: 'Support inbox', icon: 'chat', perm: 'support' },
    ],
  },
  {
    label: 'Publish',
    items: [
      { to: '/admin/marketing', label: 'Marketing site', icon: 'site', perm: 'content' },
      { to: '/admin/login-appearance', label: 'Login page', icon: 'login', perm: 'content' },
    ],
  },
  {
    label: 'System',
    items: [{ to: '/admin/settings', label: 'Settings', icon: 'settings' }],
  },
]

function sectionTitle(pathname: string) {
  if (/^\/admin\/invitations\/\d+/.test(pathname)) return 'Invitation editor'
  for (const g of NAV_GROUPS) {
    for (const item of g.items) {
      if (item.end ? pathname === item.to : pathname.startsWith(item.to)) return item.label
    }
  }
  return 'Studio'
}

function initials(name?: string) {
  return (name || 'Admin')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function roleLabel(role?: string) {
  const text = (role || 'admin').replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function AdminLayout() {
  const { user, hydrate, logout, validateSession } = useAuthStore()
  const [checking, setChecking] = useState(true)
  const [allowed, setAllowed] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const location = useLocation()
  const permissions = (user as { permissions?: string[] } | null)?.permissions ?? []

  useEffect(() => {
    hydrate()
    void validateSession().then((ok) => {
      setAllowed(ok)
      setChecking(false)
    })
  }, [hydrate, validateSession])

  useEffect(() => {
    setDrawer(false)
  }, [location.pathname])

  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawer])

  if (checking) {
    return (
      <div className="studio-boot" aria-busy="true">
        <span className="studio-boot__mark">Wedding Bonanza</span>
        <p>Verifying session…</p>
      </div>
    )
  }

  if (!allowed) {
    return <Navigate to="/admin/login" replace />
  }

  return (
    <div className={`studio${drawer ? ' is-drawer-open' : ''}`}>
      <aside className="studio-side" id="studio-side" aria-label="Studio navigation">
        <Link to="/admin" className="studio-side__brand">
          <span className="studio-side__mark">Wedding Bonanza</span>
          <small>Studio</small>
        </Link>

        <nav className="studio-side__nav">
          {NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => !item.perm || permissions.includes(item.perm)) }))
            .filter((group) => group.items.length > 0)
            .map((group) => (
            <div key={group.label} className="studio-side__group">
              <p className="studio-side__label">{group.label}</p>
              {group.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end}>
                  <StudioIcon name={item.icon} />
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="studio-side__foot">
          <a href="/" target="_blank" rel="noreferrer" className="studio-side__site">
            <StudioIcon name="external" />
            View public site
          </a>
          <div className="studio-user">
            <span className="studio-user__avatar" aria-hidden>
              {initials(user?.name)}
            </span>
            <span className="studio-user__meta">
              <strong>{user?.name || 'Admin'}</strong>
              <small>{roleLabel(user?.role)}</small>
            </span>
            <button type="button" className="studio-user__out" onClick={() => void logout()} aria-label="Sign out">
              <StudioIcon name="logout" />
            </button>
          </div>
        </div>
      </aside>

      <button type="button" className="studio-scrim" aria-label="Close navigation" tabIndex={drawer ? 0 : -1} onClick={() => setDrawer(false)} />

      <div className="studio-main">
        <header className="studio-top">
          <button
            type="button"
            className="studio-top__menu"
            aria-expanded={drawer}
            aria-controls="studio-side"
            aria-label="Open navigation"
            onClick={() => setDrawer(true)}
          >
            <span />
            <span />
            <span />
          </button>
          <p className="studio-top__crumb">
            <span>Studio</span>
            <span aria-hidden>/</span>
            <strong>{sectionTitle(location.pathname)}</strong>
          </p>
          <div className="studio-top__actions">
            <a href="/invite/demo" target="_blank" rel="noreferrer" className="studio-btn studio-btn--ghost">
              Preview invite
              <StudioIcon name="external" />
            </a>
          </div>
        </header>
        <main className="studio-canvas">
          <Suspense fallback={<div className="studio-loading" aria-busy="true" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
