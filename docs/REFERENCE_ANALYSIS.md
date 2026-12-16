# Reference analysis — Active Theory and Lusion

Inspected on 17 Dec 2026 in headless Chrome (desktop 1440×900, hardware WebGL), scrolling with the wheel from the loader to the end of each home page. The goal was to learn *how* the experiences work and adapt the techniques to a romantic, luxury wedding product — not to borrow their colours, layouts or branding.

## What each site is built on

| | Active Theory (activetheory.net) | Lusion (lusion.co) |
|---|---|---|
| Engine | In-house "Hydra" WebGL framework (global `Hydra`) | Three.js r158 (`__THREE__`) on an Astro build |
| Canvases | One full-screen canvas at 1.5× device pixels | Two fixed full-screen canvases plus a small 45×45 canvas used for a UI control |
| Scroll | Virtual: `body { overflow: hidden }`, document is one viewport tall, a fixed `FXScroll` layer maps wheel/touch to scene progress | Virtual: same pattern; wheel input drives a scene and DOM sections are translated on top |
| Look | Dark, particle point-cloud forest seen through depth-of-field bokeh; refractive glass panels floating in 3D; magenta/cyan particle bursts | Light lavender page; a glossy blue 3D ribbon threads through flat typographic sections; rounded media tiles |
| Type | Monospace UI labels with scramble/glitch reveals | Very large grotesk display type that the 3D ribbon passes in front of and behind |
| Controls | Pill navigation ("Work — Contact"), terminal-style prompt ("Ask me anything…") | Pill buttons with dot glyphs ("Let's talk •", "Menu ••"), round icon button |

## Techniques observed

1. **Preloader as a promise.** Both hold the first frame until the scene and fonts are ready, then hand over with a single deliberate transition rather than content popping in.
2. **Scroll as a timeline, not a page.** Scroll position is normalised to a 0–1 progress value that drives a camera or object path. Sections are chapters keyed to ranges of that progress.
3. **One continuous object.** Lusion's ribbon and Active Theory's camera fly-through give the eye a single thread from section to section, so the page reads as one film.
4. **Depth cues.** Bokeh and depth of field (AT), layering type in front of and behind 3D (Lusion), and parallax between DOM and canvas.
5. **Materials.** Refractive glass cards with soft edge light (AT); glossy clear-coat plastic (Lusion).
6. **Particles with purpose.** Particles form the scene itself (AT's forest) or mark transitions (bursts), rather than floating as decoration.
7. **Pointer as a light source.** The cursor subtly tilts or lights the scene; interactive controls have magnetic or pill hover states.
8. **Restraint in UI.** Navigation is reduced to two or three pills so the scene carries the page.

## What we adopted, and how it was adapted for weddings

| Technique | Adaptation in Wedding Bonanza | Where |
|---|---|---|
| Preloader | Once per session, gold blackletter mark with a hairline progress bar and counter, driven by real font and in-view image readiness (min 1.1 s, max 3.2 s), exiting with a curtain wipe | `site/ImmersiveLayer.tsx`, `site/immersive.css` |
| Scroll as timeline | The Home hero is a 560 svh scroll-scrubbed film: progress 0–1 drives an R3F camera through a palace arch while chapters fade in on fixed ranges | `pages/MarketingHome.tsx` (`FilmHero`), `site/PalaceFilm.tsx` |
| One continuous object | The invitation itself is the thread: a sealed envelope breaks open, the card rises, then the camera follows it through the doors to the couple | `site/PalaceFilm.tsx` |
| Depth cues | Lantern bokeh, drifting petals and dust motes at different depths; type layered over the 3D frame with a scrim | `site/PalaceFilm.tsx`, `pages/home.css` |
| Materials | Paper, wax seal and gold foil instead of glass and plastic; glass panels kept to UI surfaces (portal `.glass`) | `site/PalaceFilm.tsx`, `pages/account/portal.css` |
| Particles with purpose | Petals and lanterns belong to the palace night; nothing floats without a story reason | `site/PalaceFilm.tsx` |
| Pointer | Gold ring and dot cursor (fine pointers only) that grows over controls and shows a label ("View") over theme cards; magnetic primary buttons | `site/ImmersiveLayer.tsx` |
| Route transitions | View Transitions API: old page eases back and dims, new page is revealed with a clip-path wipe | `site/immersive.css` |
| Restraint in UI | Four nav links, one gold call to action ("Choose a design") | `site/SiteShell.tsx` |

## Deliberately not adopted

- **Virtual scroll on every page.** Both references hijack scroll site-wide. We keep native document scroll smoothed by Lenis so checkout, forms, the portal and the admin keep normal browser behaviour, find-in-page, accessibility tools and back/forward position. Scroll-scrubbed 3D is limited to the Home film.
- **Dark-tech palette, monospace UI and glitch text.** They contradict a royal wedding identity; we kept the peach/palace palette, Cormorant display type and gold accents.
- **Always-on full-screen canvas.** The film canvas mounts lazily, pauses when off-screen and is replaced by a still poster when WebGL is missing or motion is reduced.

## Accessibility stance

Both references largely ignore `prefers-reduced-motion`. Wedding Bonanza honours it by default, and adds a visible **Motion: Auto / Full / Reduced** switch in the footer plus a "Play the full film" link in the Home hero, because Windows reports reduced motion whenever its "Animation effects" setting is off — which many people never chose deliberately.
