# Royal Palace — Performance & Accessibility

## 1. Device tiers

| Tier | Detection (heuristic) | Motion | Lenis | Pins | R3F gallery | Petals/Fanush | DPR |
|---|---|---|---|---|---|---|---|
| **High desktop** | fine pointer, ≥8 CPU cores or no save-Data, WebGL | Full film | On | Gallery | Full | On | ≤2 |
| **Mid laptop** | fine pointer, WebGL | Full; shorter pins | On | Gallery 120% | Full, anisotropy 4 | On | ≤1.75 |
| **Mid mobile** | coarse pointer | Chapter rises; light scrub | **Off** | Gallery 100% or off | Low plane count / CSS | Reduced count | ≤1.5 |
| **Low mobile** | coarse + `navigator.connection.saveData` or fail FPS probe | Fades only | Off | **Off** | **CSS only** | Off | 1 |
| **Reduced motion** | `prefers-reduced-motion` or `wb_motion=reduced` | Static chapters | Off | Off | Flat strip | Off | — |

FPS probe (optional P7): if gallery &lt;20fps for 2s → hot-swap to CSS carousel for session.

---

## 2. Performance requirements

1. Animate **transform/opacity** (+ rare clip-path) only.  
2. Dynamic import R3F ring; IO mount; dispose textures.  
3. Canvas `frameloop: never` when offscreen.  
4. One ScrollTrigger pin max (gallery).  
5. `gsap.context` revert on unmount; Lenis destroy.  
6. `visibilitychange` → pause audio, petals, canvas.  
7. Image decode async; priority for hero after answer.  
8. No layout thrash in countdown (textContent only).  
9. Target: mid laptop 60fps non-R3F; gallery ≥45fps desktop / ≥30fps mid phone or fallback.

---

## 3. Accessibility

### 3.1 Reduced motion (per chapter)

| Chapter | Equivalent |
|---|---|
| Boot | Instant |
| Call | Static UI; still answerable |
| Hero | Show final composed frame quickly (existing `s=0.55` path or instant end) |
| Meet–Closing | Opacity 1, no scrub/pin/float |
| Gallery | Flat photo strip |
| Audio | No auto ringtone |

### 3.2 Keyboard

| Context | Keys |
|---|---|
| Call | Tab to answer; Enter/Space activates |
| Gallery | ← → cycle; Enter opens lightbox; Esc closes |
| Envelope | Enter opens |
| Functions | ← → |
| RSVP | Native tab order; visible focus rings |
| HUD | Shortcuts listed in aria |

### 3.3 Focus & dialogs

- Lightbox: `role="dialog"` `aria-modal="true"`; focus trap; restore focus on close.  
- Replay confirm optional.  
- Do not leave focus inside unmounted Call.

### 3.4 Forms

- Visible labels (existing).  
- `aria-invalid` + text errors on RSVP.  
- Contrast: night grade must keep WCAG AA for body text on surface.

### 3.5 Semantics

- Chapters: `section` + `aria-labelledby`.  
- Decorative images: `alt=""` `aria-hidden`.  
- Progress HUD: `aria-live="polite"` on chapter change (throttled).

---

## 4. Touch optimization

- Gallery drag `touch-action: none` on stage only.  
- Pager: native momentum + scrollend settle (existing).  
- Hit targets ≥44×44px.  
- Avoid hover-only affordances; always show Open/arrows on touch.

---

## 5. Compatibility matrix

| Browser | Expectation |
|---|---|
| Chromium latest | Full |
| Safari iOS 16+ | Full with Lenis off; WebGL ring with DPR cap |
| Firefox latest | Full |
| Older WebGL-less | CSS gallery |

---

## 6. Privacy / media

- No audio until gesture when required by browser.  
- Mute persists in `sessionStorage` key `wb_royal_mute` (proposed).  
- Map iframes: `loading="lazy"`; title attribute.

---

## 7. Regression guards (Garden / Minimal)

Automated smoke: load `/invite/demo?theme=garden` and `minimal` — assert no `.scroll-sections--cinematic`, no `PhotoRing3D` canvas, no royal pager binding unless those shells add their own.
