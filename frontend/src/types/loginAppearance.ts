export type BrandMode = 'text' | 'logo' | 'logo_text'
export type FontFamilyToken = 'display' | 'sans' | 'custom'
export type HeroCopyPosition = 'top' | 'center' | 'bottom'

export interface LoginNavLink {
  label: string
  href: string
}

export interface LoginAppearanceConfig {
  brand: {
    mode: BrandMode
    text: string
    logo_url: string | null
    logo_url_mobile: string | null
    logo_media_id: number | null
    logo_media_id_mobile: number | null
    logo_height: number
    logo_height_mobile: number
    show_mark: boolean
    text_style: {
      font_family: FontFamilyToken
      custom_font: string
      font_size: number
      font_weight: number
      letter_spacing: number
      text_transform: 'none' | 'uppercase' | 'capitalize'
      color: string
      align: 'left' | 'center' | 'right'
    }
  }
  nav: {
    enabled: boolean
    links: LoginNavLink[]
    show_actions: boolean
    primary_cta_label: string
    primary_cta_href: string
    login_label: string
  }
  auth: {
    kicker: string
    headline: string
    lede: string
    submit_label: string
    return_label: string
    return_href: string
    request_prefix: string
    request_label: string
    request_email: string
    email_placeholder: string
    password_placeholder: string
  }
  hero: {
    image_url: string | null
    image_url_mobile: string | null
    media_id: number | null
    media_id_mobile: number | null
    object_fit: 'cover' | 'contain' | 'fill'
    object_position: string
    object_position_mobile: string
    overlay_opacity: number
    overlay_color: string
    gradient: string
    show_hairline: boolean
    copy: {
      visible: boolean
      align: 'left' | 'center' | 'right'
      position: HeroCopyPosition
      kicker: string
      headline: string
      body: string
    }
  }
  footer: {
    copyright: string
    links: LoginNavLink[]
  }
  appearance: {
    colors: {
      black: string
      charcoal: string
      burgundy: string
      champagne: string
      champagne_bright: string
      ivory: string
      muted: string
      line: string
      panel: string
      accent: string
    }
    layout: {
      hero_ratio: number
      auth_max_width: number
      show_shadows: boolean
      show_decorative: boolean
    }
    motion: {
      entrance_enabled: boolean
      parallax_enabled: boolean
      duration_scale: number
    }
    typography: {
      display_font: string
      body_font: string
    }
    button: {
      style: LoginButtonStyle
      radius: number
    }
  }
}

export type LoginButtonStyle = 'gold' | 'solid' | 'outline'

export const DEFAULT_LOGIN_APPEARANCE: LoginAppearanceConfig = {
  brand: {
    mode: 'text',
    text: 'Wedding Bonanza',
    logo_url: null,
    logo_url_mobile: null,
    logo_media_id: null,
    logo_media_id_mobile: null,
    logo_height: 36,
    logo_height_mobile: 28,
    show_mark: true,
    text_style: {
      font_family: 'custom',
      custom_font: 'var(--font-fraktur)',
      font_size: 30,
      font_weight: 700,
      letter_spacing: 0.04,
      text_transform: 'none',
      color: '',
      align: 'left',
    },
  },
  nav: {
    enabled: true,
    links: [
      { label: 'Home', href: '/' },
      { label: 'Themes', href: '/themes' },
      { label: 'Sample Invites', href: '/samples' },
      { label: 'Studio', href: '/admin' },
    ],
    show_actions: true,
    primary_cta_label: 'View Invite',
    primary_cta_href: '/samples',
    login_label: 'Login',
  },
  auth: {
    kicker: 'Welcome back',
    headline: 'Login to Your Studio',
    lede: 'Sign in to craft invitations, curate themes, and publish guest experiences with quiet precision.',
    submit_label: 'Login',
    return_label: 'Return to Wedding Bonanza',
    return_href: '/',
    request_prefix: 'Need studio access?',
    request_label: 'Request an account',
    request_email: 'admin@weddingbonanza.com',
    email_placeholder: 'you@studio.com',
    password_placeholder: 'Enter your password',
  },
  hero: {
    image_url: '/invitation/studio/login-hero.jpg',
    image_url_mobile: null,
    media_id: null,
    media_id_mobile: null,
    object_fit: 'cover',
    object_position: '50% 40%',
    object_position_mobile: '50% 35%',
    overlay_opacity: 0.42,
    overlay_color: '#0b0708',
    gradient: 'linear-gradient(180deg, transparent 28%, rgba(11, 7, 8, 0.88) 100%)',
    show_hairline: true,
    copy: {
      visible: true,
      align: 'left',
      position: 'bottom',
      kicker: 'Crafted for celebration',
      headline: 'Elegance Begins in the Studio',
      body: 'Compose cinematic guest journeys — palace terraces, garden soirées, and quiet editorial invites — from one refined workspace.',
    },
  },
  footer: {
    copyright: 'Wedding Bonanza. All rights reserved.',
    links: [
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
      { label: 'Cookie Policy', href: '/cookies' },
      { label: 'Accessibility', href: '/accessibility' },
    ],
  },
  appearance: {
    colors: {
      black: '#0b0708',
      charcoal: '#161012',
      burgundy: '#4a0e1f',
      champagne: '#c5a059',
      champagne_bright: '#dfc07a',
      ivory: '#f4efe6',
      muted: 'rgba(244, 239, 230, 0.62)',
      line: 'rgba(244, 239, 230, 0.12)',
      panel: '',
      accent: '',
    },
    layout: {
      hero_ratio: 0.48,
      auth_max_width: 420,
      show_shadows: true,
      show_decorative: true,
    },
    motion: {
      entrance_enabled: true,
      parallax_enabled: true,
      duration_scale: 1,
    },
    typography: {
      display_font: '',
      body_font: '',
    },
    button: {
      style: 'gold',
      radius: 999,
    },
  },
}

