import type { ThemeDefinition } from '../types'

export const gardenTheme: ThemeDefinition = {
  slug: 'garden',
  name: 'Garden Soirée',
  description: 'Daylight florals, soft serif, photo-led meet — no palace terrace.',
  previewImage: '/invitation/royal/Watercolor-Pink-Floral-Corner-Garland.webp',
  rootClassName: 'guest-experience--garden',
  tokens: {
    color: {
      brand: '#2F4A3C',
      accent: '#C4A574',
      surface: '#F5F0E6',
      ink: '#2A332C',
      blush: '#E8D5C4',
    },
    typography: {
      display: "'Playfair Display', Georgia, serif",
      script: "'Great Vibes', cursive",
      sans: "'Outfit', 'Segoe UI', sans-serif",
    },
    motion: {
      durationFast: '160ms',
      durationSlow: '800ms',
      easeOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
    },
    radius: '16px',
  },
  capabilities: {
    supportsCinematicCall: false,
    supports3d: false,
    supportsOverlays: true,
  },
  guestSections: [
    { type: 'palace_hero', label: 'Garden Hero', defaultEnabled: true, defaultOrder: 0, layoutVariants: ['photo_band'] },
    { type: 'overlays', label: 'Petals', defaultEnabled: true, defaultOrder: 1 },
    { type: 'meet_couple', label: 'Meet The Couple', defaultEnabled: true, defaultOrder: 2, layoutVariants: ['photo_led'] },
    { type: 'save_the_date', label: 'Save The Date', defaultEnabled: true, defaultOrder: 3 },
    { type: 'gallery', label: 'Gallery', defaultEnabled: true, defaultOrder: 4 },
    { type: 'events', label: 'Celebrations', defaultEnabled: true, defaultOrder: 5 },
    { type: 'contacts', label: 'Contacts', defaultEnabled: true, defaultOrder: 6 },
    { type: 'rsvp', label: 'RSVP', defaultEnabled: true, defaultOrder: 7 },
    { type: 'closing', label: 'Closing', defaultEnabled: true, defaultOrder: 8 },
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
