import { useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { SiteShell } from '../../site/SiteShell'
import { resendVerification } from '../../lib/commerce'
import { apiError } from '../../lib/api'
import { useCustomerStore } from '../../store/customerStore'
import './portal.css'

/** Redirects to sign-in when there is no customer session. */
export function useCustomerGuard() {
  const { token, ready, hydrate, refresh } = useCustomerStore()
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    hydrate()
  }, [hydrate])

  useEffect(() => {
    if (!ready) return
    if (!token) {
      setChecked(true)
      return
    }
    void refresh().finally(() => setChecked(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  return { checked, signedIn: !!useCustomerStore.getState().token }
}

export function AccountLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { checked, signedIn } = useCustomerGuard()
  const customer = useCustomerStore((s) => s.customer)
  const logout = useCustomerStore((s) => s.logout)
  const [resent, setResent] = useState('')
  const verified = params.get('verified')

  useEffect(() => {
    document.head.querySelector('meta[name="robots"]')?.setAttribute('content', 'noindex, nofollow')
  }, [])

  if (checked && !signedIn) {
    return <Navigate to={`/account/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }

  const dismissVerified = () => {
    params.delete('verified')
    setParams(params, { replace: true })
  }

  return (
    <SiteShell footerNote="Need a hand with your invitation? We reply within one working day.">
      <div className="pt">
        <div className="wrap">
          {verified === '1' && (
            <p className="notice notice--ok" role="status">
              Your email is confirmed. You can publish your invitation now.
              <button type="button" onClick={dismissVerified}>
                Dismiss
              </button>
            </p>
          )}
          {verified === 'invalid' && (
            <p className="notice notice--bad" role="alert">
              That confirmation link has expired. Send yourself a new one below.
              <button type="button" onClick={dismissVerified}>
                Dismiss
              </button>
            </p>
          )}
          {customer && !customer.email_verified && verified !== '1' && (
            <p className="notice notice--warn">
              <span>
                Confirm <strong>{customer.email}</strong> to publish your invitation. The link is in your inbox.
              </span>
              {resent ? (
                <span>{resent}</span>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setResent(await resendVerification())
                    } catch (err) {
                      setResent(apiError(err))
                    }
                  }}
                >
                  Resend the link
                </button>
              )}
            </p>
          )}

          <div className="pt-head">
            <div>
              <span className="kicker">Your account</span>
              <h1 className="pt-title">
                {customer ? (
                  <>
                    Hello, <em>{customer.name.split(' ')[0]}</em>
                  </>
                ) : (
                  'Your account'
                )}
              </h1>
            </div>
            <button
              type="button"
              className="site-btn site-btn--line"
              onClick={async () => {
                await logout()
                navigate('/', { replace: true })
              }}
            >
              Sign out
            </button>
          </div>

          <nav className="acct-tabs" aria-label="Account">
            <NavLink to="/account" end>
              Invitations
            </NavLink>
            <NavLink to="/account/orders">Orders</NavLink>
            <NavLink to="/account/profile">Profile</NavLink>
          </nav>

          {checked ? <Outlet /> : <div className="skeleton" aria-busy="true" />}
        </div>
      </div>
    </SiteShell>
  )
}
