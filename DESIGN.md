# Wedding Bonanza — Design System

## Principles

- Guest themes are distinct worlds (layout, type, components)—not recolors
- Admin is dense Operate UI: scannable, keyboard-friendly, preview-first
- Marketing is Persuade: one job per section, real photography, restrained motion
- Respect `prefers-reduced-motion`; motion tokens are purposeful only

## Token layers

Applied as CSS variables on a theme root (`data-theme="royal|garden|minimal"`):

- **Color** — brand, accent, surface, ink, blush/peach
- **Type** — display / script / sans + scale
- **Space** — section rhythm, card padding
- **Motion** — duration.fast / duration.slow, ease.out, reduced-motion fallbacks
- **Component recipes** — button, card, header, footer variants

## Theme worlds (Phase 1)

| Slug | Identity |
| --- | --- |
| `royal` | Cinematic call, palace terrace hero, peach scroll, tableau fountain |
| `garden` | Daylight florals, soft serif, photo-led meet, no palace terrace |
| `minimal` | Typographic hero, editorial gallery, quiet Operate-adjacent invite |

## Admin chrome

- Sidebar + split preview where editing sections
- No purple SaaS defaults; warm ink on cream surfaces aligned with studio brand
- Toasts for save/publish; confirm dialogs for publish/rollback

## Breakpoints for preview

1440 · 1024 · 768 · 390
