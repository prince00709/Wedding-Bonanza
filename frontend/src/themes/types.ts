export type ThemeSlug = 'royal' | 'night' | 'garden' | 'minimal' | (string & {})

export type GuestSectionType =
  | 'incoming_call'
  | 'palace_hero'
  | 'overlays'
  | 'meet_couple'
  | 'save_the_date'
  | 'gallery'
  | 'events'
  | 'contacts'
  | 'rsvp'
  | 'closing'

export type MarketingSectionType =
  | 'hero'
  | 'value_props'
  | 'theme_showcase'
  | 'how_it_works'
  | 'pricing_or_cta'
  | 'footer'

export interface ThemeTokens {
  color: {
    brand: string
    accent: string
    surface: string
    ink: string
    blush: string
  }
  typography: {
    display: string
    script: string
    sans: string
  }
  motion: {
    durationFast: string
    durationSlow: string
    easeOut: string
  }
  radius: string
}

export interface ThemeSectionDef {
  type: GuestSectionType | MarketingSectionType
  label: string
  defaultEnabled: boolean
  defaultOrder: number
  layoutVariants?: string[]
}

export interface ThemeCapabilities {
  supportsCinematicCall: boolean
  supports3d: boolean
  supportsOverlays: boolean
}

export interface ThemeDefinition {
  slug: ThemeSlug
  name: string
  description: string
  previewImage: string
  tokens: ThemeTokens
  guestSections: ThemeSectionDef[]
  marketingSections: ThemeSectionDef[]
  capabilities: ThemeCapabilities
  /** CSS class applied to guest root */
  rootClassName: string
}

export interface SectionInstance {
  id?: number
  surface: 'marketing' | 'invitation'
  theme_section_type: string
  enabled: boolean
  sort_order: number
  layout_variant?: string | null
  content?: Record<string, unknown>
  style?: Record<string, unknown>
  visibility?: Record<string, unknown>
  media_refs?: number[]
}

export function mergeTokens(base: ThemeTokens, override?: Partial<ThemeTokens> | null): ThemeTokens {
  if (!override) return base
  return {
    color: { ...base.color, ...(override.color || {}) },
    typography: { ...base.typography, ...(override.typography || {}) },
    motion: { ...base.motion, ...(override.motion || {}) },
    radius: override.radius ?? base.radius,
  }
}

export function tokensToCssVars(tokens: ThemeTokens): Record<string, string> {
  return {
    '--theme-brand': tokens.color.brand,
    '--theme-accent': tokens.color.accent,
    '--theme-surface': tokens.color.surface,
    '--theme-ink': tokens.color.ink,
    '--theme-blush': tokens.color.blush,
    '--theme-font-display': tokens.typography.display,
    '--theme-font-script': tokens.typography.script,
    '--theme-font-sans': tokens.typography.sans,
    '--theme-motion-fast': tokens.motion.durationFast,
    '--theme-motion-slow': tokens.motion.durationSlow,
    '--theme-ease-out': tokens.motion.easeOut,
    '--theme-radius': tokens.radius,
  }
}
