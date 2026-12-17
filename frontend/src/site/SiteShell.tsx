import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useSmoothScroll } from './useSmoothScroll'
import { useCustomerStore } from '../store/customerStore'
import { ImmersiveLayer } from './ImmersiveLayer'
import { getMotionPref, setMotionPref, systemReducesMotion, type MotionPref } from './motion'
import './site.css'

const MOTION_OPTIONS: { value: MotionPref; label: string }[] = [
  { value: 'system', label: 'Auto' },
  { value: 'full', label: 'Full' },
  { value: 'reduced', label: 'Reduced' },
]

function MotionSwitch() {
  const [pref] = useState(getMotionPref)
  const systemReduced = useState(systemReducesMotion)[0]
  return (
    <fieldset className="motion-switch">
      <legend>
        Motion
        {pref === 'system' && <span> · {systemReduced ? 'reduced by your device' : 'full'}</span>}
      </legend>
      {MOTION_OPTIONS.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name="wb-motion"
            value={option.value}
            checked={pref === option.value}
            onChange={() => setMotionPref(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  )
}

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/themes', label: 'Themes' },
  { to: '/samples', label: 'Sample Invites' },
  { to: '/pricing', label: 'Pricing' },
]

interface SiteShellProps {
  children: ReactNode
  tone?: 'night' | 'ivory'
  footerNote?: string
  social?: Record<string, string>
}

const SOCIAL_LABELS: Record<string, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  whatsapp: 'WhatsApp',
  email: 'Email us',
}

export function SiteShell({ children, tone = 'night', footerNote, social }: SiteShellProps) {
  const socialLinks = Object.entries(social || {}).filter(([key, href]) => SOCIAL_LABELS[key] && /^(https:\/\/|mailto:|tel:)/i.test(href))
  const location = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const customer = useCustomerStore((s) => s.customer)
  const hydrateCustomer = useCustomerStore((s) => s.hydrate)
  useSmoothScroll()

  useEffect(() => {
    hydrateCustomer()
  }, [hydrateCustomer])

  const account = customer ? { to: '/account', label: 'My invitations' } : { to: '/account/login', label: 'Sign in' }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  return (
    <div className={`site site--${tone}`}>
      <ImmersiveLayer />
      <a className="site-skip" href="#main">
        Skip to content
      </a>
      <header className={`site-header${scrolled ? ' is-scrolled' : ''}${menuOpen ? ' is-open' : ''}`}>
        <Link to="/" className="site-wordmark" viewTransition aria-label="Wedding Bonanza home">
          Wedding Bonanza
        </Link>
        <nav className="site-nav" aria-label="Primary">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} viewTransition>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="site-header__actions">
          <Link to={account.to} className="site-btn site-btn--quiet" viewTransition>
            {account.label}
          </Link>
          <Link to="/themes" className="site-btn site-btn--gold" data-magnetic viewTransition>
            Choose a design
          </Link>
          <button
            type="button"
            className="site-menu-btn"
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      <div id="site-menu" className={`site-menu${menuOpen ? ' is-open' : ''}`} aria-hidden={!menuOpen}>
        <nav aria-label="Mobile">
          {NAV.map((item, i) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              viewTransition
              tabIndex={menuOpen ? 0 : -1}
              style={{ ['--i' as string]: i }}
            >
              {item.label}
            </NavLink>
          ))}
          <Link to={account.to} tabIndex={menuOpen ? 0 : -1} style={{ ['--i' as string]: NAV.length }}>
            {account.label}
          </Link>
        </nav>
      </div>

      <main id="main" className="site-main">
        {children}
      </main>

      <footer className="site-footer">
        <div className="site-footer__top">
          <Link to="/" className="site-wordmark site-wordmark--lg" viewTransition>
            Wedding Bonanza
          </Link>
          <p>{footerNote || 'The invitation studio for celebrations that deserve an entrance.'}</p>
        </div>
        <div className="site-footer__cols">
          <nav aria-label="Explore">
            <h3>Explore</h3>
            <Link to="/themes" viewTransition>
              Theme worlds
            </Link>
            <Link to="/samples" viewTransition>
              Sample invites
            </Link>
            <Link to="/invite/demo">Live demo invite</Link>
          </nav>
          <nav aria-label="Your account">
            <h3>Your account</h3>
            <Link to="/pricing" viewTransition>
              Pricing
            </Link>
            <Link to={account.to} viewTransition>
              {account.label}
            </Link>
            <Link to="/contact" viewTransition>
              Contact us
            </Link>
          </nav>
          <nav aria-label="Policies">
            <h3>Policies</h3>
            <Link to="/terms" viewTransition>
              Terms
            </Link>
            <Link to="/privacy" viewTransition>
              Privacy
            </Link>
            <Link to="/refund-policy" viewTransition>
              Refunds
            </Link>
            <Link to="/admin/login">Team sign in</Link>
          </nav>
          {socialLinks.length > 0 && (
            <nav aria-label="Follow us">
              <h3>Follow</h3>
              {socialLinks.map(([key, href]) => (
                <a key={key} href={href} target={href.startsWith('https:') ? '_blank' : undefined} rel="noopener noreferrer">
                  {SOCIAL_LABELS[key]}
                </a>
              ))}
            </nav>
          )}
        </div>
        <div className="site-footer__base">
          <p className="site-footer__legal">© {new Date().getFullYear()} Wedding Bonanza. All rights reserved.</p>
          <MotionSwitch />
        </div>
      </footer>
    </div>
  )
}
