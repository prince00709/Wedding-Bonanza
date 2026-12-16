import type { ThemeDefinition } from '../types'
import { royalTheme } from '../royal/definition'

/** The palace world after dark: same guest journey as Royal, graded for night. */
export const nightTheme: ThemeDefinition = {
  slug: 'night',
  name: 'Midnight Palace',
  description: 'Candlelit night terrace: navy sky, gold candlelight, the palace glowing after dark, ivory scroll sections.',
  previewImage: '/invitation/themes/night-tall.webp',
  rootClassName: 'guest-experience--night',
  tokens: {
    color: {
      brand: '#141B33',
      accent: '#DFC07A',
      surface: '#F3EEE6',
      ink: '#1B2440',
      blush: '#E9E2F2',
    },
    typography: {
      display: "'Cormorant Garamond', Georgia, serif",
      script: "'Great Vibes', cursive",
      sans: "'Outfit', 'Segoe UI', sans-serif",
    },
    motion: {
      durationFast: '200ms',
      durationSlow: '1100ms',
      easeOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
    },
    radius: '12px',
  },
  capabilities: { ...royalTheme.capabilities },
  guestSections: royalTheme.guestSections.map((s) => ({ ...s })),
  marketingSections: royalTheme.marketingSections.map((s) => ({ ...s })),
}
