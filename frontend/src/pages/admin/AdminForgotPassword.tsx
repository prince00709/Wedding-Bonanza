import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { forgotAdminPassword } from '../../lib/api'
import './AdminLogin.css'

export function AdminForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    try {
      const res = await forgotAdminPassword(email.trim())
      setMessage(res.message || 'If that email is registered, a reset link has been sent.')
    } catch {
      setError('Unable to process that request right now. Please try again shortly.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="studio-login studio-login--solo">
      <div className="studio-login__solo-card">
        <p className="studio-login__kicker">Account recovery</p>
        <h1>Forgot password</h1>
        <p className="studio-login__lede">
          Enter your studio email. If an admin account exists, we will send a secure reset link.
        </p>
        <form className="studio-login__form" onSubmit={onSubmit}>
          <div className="studio-login__field">
            <label htmlFor="forgot-email">Email Address</label>
            <div className="studio-login__control">
              <input
                id="forgot-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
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
            {loading ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
        <p className="studio-login__foot">
          <Link to="/admin/login">Back to login</Link>
        </p>
      </div>
    </div>
  )
}
