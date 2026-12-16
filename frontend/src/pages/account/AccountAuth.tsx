import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { SiteShell } from '../../site/SiteShell'
import { apiError } from '../../lib/api'
import { customerForgot, customerReset } from '../../lib/commerce'
import { useCustomerStore } from '../../store/customerStore'
import { usePageMeta } from '../../site/usePageMeta'
import './portal.css'

/** Only same-site paths are honoured as a post-login destination. */
export function safeNext(value: string | null, fallback = '/account') {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : fallback
}

function AuthFrame({ art, quote, by, children }: { art: string; quote: string; by: string; children: ReactNode }) {
  return (
    <SiteShell>
      <section className="auth">
        <div className="auth__art" aria-hidden="true">
          <img src={art} alt="" />
          <div className="auth__quote">
            <p>{quote}</p>
            <small>{by}</small>
          </div>
        </div>
        <div className="auth__panel">{children}</div>
      </section>
    </SiteShell>
  )
}

export function AccountLogin() {
  usePageMeta('Sign in', 'Sign in to edit, publish and share your wedding invitation.')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const login = useCustomerStore((s) => s.login)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const next = safeNext(params.get('next'))

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      await login(String(fd.get('email')), String(fd.get('password')))
      navigate(next, { replace: true })
    } catch (err) {
      setError(apiError(err, 'We could not sign you in.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame art="/invitation/royal/Wedding-Corridor.webp" quote="Every guest remembers how the invitation opened." by="Wedding Bonanza">
      <form className="auth__form" onSubmit={submit} noValidate={false}>
        <span className="kicker">Welcome back</span>
        <h1 className="pt-title">Sign in</h1>
        <p>Pick up where you left off: edit your invitation, check RSVPs or share your link.</p>
        <label className="field">
          Email
          <input name="email" type="email" autoComplete="email" required aria-invalid={!!error} />
        </label>
        <label className="field">
          Password
          <input name="password" type="password" autoComplete="current-password" required aria-invalid={!!error} />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="site-btn site-btn--gold site-btn--lg" data-magnetic aria-busy={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <Link to="/account/forgot-password" className="text-link">
            Forgot password?
          </Link>
        </div>
        <p className="auth__alt">
          New here? <Link to={`/account/register${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link>
        </p>
      </form>
    </AuthFrame>
  )
}

export function AccountRegister() {
  usePageMeta('Create your account', 'Create an account to buy, customise and share your wedding invitation.')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const register = useCustomerStore((s) => s.register)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const next = safeNext(params.get('next'))

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      await register({
        name: String(fd.get('name')),
        email: String(fd.get('email')),
        phone: String(fd.get('phone') || '') || undefined,
        password: String(fd.get('password')),
        password_confirmation: String(fd.get('password_confirmation')),
      })
      navigate(next, { replace: true })
    } catch (err) {
      setError(apiError(err, 'We could not create your account.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame
      art="/invitation/royal/Dreamy-Pink-Palace-Lake-Terrace.webp"
      quote="Design it tonight. Share it with everyone tomorrow."
      by="Your link stays live until 90 days after the wedding"
    >
      <form className="auth__form" onSubmit={submit}>
        <span className="kicker">Start your invitation</span>
        <h1 className="pt-title">Create an account</h1>
        <p>You will use it to customise your design, publish it and see who is coming.</p>
        <label className="field">
          Your name
          <input name="name" autoComplete="name" required maxLength={120} />
        </label>
        <div className="field-row" style={{ marginTop: '1rem' }}>
          <label className="field">
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label className="field">
            Phone <small>(optional)</small>
            <input name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={32} />
          </label>
        </div>
        <div className="field-row" style={{ marginTop: '1rem' }}>
          <label className="field">
            Password
            <input name="password" type="password" autoComplete="new-password" minLength={8} required />
            <small>At least 8 characters</small>
          </label>
          <label className="field">
            Confirm password
            <input name="password_confirmation" type="password" autoComplete="new-password" minLength={8} required />
          </label>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="site-btn site-btn--gold site-btn--lg" data-magnetic aria-busy={busy}>
            {busy ? 'Creating…' : 'Create account'}
          </button>
        </div>
        <p className="auth__alt">
          Already have one? <Link to={`/account/login${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link>
        </p>
      </form>
    </AuthFrame>
  )
}

export function AccountForgot() {
  usePageMeta('Reset your password')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')
  const [error, setError] = useState('')

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      setDone(await customerForgot(String(fd.get('email'))))
    } catch (err) {
      setError(apiError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame art="/invitation/royal/Sunset-Terrace.webp" quote="It happens to everyone. We'll get you back in." by="Wedding Bonanza">
      <form className="auth__form" onSubmit={submit}>
        <span className="kicker">Account</span>
        <h1 className="pt-title">Forgot your password?</h1>
        <p>Enter the email you signed up with and we will send a reset link. It works for one hour.</p>
        {done ? (
          <p className="notice notice--ok" role="status">
            {done}
          </p>
        ) : (
          <>
            <label className="field">
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button className="site-btn site-btn--gold site-btn--lg" aria-busy={busy}>
                {busy ? 'Sending…' : 'Send reset link'}
              </button>
            </div>
          </>
        )}
        <p className="auth__alt">
          <Link to="/account/login">Back to sign in</Link>
        </p>
      </form>
    </AuthFrame>
  )
}

export function AccountReset() {
  usePageMeta('Choose a new password')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      await customerReset({
        email: String(fd.get('email')),
        token: params.get('token') || '',
        password: String(fd.get('password')),
        password_confirmation: String(fd.get('password_confirmation')),
      })
      navigate('/account/login?reset=1', { replace: true })
    } catch (err) {
      setError(apiError(err, 'This reset link is invalid or has expired.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame art="/invitation/royal/Sunset-Terrace.webp" quote="A fresh start, a new password." by="Wedding Bonanza">
      <form className="auth__form" onSubmit={submit}>
        <span className="kicker">Account</span>
        <h1 className="pt-title">Choose a new password</h1>
        <p>After saving, sign in with your new password.</p>
        <label className="field">
          Email
          <input name="email" type="email" autoComplete="email" defaultValue={params.get('email') || ''} required />
        </label>
        <label className="field">
          New password
          <input name="password" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        <label className="field">
          Confirm new password
          <input name="password_confirmation" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="site-btn site-btn--gold site-btn--lg" aria-busy={busy}>
            {busy ? 'Saving…' : 'Save password'}
          </button>
        </div>
      </form>
    </AuthFrame>
  )
}
