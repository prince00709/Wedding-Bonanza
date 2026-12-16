import type { ThemeSlug } from '../themes/types'

/** Colours a world's sections take on the public site. `tone` decides light or dark text and controls. */
export interface WorldPalette {
  tone: 'dark' | 'light'
  bg: string
  bg2: string
  ink: string
  muted: string
  accent: string
  line: string
}

/** Art direction for each theme world on the public site. Tokens and sections come from the registry. */
export interface ThemeWorld {
  slug: ThemeSlug
  index: string
  mood: string
  bestFor: string
  scene: string
  sceneMobile: string
  tall: string
  hero: string
  type: string
  motion: string
  highlights: string[]
  palette: WorldPalette
}

export const THEME_WORLDS: ThemeWorld[] = [
  {
    slug: 'royal',
    index: '01',
    mood: 'Dusk over a lake palace. Lanterns lit, petals on marble.',
    bestFor: 'Grand multi-day celebrations',
    scene: '/invitation/themes/royal-wide.webp',
    sceneMobile: '/invitation/themes/royal-wide-sm.webp',
    tall: '/invitation/themes/royal-tall.webp',
    hero: 'Incoming wedding call, then the palace terrace',
    type: 'Cormorant Garamond with Great Vibes script',
    motion: 'Cinematic: petals, lanterns, camera glide',
    highlights: ['Opens with a wedding call', 'Palace terrace with floating lanterns', 'Every function, venue and RSVP'],
    palette: {
      tone: 'dark',
      bg: '#2a0e17',
      bg2: '#4a1a24',
      ink: '#fbefe8',
      muted: 'rgba(251, 239, 232, 0.72)',
      accent: '#e8bd84',
      line: 'rgba(232, 189, 132, 0.28)',
    },
  },
  {
    slug: 'night',
    index: '02',
    mood: 'A palace after dark. Candlelight, jasmine and a navy sky.',
    bestFor: 'Evening receptions, Nikah and Walima',
    scene: '/invitation/themes/night-wide.webp',
    sceneMobile: '/invitation/themes/night-wide-sm.webp',
    tall: '/invitation/themes/night-tall.webp',
    hero: 'The wedding call, then a candlelit night terrace',
    type: 'Cormorant Garamond in ivory, gold script',
    motion: 'Slow and glowing: candle flicker, drifting mist',
    highlights: ['Night-graded palace opening', 'Gold-on-navy cards and ivory pages', 'Built for evening functions'],
    palette: {
      tone: 'dark',
      bg: '#0a1024',
      bg2: '#17203f',
      ink: '#eef0f8',
      muted: 'rgba(238, 240, 248, 0.7)',
      accent: '#dfc07a',
      line: 'rgba(223, 192, 122, 0.26)',
    },
  },
  {
    slug: 'garden',
    index: '03',
    mood: 'Daylight under a rose arbour. Linen, laughter, long tables.',
    bestFor: 'Garden ceremonies and day weddings',
    scene: '/invitation/themes/garden-wide.webp',
    sceneMobile: '/invitation/themes/garden-wide-sm.webp',
    tall: '/invitation/themes/garden-tall.webp',
    hero: 'Names framed by watercolour garlands',
    type: 'Soft serif with an italic script accent',
    motion: 'Gentle: drifting florals, slow reveals',
    highlights: ['Watercolour garland opening', 'Photo-led meet the couple', 'Daytime schedule with maps'],
    palette: {
      tone: 'light',
      bg: '#e7ede1',
      bg2: '#d6e0cf',
      ink: '#1f2e25',
      muted: 'rgba(31, 46, 37, 0.72)',
      accent: '#8a6a3c',
      line: 'rgba(31, 46, 37, 0.16)',
    },
  },
  {
    slug: 'minimal',
    index: '04',
    mood: 'A single sheet of cotton paper. Ink, space and nothing extra.',
    bestFor: 'City weddings and intimate dinners',
    scene: '/invitation/themes/minimal-wide.webp',
    sceneMobile: '/invitation/themes/minimal-wide-sm.webp',
    tall: '/invitation/themes/minimal-tall.webp',
    hero: 'Typographic names, date and a single line',
    type: 'Editorial serif, generous tracking',
    motion: 'Restrained: type-led, near still',
    highlights: ['Type-first opening', 'One photograph, lots of air', 'Fastest to load on any phone'],
    palette: {
      tone: 'light',
      bg: '#efebe5',
      bg2: '#e2ddd5',
      ink: '#161313',
      muted: 'rgba(22, 19, 19, 0.66)',
      accent: '#7d2f3f',
      line: 'rgba(22, 19, 19, 0.14)',
    },
  },
]

export function worldFor(slug?: string | null): ThemeWorld {
  return THEME_WORLDS.find((w) => w.slug === slug) || THEME_WORLDS[0]
}

