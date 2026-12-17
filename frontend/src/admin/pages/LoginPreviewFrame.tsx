import { useEffect, useMemo, useState } from 'react'
import { StudioLoginView } from '../../components/admin/StudioLoginView'
import { DEFAULT_LOGIN_APPEARANCE, mergeLoginAppearance, type LoginAppearanceConfig } from '../../types/loginAppearance'
import '../../pages/admin/AdminLogin.css'

/** The login screen rendered from whatever config the Login page editor posts in, so media queries respond to the frame width. */
export function LoginPreviewFrame() {
  const [config, setConfig] = useState<LoginAppearanceConfig>(DEFAULT_LOGIN_APPEARANCE)
  const form = useMemo(
    () => ({
      email: '',
      password: '',
      remember: true,
      showPassword: false,
      fieldErrors: {},
      formError: '',
      loading: false,
      success: false,
      touched: { email: false, password: false },
    }),
    [],
  )

  useEffect(() => {
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex, nofollow'
    document.head.appendChild(robots)

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== 'wb-login-draft') return
      setConfig(mergeLoginAppearance(e.data.config as Partial<LoginAppearanceConfig>))
    }
    window.addEventListener('message', onMessage)
    window.parent?.postMessage({ type: 'wb-login-preview-ready' }, window.location.origin)
    return () => {
      window.removeEventListener('message', onMessage)
      robots.remove()
    }
  }, [])

  return (
    <div style={{ height: '100dvh' }}>
      <StudioLoginView config={config} preview form={form} />
    </div>
  )
}
