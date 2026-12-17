import { Link } from 'react-router-dom'
import type { CSSProperties, FormEvent, ReactNode } from 'react'
import {
  loginAppearanceCssVars,
  resolveMediaUrl,
  type LoginAppearanceConfig,
} from '../../types/loginAppearance'
import '../../pages/admin/AdminLogin.css'

function IconMail() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.25" y="5.75" width="17.5" height="12.5" rx="1.25" stroke="currentColor" strokeWidth="1.2" />
      <path d="m4.2 7.4 7.8 5.4 7.8-5.4" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  )
}

function IconLock() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5.75" y="10.75" width="12.5" height="8.5" rx="1.25" stroke="currentColor" strokeWidth="1.2" />
      <path d="M8.5 10.75V8.2a3.5 3.5 0 0 1 7 0v2.55" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

function IconEye({ open }: { open: boolean }) {
  return open ? (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2.8 12S6.2 6.2 12 6.2 21.2 12 21.2 12 17.8 17.8 12 17.8 2.8 12 2.8 12Z" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="2.4" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2.8 12S6.2 6.2 12 6.2 21.2 12 21.2 12 17.8 17.8 12 17.8 2.8 12 2.8 12Z" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="2.4" stroke="currentColor" strokeWidth="1.2" />
      <path d="m4.2 19.2 15.6-14.4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

export interface StudioLoginFormState {
  email: string
  password: string
  remember: boolean
  showPassword: boolean
  fieldErrors: { email?: string; password?: string }
  formError: string
  loading: boolean
  success: boolean
  touched: { email: boolean; password: boolean }
}

interface StudioLoginViewProps {
  config: LoginAppearanceConfig
  rootRef?: React.RefObject<HTMLDivElement | null>
  visualRef?: React.RefObject<HTMLElement | null>
  mediaRef?: React.RefObject<HTMLDivElement | null>
  preview?: boolean
  form?: StudioLoginFormState
  onEmailChange?: (value: string) => void
  onPasswordChange?: (value: string) => void
  onRememberChange?: (value: boolean) => void
  onTogglePassword?: () => void
  onBlurEmail?: () => void
  onBlurPassword?: () => void
  onSubmit?: (e: FormEvent) => void
  formSlot?: ReactNode
}

function BrandMark({ config }: { config: LoginAppearanceConfig }) {
  const { brand } = config
  const logoDesktop = resolveMediaUrl(brand.logo_url)
  const logoMobile = resolveMediaUrl(brand.logo_url_mobile || brand.logo_url)
  const showLogo = brand.mode === 'logo' || brand.mode === 'logo_text'
  const showText = brand.mode === 'text' || brand.mode === 'logo_text'

  return (
    <Link to="/" className={`studio-login__brand studio-login__brand--${brand.mode}`}>
      {brand.show_mark && brand.mode === 'text' && <span className="studio-login__brand-dot" aria-hidden />}
      {showLogo && (
        <>
          {logoDesktop ? (
            <img
              className="studio-login__brand-logo studio-login__brand-logo--desktop"
              src={logoDesktop}
              alt={brand.text || 'Brand'}
              style={{ height: brand.logo_height }}
            />
          ) : (
            <span className="studio-login__brand-logo-fallback">Logo</span>
          )}
          {logoMobile ? (
            <img
              className="studio-login__brand-logo studio-login__brand-logo--mobile"
              src={logoMobile}
              alt={brand.text || 'Brand'}
              style={{ height: brand.logo_height_mobile }}
            />
          ) : null}
        </>
      )}
      {showText && <span className="studio-login__brand-text">{brand.text}</span>}
    </Link>
  )
}

export function StudioLoginView({
  config,
  rootRef,
  visualRef,
  mediaRef,
  preview = false,
  form,
  onEmailChange,
  onPasswordChange,
  onRememberChange,
  onTogglePassword,
  onBlurEmail,
  onBlurPassword,
  onSubmit,
  formSlot,
}: StudioLoginViewProps) {
  const cssVars = loginAppearanceCssVars(config) as CSSProperties
  const heroDesktop = resolveMediaUrl(config.hero.image_url)
  const heroMobile = resolveMediaUrl(config.hero.image_url_mobile || config.hero.image_url)
  const year = new Date().getFullYear()
  const layoutClass = [
    'studio-login',
    form?.loading ? 'is-loading' : '',
    form?.success ? 'is-success' : '',
    preview ? 'is-preview' : '',
    config.appearance.layout.show_shadows ? '' : 'no-shadows',
    config.appearance.layout.show_decorative ? '' : 'no-decorative',
    config.appearance.button?.style && config.appearance.button.style !== 'gold' ? `btn-${config.appearance.button.style}` : '',
  ]
    .filter(Boolean)
    .join(' ')

  const navLink = (href: string, label: string, key: string) => {
    if (preview) {
      return (
        <span key={key} className="studio-login__nav-static">
          {label}
        </span>
      )
    }
    if (href.startsWith('http') || href.startsWith('mailto:')) {
      return (
        <a key={key} href={href}>
          {label}
        </a>
      )
    }
    return (
      <Link key={key} to={href}>
        {label}
      </Link>
    )
  }

  return (
    <div ref={rootRef} className={layoutClass} style={cssVars}>
      <header className="studio-login__header">
        <BrandMark config={config} />

        {config.nav.enabled && (
          <nav className="studio-login__nav" aria-label="Primary">
            {config.nav.links.map((link, i) => navLink(link.href, link.label, `nav-${i}`))}
          </nav>
        )}

        {config.nav.show_actions && (
          <div className="studio-login__actions">
            {preview ? (
              <>
                <span className="studio-login__btn studio-login__btn--ghost">{config.nav.primary_cta_label}</span>
                <span className="studio-login__btn studio-login__btn--gold studio-login__btn--sm" aria-current="page">
                  {config.nav.login_label}
                </span>
              </>
            ) : (
              <>
                <Link to={config.nav.primary_cta_href || '/invite/demo'} className="studio-login__btn studio-login__btn--ghost">
                  {config.nav.primary_cta_label}
                </Link>
                <span className="studio-login__btn studio-login__btn--gold studio-login__btn--sm" aria-current="page">
                  {config.nav.login_label}
                </span>
              </>
            )}
          </div>
        )}
      </header>

      <div className="studio-login__stage">
        <section className="studio-login__auth" aria-labelledby="studio-login-heading">
          <div className="studio-login__auth-inner">
            <p className="studio-login__kicker studio-login__rise">{config.auth.kicker}</p>
            <h1 id="studio-login-heading" className="studio-login__rise">
              {config.auth.headline}
            </h1>
            <p className="studio-login__lede studio-login__rise">{config.auth.lede}</p>

            {formSlot ||
              (form && (
                <form className="studio-login__form studio-login__rise" onSubmit={onSubmit} noValidate>
                  <div className={`studio-login__field${form.touched.email && form.fieldErrors.email ? ' is-invalid' : ''}`}>
                    <label htmlFor="studio-email">Email Address</label>
                    <div className="studio-login__control">
                      <span className="studio-login__icon" aria-hidden>
                        <IconMail />
                      </span>
                      <input
                        id="studio-email"
                        type="email"
                        autoComplete="username"
                        placeholder={config.auth.email_placeholder}
                        value={form.email}
                        onChange={(e) => onEmailChange?.(e.target.value)}
                        onBlur={onBlurEmail}
                        aria-invalid={Boolean(form.touched.email && form.fieldErrors.email)}
                        required
                        disabled={preview}
                      />
                    </div>
                    {form.touched.email && form.fieldErrors.email && (
                      <p className="studio-login__hint" role="alert">
                        {form.fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div
                    className={`studio-login__field${form.touched.password && form.fieldErrors.password ? ' is-invalid' : ''}`}
                  >
                    <label htmlFor="studio-password">Password</label>
                    <div className="studio-login__control">
                      <span className="studio-login__icon" aria-hidden>
                        <IconLock />
                      </span>
                      <input
                        id="studio-password"
                        type={form.showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder={config.auth.password_placeholder}
                        value={form.password}
                        onChange={(e) => onPasswordChange?.(e.target.value)}
                        onBlur={onBlurPassword}
                        aria-invalid={Boolean(form.touched.password && form.fieldErrors.password)}
                        required
                        disabled={preview}
                      />
                      <button
                        type="button"
                        className="studio-login__reveal"
                        onClick={onTogglePassword}
                        aria-label={form.showPassword ? 'Hide password' : 'Show password'}
                        disabled={preview}
                      >
                        <IconEye open={form.showPassword} />
                      </button>
                    </div>
                    {form.touched.password && form.fieldErrors.password && (
                      <p className="studio-login__hint" role="alert">
                        {form.fieldErrors.password}
                      </p>
                    )}
                  </div>

                  <div className="studio-login__meta">
                    <label className="studio-login__remember">
                      <input
                        type="checkbox"
                        checked={form.remember}
                        onChange={(e) => onRememberChange?.(e.target.checked)}
                        disabled={preview}
                      />
                      <span aria-hidden />
                      Remember me
                    </label>
                    {preview ? <span>Forgot Password?</span> : <Link to="/admin/forgot-password">Forgot Password?</Link>}
                  </div>

                  {form.formError && (
                    <p className="studio-login__error" role="alert">
                      {form.formError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="studio-login__btn studio-login__btn--gold studio-login__btn--wide"
                    disabled={preview || form.loading || form.success}
                  >
                    <span className="studio-login__btn-text">
                      {form.success
                        ? 'Entering studio…'
                        : form.loading
                          ? 'Signing in…'
                          : config.auth.submit_label}
                    </span>
                    <span className="studio-login__spinner" aria-hidden />
                  </button>
                </form>
              ))}

            <div className="studio-login__rule studio-login__rise" role="separator">
              <span>or</span>
            </div>

            {preview ? (
              <span className="studio-login__btn studio-login__btn--outline studio-login__rise">{config.auth.return_label}</span>
            ) : (
              <Link to={config.auth.return_href || '/'} className="studio-login__btn studio-login__btn--outline studio-login__rise">
                {config.auth.return_label}
              </Link>
            )}

            <p className="studio-login__foot studio-login__rise">
              {config.auth.request_prefix}{' '}
              <a href={`mailto:${config.auth.request_email}`}>{config.auth.request_label}</a>
            </p>
          </div>
        </section>

        <aside ref={visualRef} className="studio-login__visual" aria-label="Studio atmosphere">
          {config.hero.show_hairline && <div className="studio-login__hairline" aria-hidden />}
          <div ref={mediaRef} className="studio-login__media">
            {heroDesktop ? (
              <>
                <img
                  className="studio-login__hero-img studio-login__hero-img--desktop"
                  src={heroDesktop}
                  alt=""
                  width={1200}
                  height={1600}
                  decoding="async"
                  fetchPriority={preview ? 'low' : 'high'}
                />
                {heroMobile && (
                  <img
                    className="studio-login__hero-img studio-login__hero-img--mobile"
                    src={heroMobile}
                    alt=""
                    width={900}
                    height={1200}
                    decoding="async"
                  />
                )}
              </>
            ) : (
              <div className="studio-login__hero-empty">Add a hero image</div>
            )}
          </div>
          <div className="studio-login__scrim" aria-hidden />
          {config.hero.copy.visible && (
            <div
              className={`studio-login__copy studio-login__copy--${config.hero.copy.position} studio-login__copy--${config.hero.copy.align}`}
            >
              <p className="studio-login__kicker">{config.hero.copy.kicker}</p>
              <h2>{config.hero.copy.headline}</h2>
              <p>{config.hero.copy.body}</p>
            </div>
          )}
        </aside>
      </div>

      <footer className="studio-login__footer">
        <p>
          © {year} {config.footer.copyright}
        </p>
        <nav aria-label="Legal">
          {config.footer.links.map((link, i) =>
            preview ? <span key={`f-${i}`}>{link.label}</span> : navLink(link.href || '/', link.label, `f-${i}`),
          )}
        </nav>
      </footer>
    </div>
  )
}