/** CSS custom properties for a world's palette, consumed by `.world-tone` styles in site.css. */
export function worldVars(world: ThemeWorld): Record<string, string> {
  const p = world.palette
  return {
    '--w-bg': p.bg,
    '--w-bg2': p.bg2,
    '--w-ink': p.ink,
    '--w-muted': p.muted,
    '--w-accent': p.accent,
    '--w-line': p.line,
  }
}

export interface SampleInvite {
  id: string
  theme: ThemeSlug
  edition: string
  partnerA: string
  partnerB: string
  dateLine: string
  place: string
  art: string
  artPosition: string
  paper: string
  ink: string
  accent: string
  events: { name: string; time: string }[]
  note: string
}

export const SAMPLE_INVITES: SampleInvite[] = [
  {
    id: 'royal-dusk',
    theme: 'royal',
    edition: 'Royal Palace — Dusk',
    partnerA: 'Aria',
    partnerB: 'Julian',
    dateLine: '16 · 03 · 2027',
    place: 'Maison Lumière, Grand Hall',
    art: '/invitation/themes/royal-tall.webp',
    artPosition: '50% 40%',
    paper: '#f6e4dc',
    ink: '#4a0e1f',
    accent: '#c9a063',
    events: [
      { name: 'Ceremony', time: '4:00 pm' },
      { name: 'Cocktail Hour', time: '6:00 pm' },
      { name: 'Reception Dinner', time: '8:00 pm' },
    ],
    note: 'Opens with an incoming wedding call, then the palace terrace.',
  },
  {
    id: 'royal-night',
    theme: 'night',
    edition: 'Midnight Palace — Night Terrace',
    partnerA: 'Leila',
    partnerB: 'Omar',
    dateLine: '02 · 11 · 2027',
    place: 'The Lakeside Colonnade',
    art: '/invitation/themes/night-tall.webp',
    artPosition: '50% 45%',
    paper: '#14100f',
    ink: '#f4efe6',
    accent: '#dfc07a',
    events: [
      { name: 'Nikah', time: '7:00 pm' },
      { name: 'Walima', time: '9:00 pm' },
    ],
    note: 'The palace world after dark: candlelight, jasmine and a navy sky.',
  },
  {
    id: 'garden-day',
    theme: 'garden',
    edition: 'Garden Soirée',
    partnerA: 'Meher',
    partnerB: 'Ayaan',
    dateLine: '21 · 05 · 2027',
    place: 'The Rose Arbour',
    art: '/invitation/themes/garden-tall.webp',
    artPosition: '55% 35%',
    paper: '#f3efe4',
    ink: '#2f4a3c',
    accent: '#c4a574',
    events: [
      { name: 'Mehndi', time: '11:00 am' },
      { name: 'Ceremony', time: '4:30 pm' },
      { name: 'Garden Supper', time: '7:00 pm' },
    ],
    note: 'Daylight florals and a photo-led meet-the-couple.',
  },
  {
    id: 'minimal-ink',
    theme: 'minimal',
    edition: 'Modern Minimal',
    partnerA: 'Isha',
    partnerB: 'Rohan',
    dateLine: '09 · 09 · 2027',
    place: 'Atelier 9, Old Town',
    art: '/invitation/themes/minimal-tall.webp',
    artPosition: '50% 40%',
    paper: '#f7f5f0',
    ink: '#151313',
    accent: '#8b3a4b',
    events: [
      { name: 'Ceremony', time: '5:00 pm' },
      { name: 'Dinner', time: '7:30 pm' },
    ],
    note: 'Typography first, one photograph, nothing extra.',
  },
]

/** The sample invitation that best shows off each theme. */
export function sampleForTheme(slug?: string | null): SampleInvite {
  return SAMPLE_INVITES.find((s) => s.theme === slug) || SAMPLE_INVITES[0]
}

/** Stages of the real guest invite, used by the home page journey chapter. */
export const GUEST_JOURNEY = [
  {
    key: 'ring',
    label: 'The ring box',
    title: 'It begins with a box that opens.',
    body: 'Guests tap a velvet ring box. The lid lifts and the invitation card rises toward them.',
    image: '/invitation/ring-bg-mobile.webp',
  },
  {
    key: 'call',
    label: 'The wedding call',
    title: 'Then the couple calls.',
    body: 'An incoming call with your names on it. One swipe to answer, and the evening starts.',
    image: '/invitation/call-hero-mobile.webp',
  },
  {
    key: 'terrace',
    label: 'The palace terrace',
    title: 'Your world unfolds.',
    body: 'The theme takes over: the terrace, the couple, the date, every function in order.',
    image: '/invitation/royal/Wedding-Corridor.webp',
  },
  {
    key: 'rsvp',
    label: 'The reply',
    title: 'And they say yes.',
    body: 'RSVP lives inside the invite. Every reply lands in your studio, counted and sorted.',
    image: '/invitation/royal/Sunset-Terrace.webp',
  },
] as const
