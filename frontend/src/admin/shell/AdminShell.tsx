import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { Icon } from '../ui/Icon'
import { Popover } from '../ui/overlay'
import { FeedbackHost } from '../ui/feedback'
import { Avatar, Skeleton } from '../ui/kit'
import { usePersistentState, useResource } from '../lib/hooks'
import { getData } from '../lib/http'
import { ago, titleCase } from '../lib/format'
import { CommandPalette } from './CommandPalette'
import { NAV_GROUPS, sectionFor, useCrumbStore, usePermissions } from './nav'
import '../../pages/admin/studio.css'
import '../admin.css'
import '../admin-pages.css'

interface Notice {
  id: string
  type: string
  tone: 'wait' | 'bad' | 'info'
  title: string
  body: string
  link: string
  at: string | null
}

function Notifications() {
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = usePersistentState<string[]>('wb_admin_seen_notices', [])
  const anchor = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const res = useResource((signal) => getData<{ items: Notice[]; count: number }>('/admin/notifications', {}, signal), [tick, location.pathname])
  const items = res.data?.items ?? []
  const unread = items.filter((i) => !seen.includes(i.id)).length

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className="a-iconbtn a-top__btn"
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="bell" />
        {unread > 0 && <span className="a-top__dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} label="Notifications" className="a-notices">
        <header className="a-notices__head">
          <strong>Needs attention</strong>
          {unread > 0 && (
            <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => setSeen(items.map((i) => i.id))}>
              Mark all read
            </button>
          )}
        </header>
        {res.initial ? (
          <div className="a-pad">
            <Skeleton w="80%" />
            <br />
            <Skeleton w="60%" />
          </div>
        ) : items.length === 0 ? (
          <div className="a-notices__empty">
            <Icon name="check" />
            <p>You’re all caught up. Payments to verify and new tickets will show here.</p>
          </div>
        ) : (
          <ul className="a-notices__list">
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className={`a-notice-item a-notice-item--${n.tone}${seen.includes(n.id) ? '' : ' is-unread'}`}
                  onClick={() => {
                    setSeen((s) => [...new Set([...s, n.id])].slice(-200))
                    setOpen(false)
                    navigate(n.link)
                  }}
                >
                  <Icon name={n.type === 'support' ? 'chat' : n.type === 'payment_failed' ? 'alert' : 'receipt'} />
                  <span>
                    <strong>{n.title}</strong>
                    <small>{n.body}</small>
                  </span>
                  <time>{ago(n.at)}</time>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Popover>
    </>
  )
}

function ProfileMenu() {
  const { user, logout } = useAuthStore()
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button ref={anchor} type="button" className="a-top__profile" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Avatar name={user?.name} size={30} />
        <span className="a-top__who">
          <strong>{user?.name || 'Admin'}</strong>
          <small>{titleCase(user?.role)}</small>
        </span>
        <Icon name="chevronDown" />
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} label="Account" role="menu" className="a-menu a-profile">
        <div className="a-profile__head">
          <strong>{user?.name}</strong>
          <small>{user?.email}</small>
        </div>
        <Link role="menuitem" to="/admin/settings" className="a-menu__item" onClick={() => setOpen(false)}>
          <Icon name="settings" />
          <span>Settings & activity</span>
        </Link>
        <a role="menuitem" href="/" target="_blank" rel="noreferrer" className="a-menu__item" onClick={() => setOpen(false)}>
          <Icon name="external" />
          <span>View public site</span>
        </a>
        <hr className="a-menu__sep" />
        <button role="menuitem" type="button" className="a-menu__item" onClick={() => void logout()}>
          <Icon name="logout" />
          <span>Sign out</span>
        </button>
      </Popover>
    </>
  )
}

