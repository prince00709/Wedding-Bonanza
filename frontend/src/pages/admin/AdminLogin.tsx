import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import gsap from 'gsap'
import { StudioLoginView } from '../../components/admin/StudioLoginView'
import { fetchLoginAppearancePublic } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import {
  DEFAULT_LOGIN_APPEARANCE,
  mergeLoginAppearance,
  type LoginAppearanceConfig,
} from '../../types/loginAppearance'
import './AdminLogin.css'

const REMEMBER_KEY = 'wb_admin_remember_email'
const EASE_OUT = 'power3.out'

type FieldErrors = { email?: string; password?: string }

export function AdminLogin() {
  const navigate = useNavigate()
  const { token, login } = useAuthStore()
  const rootRef = useRef<HTMLDivElement>(null)
  const visualRef = useRef<HTMLElement>(null)
  const mediaRef = useRef<HTMLDivElement>(null)
  const [config, setConfig] = useState<LoginAppearanceConfig>(DEFAULT_LOGIN_APPEARANCE)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [touched, setTouched] = useState({ email: false, password: false })

  useEffect(() => {
    const saved = localStorage.getItem(REMEMBER_KEY)
    if (saved) {
      setEmail(saved)
      setRemember(true)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void fetchLoginAppearancePublic()
      .then((data) => {
        if (!cancelled) setConfig(mergeLoginAppearance(data.config as Partial<LoginAppearanceConfig>))
      })
      .catch(() => {
        if (!cancelled) setConfig(DEFAULT_LOGIN_APPEARANCE)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (token) return
    const root = rootRef.current
    if (!root) return
    const motion = config.appearance.motion
    if (!motion.entrance_enabled) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const scale = Math.max(0.5, Math.min(1.5, motion.duration_scale || 1))
    const ctx = gsap.context(() => {
      if (reduced) return

      const header = root.querySelector('.studio-login__header')
      const footer = root.querySelector('.studio-login__footer')
      const formBits = root.querySelectorAll('.studio-login__rise')
      const media = root.querySelector('.studio-login__media')
      const copy = root.querySelectorAll('.studio-login__copy > *')
      const hairline = root.querySelector('.studio-login__hairline')

      gsap.set(header, { y: -12, opacity: 0 })
      gsap.set(footer, { opacity: 0 })
      gsap.set(formBits, { y: 20, opacity: 0 })
      gsap.set(copy, { y: 24, opacity: 0 })
      gsap.set(media, { scale: 1.08, opacity: 0 })
      if (hairline) gsap.set(hairline, { scaleY: 0, transformOrigin: 'top' })

      const tl = gsap.timeline({ defaults: { ease: EASE_OUT } })
      tl.to(header, { y: 0, opacity: 1, duration: 0.65 * scale }, 0)
        .to(media, { scale: 1, opacity: 1, duration: 1.25 * scale }, 0.08)
      if (hairline) tl.to(hairline, { scaleY: 1, duration: 0.9 * scale }, 0.2)
      tl.to(formBits, { y: 0, opacity: 1, duration: 0.55 * scale, stagger: 0.05 }, 0.22)
        .to(copy, { y: 0, opacity: 1, duration: 0.7 * scale, stagger: 0.08 }, 0.45)
        .to(footer, { opacity: 1, duration: 0.5 * scale }, 0.7)
    }, root)

    return () => ctx.revert()
  }, [token, config.appearance.motion])

  useEffect(() => {
    if (token || !config.appearance.motion.parallax_enabled) return
    const panel = visualRef.current
    const media = mediaRef.current
    if (!panel || !media) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return

    const onMove = (e: MouseEvent) => {
      const rect = panel.getBoundingClientRect()
      const x = (e.clientX - rect.left) / rect.width - 0.5
      const y = (e.clientY - rect.top) / rect.height - 0.5
      gsap.to(media, {
        x: x * 14,
        y: y * -10,
        duration: 1.05,
        ease: 'power2.out',
        overwrite: 'auto',
      })
    }
    const onLeave = () => {
      gsap.to(media, { x: 0, y: 0, duration: 1.1, ease: EASE_OUT, overwrite: 'auto' })
    }

    panel.addEventListener('mousemove', onMove)
    panel.addEventListener('mouseleave', onLeave)
    return () => {
      panel.removeEventListener('mousemove', onMove)
      panel.removeEventListener('mouseleave', onLeave)
    }
  }, [token, config.appearance.motion.parallax_enabled])

  if (token && !success) return <Navigate to="/admin" replace />

  const validate = (): FieldErrors => {
    const next: FieldErrors = {}
    if (!email.trim()) next.email = 'Please enter your email.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.'
    if (!password) next.password = 'Please enter your password.'
    return next
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setTouched({ email: true, password: true })
    const next = validate()
    setFieldErrors(next)
    setFormError('')
    if (Object.keys(next).length) return

    setLoading(true)
    try {
      await login(email.trim(), password)
      if (remember) localStorage.setItem(REMEMBER_KEY, email.trim())
      else localStorage.removeItem(REMEMBER_KEY)
      setSuccess(true)
      setLoading(false)
      await new Promise((r) => window.setTimeout(r, 550))
      navigate('/admin')
    } catch (err: unknown) {
      setLoading(false)
      const axiosErr = err as {
        response?: { status?: number; data?: { message?: string; errors?: Record<string, string[]> } }
      }
      const status = axiosErr.response?.status
      const apiErrors = axiosErr.response?.data?.errors
      const firstFieldError = apiErrors ? Object.values(apiErrors).flat().find(Boolean) : undefined

      if (status === 422) {
        setFormError(firstFieldError || 'Invalid email or password. Please try again.')
      } else if (status === 429) {
        setFormError(
          axiosErr.response?.data?.message ||
            'Too many failed login attempts. Please wait a minute and try again.',
        )
      } else if (!axiosErr.response) {
        setFormError('Cannot reach the API. Confirm the Laravel server is running on port 8000.')
      } else {
        setFormError(axiosErr.response.data?.message || 'Sign-in failed. Please try again.')
      }
    }
  }

  return (
    <StudioLoginView
      config={config}
      rootRef={rootRef}
      visualRef={visualRef}
      mediaRef={mediaRef}
      form={{
        email,
        password,
        remember,
        showPassword,
        fieldErrors,
        formError,
        loading,
        success,
        touched,
      }}
      onEmailChange={(value) => {
        setEmail(value)
        if (touched.email) setFieldErrors((f) => ({ ...f, email: undefined }))
      }}
      onPasswordChange={(value) => {
        setPassword(value)
        if (touched.password) setFieldErrors((f) => ({ ...f, password: undefined }))
      }}
      onRememberChange={setRemember}
      onTogglePassword={() => setShowPassword((v) => !v)}
      onBlurEmail={() => {
        setTouched((t) => ({ ...t, email: true }))
        setFieldErrors((f) => ({ ...f, email: validate().email }))
      }}
      onBlurPassword={() => {
        setTouched((t) => ({ ...t, password: true }))
        setFieldErrors((f) => ({ ...f, password: validate().password }))
      }}
      onSubmit={onSubmit}
    />
  )
}
