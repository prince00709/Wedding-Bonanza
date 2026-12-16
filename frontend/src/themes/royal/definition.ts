import type { ThemeDefinition } from '../types'

export const royalTheme: ThemeDefinition = {
  slug: 'royal',
  name: 'Royal Palace',
  description: 'Cinematic call, palace terrace hero, peach scroll sections, floral tableau.',
  previewImage: '/invitation/royal/Dreamy-Pink-Palace-Lake-Terrace.webp',
  rootClassName: 'guest-experience--royal',
  tokens: {
    color: {
      brand: '#4A0E1F',
      accent: '#D4AF7A',
      surface: '#f0d2c4',
      ink: '#5a3038',
      blush: '#ffd6e0',
    },
    typography: {
      display: "'Cormorant Garamond', Georgia, serif",
      script: "'Great Vibes', cursive",
      sans: "'Outfit', 'Segoe UI', sans-serif",
    },
    motion: {
      durationFast: '180ms',
      durationSlow: '900ms',
      easeOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
    },
    radius: '12px',
  },
  capabilities: {
    supportsCinematicCall: true,
    supports3d: false,
    supportsOverlays: true,
  },
  guestSections: [
    { type: 'incoming_call', label: 'Incoming Call', defaultEnabled: true, defaultOrder: 0 },
    { type: 'palace_hero', label: 'Palace Hero', defaultEnabled: true, defaultOrder: 1 },
    { type: 'overlays', label: 'Petals & Fanush', defaultEnabled: true, defaultOrder: 2 },
    { type: 'meet_couple', label: 'Meet The Couple', defaultEnabled: true, defaultOrder: 3 },
    { type: 'save_the_date', label: 'Save The Date', defaultEnabled: true, defaultOrder: 4 },
    { type: 'gallery', label: 'Photo Memories', defaultEnabled: true, defaultOrder: 5 },
    { type: 'events', label: 'Functions', defaultEnabled: true, defaultOrder: 6 },
    { type: 'contacts', label: 'Contacts', defaultEnabled: true, defaultOrder: 7 },
    { type: 'rsvp', label: 'RSVP', defaultEnabled: true, defaultOrder: 8 },
    { type: 'closing', label: 'Closing', defaultEnabled: true, defaultOrder: 9 },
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