// Older saved appearances pointed every legal link at the home page.
const LEGAL_HREFS: Record<string, string> = {
  'privacy policy': '/privacy',
  'terms of service': '/terms',
  'cookie policy': '/cookies',
  accessibility: '/accessibility',
  'refund policy': '/refund-policy',
}

export function mergeLoginAppearance(partial?: Partial<LoginAppearanceConfig> | null): LoginAppearanceConfig {
  if (!partial) return structuredClone(DEFAULT_LOGIN_APPEARANCE)
  const merged = deepMerge(
    structuredClone(DEFAULT_LOGIN_APPEARANCE) as unknown as Record<string, unknown>,
    partial as unknown as Record<string, unknown>,
  ) as unknown as LoginAppearanceConfig
  merged.footer.links = (merged.footer.links || []).map((link) => {
    const legal = LEGAL_HREFS[link.label.trim().toLowerCase()]
    return legal && (!link.href || link.href === '/' || link.href === '#') ? { ...link, href: legal } : link
  })
  return merged
}

function deepMerge(base: Record<string, unknown>, overlay: Record<string, unknown>): Record<string, unknown> {
  for (const [key, value] of Object.entries(overlay)) {
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      typeof base[key] === 'object' &&
      base[key] &&
      !Array.isArray(base[key])
    ) {
      base[key] = deepMerge(base[key] as Record<string, unknown>, value as Record<string, unknown>)
    } else if (value !== undefined) {
      base[key] = value
    }
  }
  return base
}

export function loginAppearanceCssVars(config: LoginAppearanceConfig): Record<string, string> {
  const c = config.appearance.colors
  const layout = config.appearance.layout
  const typo = config.appearance.typography
  const brand = config.brand.text_style
  const vars: Record<string, string> = {
    '--sl-black': c.black || '#0b0708',
    '--sl-charcoal': c.charcoal || '#161012',
    '--sl-burgundy': c.burgundy || '#4a0e1f',
    '--sl-champagne': c.champagne || '#c5a059',
    '--sl-champagne-bright': c.champagne_bright || '#dfc07a',
    '--sl-ivory': c.ivory || '#f4efe6',
    '--sl-muted': c.muted || 'rgba(244, 239, 230, 0.62)',
    '--sl-line': c.line || 'rgba(244, 239, 230, 0.12)',
    '--sl-hero-fr': `${Math.max(30, Math.min(70, Math.round((layout.hero_ratio || 0.48) * 100)))}fr`,
    '--sl-auth-fr': `${Math.max(30, Math.min(70, Math.round((1 - (layout.hero_ratio || 0.48)) * 100)))}fr`,
    '--sl-auth-max': `${layout.auth_max_width || 420}px`,
    '--sl-brand-size': `${brand.font_size || 17}px`,
    '--sl-brand-weight': String(brand.font_weight || 500),
    '--sl-brand-tracking': `${brand.letter_spacing ?? 0.12}em`,
    '--sl-brand-transform': brand.text_transform || 'uppercase',
    '--sl-logo-h': `${config.brand.logo_height || 36}px`,
    '--sl-logo-h-mobile': `${config.brand.logo_height_mobile || 28}px`,
    '--sl-hero-fit': config.hero.object_fit || 'cover',
    '--sl-hero-pos': config.hero.object_position || '50% 40%',
    '--sl-hero-pos-mobile': config.hero.object_position_mobile || config.hero.object_position || '50% 35%',
    '--sl-overlay-opacity': String(config.hero.overlay_opacity ?? 0.42),
    '--sl-overlay-color': config.hero.overlay_color || '#0b0708',
    '--sl-hero-gradient': config.hero.gradient || 'none',
    '--sl-btn-radius': `${Math.max(0, Math.min(999, config.appearance.button?.radius ?? 999))}px`,
  }
  if (c.panel) vars['--sl-panel'] = c.panel
  if (c.accent) vars['--sl-accent'] = c.accent
  if (brand.color) vars['--sl-brand-color'] = brand.color
  if (typo.display_font) vars['--sl-display-font'] = typo.display_font
  if (typo.body_font) vars['--sl-body-font'] = typo.body_font
  if (brand.font_family === 'custom' && brand.custom_font) {
    vars['--sl-brand-font'] = brand.custom_font
  } else if (brand.font_family === 'sans') {
    vars['--sl-brand-font'] = 'var(--font-sans)'
  } else {
    vars['--sl-brand-font'] = 'var(--font-display)'
  }
  return vars
}

export function resolveMediaUrl(path: string | null | undefined): string {
  if (!path) return ''
  if (/^https?:\/\//i.test(path) || path.startsWith('/')) return path
  return `http://127.0.0.1:8000/storage/${path.replace(/^\/?storage\//, '')}`
}
