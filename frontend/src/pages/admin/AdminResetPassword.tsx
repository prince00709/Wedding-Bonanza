import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { resetAdminPassword } from '../../lib/api'
import './AdminLogin.css'

export function AdminResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const email = useMemo(() => params.get('email') || '', [params])
  const token = useMemo(() => params.get('token') || '', [params])
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setMessage('')
    if (!email || !token) {
      setError('This reset link is incomplete. Request a new one from the login page.')
      return
    }
    if (password !== passwordConfirmation) {
      setError('Passwords do not match.')
      return
    }
    setLoading(true)
    try {
      await resetAdminPassword({
        email,
        token,
        password,
        password_confirmation: passwordConfirmation,
      })
      setMessage('Password updated. Redirecting to login…')
      window.setTimeout(() => navigate('/admin/login', { replace: true }), 1200)
    } catch (err: any) {
      const apiMessage =
        err?.response?.data?.message ||
        err?.response?.data?.errors?.token?.[0] ||
        err?.response?.data?.errors?.password?.[0] ||
        'Unable to reset password. The link may have expired.'
      setError(apiMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="studio-login studio-login--solo">
      <div className="studio-login__solo-card">
        <p className="studio-login__kicker">Security</p>
        <h1>Set a new password</h1>
        <p className="studio-login__lede">Choose a strong password for your Wedding Bonanza studio account.</p>
        <form className="studio-login__form" onSubmit={onSubmit}>
          <div className="studio-login__field">
            <label htmlFor="reset-email">Email</label>
            <div className="studio-login__control">
              <input id="reset-email" type="email" value={email} readOnly />
            </div>
          </div>
          <div className="studio-login__field">
            <label htmlFor="reset-password">New password</label>
            <div className="studio-login__control">
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={12}
              />
            </div>
          </div>
          <div className="studio-login__field">
            <label htmlFor="reset-password-confirm">Confirm password</label>
            <div className="studio-login__control">
              <input
                id="reset-password-confirm"
                type="password"
                autoComplete="new-password"
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                required
                minLength={12}
              />
            </div>
          </div>
          {error && (
            <p className="studio-login__error" role="alert">
              {error}
            </p>
          )}
          {message && <p className="studio-login__hint" style={{ color: '#9dcea8' }}>{message}</p>}
          <button type="submit" className="studio-login__btn studio-login__btn--gold studio-login__btn--wide" disabled={loading}>
            {loading ? 'Updating…' : 'Update password'}
          </button>
        </form>
        <p className="studio-login__foot">
          <Link to="/admin/login">Back to login</Link>
        </p>
      </div>
    </div>
  )
}
