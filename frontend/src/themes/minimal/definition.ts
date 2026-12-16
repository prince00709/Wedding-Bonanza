import type { ThemeDefinition } from '../types'

export const minimalTheme: ThemeDefinition = {
  slug: 'minimal',
  name: 'Modern Minimal',
  description: 'Typographic hero, restrained motion, editorial gallery.',
  previewImage: '/invitation/royal/Heart-Gold.png',
  rootClassName: 'guest-experience--minimal',
  tokens: {
    color: {
      brand: '#111111',
      accent: '#8B3A4B',
      surface: '#FAFAF8',
      ink: '#1A1A1A',
      blush: '#F0EDEA',
    },
    typography: {
      display: "'Playfair Display', Georgia, serif",
      script: "'Cormorant Garamond', Georgia, serif",
      sans: "'Outfit', 'Segoe UI', sans-serif",
    },
    motion: {
      durationFast: '140ms',
      durationSlow: '600ms',
      easeOut: 'cubic-bezier(0.25, 1, 0.5, 1)',
    },
    radius: '4px',
  },
  capabilities: {
    supportsCinematicCall: false,
    supports3d: false,
    supportsOverlays: false,
  },
  guestSections: [
    { type: 'palace_hero', label: 'Type Hero', defaultEnabled: true, defaultOrder: 0, layoutVariants: ['type_only'] },
    { type: 'meet_couple', label: 'The Couple', defaultEnabled: true, defaultOrder: 1, layoutVariants: ['editorial'] },
    { type: 'save_the_date', label: 'The Date', defaultEnabled: true, defaultOrder: 2 },
    { type: 'gallery', label: 'Gallery', defaultEnabled: true, defaultOrder: 3, layoutVariants: ['editorial'] },
    { type: 'events', label: 'Schedule', defaultEnabled: true, defaultOrder: 4 },
    { type: 'rsvp', label: 'RSVP', defaultEnabled: true, defaultOrder: 5 },
    { type: 'closing', label: 'Closing', defaultEnabled: true, defaultOrder: 6 },
  ],
  marketingSections: [
    { type: 'hero', label: 'Hero', defaultEnabled: true, defaultOrder: 0 },
    { type: 'value_props', label: 'Value Props', defaultEnabled: true, defaultOrder: 1 },
    { type: 'theme_showcase', label: 'Theme Showcase', defaultEnabled: true, defaultOrder: 2 },
    { type: 'how_it_works', label: 'How It Works', defaultEnabled: true, defaultOrder: 3 },
    { type: 'pricing_or_cta', label: 'CTA', defaultEnabled: true, defaultOrder: 4 },
    { type: 'footer', label: 'Footer', defaultEnabled: true, defaultOrder: 5 },
  ],
}