export function AdminShell() {
  const { hydrate, validateSession } = useAuthStore()
  const [checking, setChecking] = useState(true)
  const [allowed, setAllowed] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [collapsed, setCollapsed] = usePersistentState('wb_admin_sidebar_collapsed', false)
  const [palette, setPalette] = useState(false)
  const location = useLocation()
  const { can } = usePermissions()
  const detail = useCrumbStore((s) => s.detail)

  useEffect(() => {
    hydrate()
    void validateSession().then((ok) => {
      setAllowed(ok)
      setChecking(false)
    })
  }, [hydrate, validateSession])

  useEffect(() => setDrawer(false), [location.pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((p) => !p)
      } else if (e.key === '/' && !/input|textarea|select/i.test((e.target as HTMLElement)?.tagName) && !(e.target as HTMLElement)?.isContentEditable) {
        e.preventDefault()
        setPalette(true)
      } else if (e.key === 'Escape' && drawer) {
        setDrawer(false)
      }
    }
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
  if (!allowed) return <Navigate to="/admin/login" replace />

  const section = sectionFor(location.pathname)
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.perm || can(...i.perm)) })).filter((g) => g.items.length)
  const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform)

  return (
    <div className={`studio a-shell${collapsed ? ' is-collapsed' : ''}${drawer ? ' is-drawer-open' : ''}`}>
      <a href="#a-main" className="a-skip">
        Skip to content
      </a>
      <aside className="a-side" id="a-side" aria-label="Studio navigation">
        <div className="a-side__top">
          <Link to="/admin" className="a-side__brand" aria-label="Wedding Bonanza Studio home">
            <span className="a-side__mark" aria-hidden>
              WB
            </span>
            <span className="a-side__name">
              Wedding Bonanza
              <small>Studio</small>
            </span>
          </Link>
          <button type="button" className="a-iconbtn a-side__collapse" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-pressed={collapsed} onClick={() => setCollapsed((c) => !c)}>
            <Icon name="sidebar" />
          </button>
        </div>

        <nav className="a-side__nav">
          {groups.map((group) => (
            <div key={group.label} className="a-side__group" role="group" aria-label={group.label}>
              <p className="a-side__label">{group.label}</p>
              {group.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className="a-side__link" title={collapsed ? item.label : undefined}>
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <a href="/" target="_blank" rel="noreferrer" className="a-side__link a-side__site" title={collapsed ? 'View public site' : undefined}>
          <Icon name="external" />
          <span>View public site</span>
        </a>
      </aside>

      <button type="button" className="a-scrim" aria-label="Close navigation" tabIndex={drawer ? 0 : -1} onClick={() => setDrawer(false)} />

      <div className="a-main">
        <header className="a-top">
          <button type="button" className="a-iconbtn a-top__menu" aria-expanded={drawer} aria-controls="a-side" aria-label="Open navigation" onClick={() => setDrawer(true)}>
            <Icon name="list" />
          </button>
          <nav className="a-crumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/admin">Studio</Link>
              </li>
              {section && section.to !== '/admin' && (
                <li>
                  {detail ? <Link to={section.to}>{section.label}</Link> : <span aria-current="page">{section.label}</span>}
                </li>
              )}
              {section?.to === '/admin' && !detail && (
                <li>
                  <span aria-current="page">Overview</span>
                </li>
              )}
              {detail && (
                <li>
                  <span aria-current="page">{detail}</span>
                </li>
              )}
            </ol>
          </nav>

          <button type="button" className="a-top__search" onClick={() => setPalette(true)} aria-label="Search the studio">
            <Icon name="search" />
            <span>Search orders, customers, invitations…</span>
            <kbd>{isMac ? '⌘' : 'Ctrl'} K</kbd>
          </button>

          <div className="a-top__actions">
            <button type="button" className="a-iconbtn a-top__btn a-top__search-sm" aria-label="Search" onClick={() => setPalette(true)}>
              <Icon name="search" />
            </button>
            <Notifications />
            <ProfileMenu />
          </div>
        </header>

        <main className="a-canvas" id="a-main" tabIndex={-1}>
          <Suspense
            fallback={
              <div className="a-page-loading" aria-busy="true">
                <Skeleton w={220} h={28} />
                <Skeleton w="40%" />
                <Skeleton w="100%" h={280} r={14} />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      <CommandPalette open={palette} onClose={() => setPalette(false)} />
      <FeedbackHost />
    </div>
  )
}
