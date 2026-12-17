# Royal Palace — Animation & 3D Architecture

## 1. Principles

1. **One orchestration brain** — React owns structure; GSAP ScrollTrigger owns scroll-linked motion; R3F owns only the photo ring.
2. **`gsap.context` + kill on unmount** — every scroll chapter setup reverts cleanly.
3. **Cheapest tool that works** — CSS → GSAP → R3F (stop early).
4. **Interruptible** — scrub > long playing timelines on scroll; hero intro may complete via failSafe (existing).
5. **Variant gate** — Royal cinematic only when `variant === 'royal'` / `.scroll-sections--cinematic`.

---

## 2. Ownership matrix

| Concern | Owner | Notes |
|---|---|---|
| Scene phase | `sceneStore` | Call/Hero/Scroll gates |
| Invitation data | `invitationStore` | |
| Lenis instance | `setActiveLenis` / `getLenis` | RoyalExperience registers |
| Section pager | `useSectionPager` | Needs active Lenis |
| Hero intro TL | `PalaceHero` | Local timeline; locked |
| Call UX | `IncomingCall` | Local |
| Scroll chapters | `ScrollSections` effect | Expand per choreography |
| Gallery 3D | `PhotoRing3D` | Dynamic import |
| Gallery fallback | `PhotoCarousel` | |
| Audio FAB | `AmbientAudio` | Extend cue bus later |
| Film HUD / chapter index | **New** `useRoyalFilmDirector` | Proposed |
| Boot | **New** `RoyalBoot` | Proposed |

---

## 3. Proposed `useRoyalFilmDirector`

Responsibilities (no second tween engine):

- Publish `chapterId` from ScrollTrigger `onToggle` / IntersectionObserver on `[data-chapter]`.
- Expose `goToChapter(id)` via Lenis `scrollTo`.
- Central `ScrollTrigger.refresh()` after fonts/images.
- Emit audio cue events (`call.ring`, `hero.reveal`, …).
- Honor `prefersReducedMotion` / `wb_motion`.

Mount only inside `RoyalExperience` when `showScroll || phase===CALL`.

---

## 4. GSAP / ScrollTrigger standards

```text
ensureGsap() once
gsap.context(() => { ... }, rootEl)
ScrollTrigger.create({ trigger, start, end, scrub?, pin?, invalidateOnRefresh: true })
cleanup: ctx.revert()
```

**Allowed animated props:** `transform` (x, y, scale, rotate), `opacity`, `clipPath` (sparingly).  
**Forbidden on scroll:** `width/height/top/left`, filter blur scrub, box-shadow scrub.

**Pin policy:** Gallery (yes). Save (avoid). RSVP/Contacts/Closing (never). Hero (sticky CSS, not ST pin).

---

## 5. Lenis integration

```text
showScroll && !reduced && !coarse pointer
  → new Lenis({ duration: 1.15, smoothWheel: true, wheelMultiplier: 0.9, respectReducedMotion: false })
  → setActiveLenis(lenis)
  → gsap.ticker.add(lenis.raf)
  → lenis.on('scroll', ScrollTrigger.update)
unmount → destroy + setActiveLenis(null)
```

Coarse pointer: native scroll + `scrollend` settle in pager.

---

## 6. R3F — Photo ring only

### Mount ladder

1. `PhotoMemories` cinematic + `!prefersReducedMotion` + WebGL  
2. IntersectionObserver near  
3. `lazy(() => import('./PhotoRing3D'))`  
4. Canvas `dpr={[1, min(2, devicePixelRatio)]}` mid; mobile cap 1.5  
5. `frameloop={visible ? 'always' : 'never'}`  
6. Dispose textures on unmount  

### Scene graph

- `group.rotation.y` = orbit  
- N planes on circle radius ~2.55  
- Lights: ambient + 2 directionals (warm)  
- No postprocessing on mobile  

### Input

- Pointer drag → yaw delta  
- On release → damp to nearest index  
- ScrollTrigger pin scrub → sets yaw + focus  
- Conflict: while dragging, ignore scrub updates (already sketched)

### Rejected 3D

| Proposal | Why reject |
|---|---|
| Palace WebGL environment | Hero approved in 2.5D; huge GPU/asset cost |
| 3D typography | CSS type sufficient |
| Event tunnel | Novelty without story value |
| Particle GPU system | DOM petals enough |

**Visual value vs cost (ring):** High value (memorable) / Medium cost (isolated, lazy) → **approved**.

---

## 7. Per-section technical sheet

| Chapter | Reuse | Modify | New | GSAP | ST | Lenis | R3F | CSS | Data |
|---|---|---|---|---|---|---|---|---|---|
| Boot | GuestExperience | yes | RoyalBoot | optional | — | — | — | boot | — |
| Call | IncomingCall | additive audio | — | local | — | — | — | existing | couple |
| Hero | PalaceHero | perf only | — | intro TL | — | — | — | locked | couple |
| Meet | ScrollSections | choreography | — | context | scrub | pager | — | royal | couple, family |
| Story | — | — | block | lines | — | pager | — | — | couple_story |
| Save | SaveTheDate | pin policy | — | light | optional | pager | — | — | wedding_date |
| Gallery | PhotoMemories/Ring | polish | captions? | pin scrub | pin | pager | **yes** | ring CSS | gallery |
| Functions | FunctionsCarousel | chapter mode | — | scrub | snap | pager | — | — | events |
| Venue | — | ScrollSections | block | reveal | — | pager | — | — | venues |
| Details | — | — | block | rise | — | — | — | — | event fields |
| Family | — | — | block | strip | — | — | — | — | family |
| Contacts | ScrollSections | — | — | rise | — | pager | — | — | contacts |
| RSVP | ScrollSections | map split | — | rise | — | pager | — | — | form API |
| Closing | ScrollSections | kenburns | Replay | scrub | — | pager | — | — | closing_message |
| HUD | — | — | FilmHUD | — | — | scrollTo | — | hud | chapters |

Cleanup: every ST/pin in gallery killed on section disable; Lenis null on leave invite route (`GuestExperience` clear).

---

## 8. Avoiding duplicate systems

- Do **not** add Framer Motion for guest royal.  
- Do **not** run marketing `useReveals` and ScrollSections context on the same nodes without a single owner — either port reveal helpers into ScrollSections **or** keep one context.  
- Night uses same hooks; only CSS tokens differ.

---

## 9. File touch list (when coding is approved)

**Modify:**  
`RoyalExperience.tsx`, `ScrollSections.tsx`, `SaveTheDate.tsx`, `FunctionsCarousel.tsx`, `PhotoRing3D.tsx`, `PhotoMemories.tsx`, `PhotoCarousel.tsx`, `IncomingCall.tsx`, `AmbientAudio.tsx`, `GuestExperience.tsx`, `index.css` (royal cinematic only), `definition.ts` (already supports3d).

**Add:**  
`hooks/useRoyalFilmDirector.ts`, `components/royal/RoyalBoot.tsx`, `components/royal/FilmHUD.tsx`, optional `components/royal/VenueChapter.tsx`, `audio/` assets.

**Do not modify for composition:** flower layout block in `PalaceHero.tsx` / related CSS vars.
