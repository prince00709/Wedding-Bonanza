# Royal Palace — Section-by-Section Choreography

Motion tokens (use these, do not invent curves):

| Token | Value | Use |
|---|---|---|
| `EASE.out` | `expo.out` / `cubic-bezier(0.23, 1, 0.32, 1)` | Entrances |
| `EASE.inOut` | `power3.inOut` | On-screen moves |
| `EASE.soft` | `power2.out` | Quiet rises |
| Scrub | `ease: 'none'` | Pin/scrub links |
| UI duration | ≤300ms | Controls |
| Chapter entrance | 0.7–1.1s | Marketing-scale |
| Hero intro | Existing timeline × `s` | Locked |

**Rule:** One **Lead** per chapter. Decoration fade only. No parent entrance + child stagger double bill.

---

## CH-00 Boot / Load

### A. Visual
Blurred terrace (`Dreamy-Pink-Palace-Lake-Terrace.webp` low-res), centered gold progress, dark blush veil.

### B. Entrance
`opacity 0→1` 500ms `EASE.out` on boot root.

### C. Scroll
None (overflow hidden).

### D. Interact
None required.

### E. Exit
Crossfade 350ms into Call when data+assets ready.

### F. Mobile
Same; max 2 preload images (call bg, avatar).

**Reduced:** Instant show Call when ready.  
**Trigger:** `invitationStore.loading === true`.  
**Files:** `GuestExperience.tsx`, new `RoyalBoot.tsx`.

---

## CH-01 Atmospheric prep (inside Call mount)

### A. Visual
Call background full bleed; petals opacity 0.3.

### B. Entrance
Bg `scale 1.05→1` 700ms; then call chrome.

### C–D
No scroll; no extra interact.

### E. Exit
Continuous into CH-02 (same scene).

### F. Mobile
Skip scale; chrome immediate after 100ms.

**Lead:** Background atmosphere.  
**Duration:** ≤800ms total.

---

## CH-02 Incoming Call (PRESERVE)

### A. Visual
Existing iOS call composition — status bar, heart avatar, names, actions, slide track. Fanush optional.

### B. Entrance
Existing component mount animations — **do not redesign**.

### C. Scroll
Locked (`showScroll=false`).

### D. Interact
Slide knob, answer label, Remind, Message; proposed Enter-to-answer when focused.

### E. Exit
Answer → veil → Hero. Timeline: lock interaction → Call opacity out 250ms overlapping Hero mount.

### F. Mobile
Existing responsive call CSS; larger slide hit area already.

| Spec | Value |
|---|---|
| Lead | Caller identity + slide |
| Pin | N/A (fullscreen gate) |
| Parallax | None |
| Audio | Ringtone loop until answer |
| Reduced | Static call UI; answer still required |

**Files:** `IncomingCall.tsx` (additive only).

---

## CH-03 Call → Hero transition (PRESERVE PATH)

### A–B
Gold/peach veil 200–350ms; Hero bg paints underneath.

### C–D
No user scroll yet.

### E
Hero intro timeline owns the next beat.

### F
Veil duration ×0.7.

**Do not** insert 3D box/ring.

---

## CH-04 Palace Hero (LOCKED COMPOSITION)

### A. Visual
Sticky section; layers: bg terrace, birds, arch, **flowers L/R at `--flower-side: 27%` / `--flower-w`**, garland, couple, welcome, names, amp, scroll cue. Design canvas 1440×900 cover/contain logic in `PalaceHero`.

### B. Entrance (existing — preserve order)
1. Birds ~0.25s  
2. Arch ~0.85s  
3. Flowers stagger ~1.9s  
4. Garland ~1.95s  
5. Couple ~2.05s  
6. Welcome ~3.1s  
7. Names ~3.55–4.15s  
8. Scroll cue ~4.55s → `markScrollReady`

### C. Scroll
Hero sticky; after unlock, page scrolls — hero stays as “stage ceiling” until natural sticky end (existing CSS). **Do not** add scrub that moves flowers.

### D. Interact
Scroll cue only; no drag of composition.

### E. Exit
First scroll chapter (Meet) rises under/after sticky behavior.

### F. Mobile
Existing cover-fit path; flowers stay locked percentages.

| Spec | Value |
|---|---|
| Lead | Arch + couple (composition as one) |
| Support | Birds, flowers, garland, type |
| Pin | Sticky hero (existing) |
| Forbidden | Any change to flower CSS vars / positions |

**Files:** `PalaceHero.tsx`, hero CSS in `index.css`.

---

## CH-05 Meet The Couple

### A. Visual
Peach scroll field; invitation quote; “Meet The Couple”; fountain mid-depth; groom/bride arch frames; parent lines; bios; hashtag.

### B. Entrance
- Lead: people `y:64→0` opacity 1s `EASE.out` stagger 0.12 (groom then bride)  
- Frames: `clip-path inset` open 1.15s  
- Support copy: rise 0.85s before/with  
- Fountain: scrubbed, not entrance-staggered  

### C. Scroll
- Distance ≈ 110–140vh  
- **Pin:** no  
- Fountain slower scrub vs people (parallax depth)  
- Next chapter starts when Meet bottom crosses ~40% viewport  

### D. Interact
None required; photos not lightbox here (gallery owns that).

### E. Exit
Opacity hold; Story or Save rises with soft `y:28`.

### F. Mobile
Single column; parallax amplitude ×0.4; clip-path optional → opacity only if jank.

| Spec | Value |
|---|---|
| Lead | Couple arches |
| Support | Fountain, quote |
| Decoration | Lanterns, sky lanterns (opacity only) |
| Easing | `EASE.out` / scrub `none` |
| Trigger | `start: 'top 78%'` |
| Reduced | Instant opacity 1; no float yoyo |

**Data:** `couple`, `family` (parents).  
**Files:** `ScrollSections.tsx` meet block.

---

## CH-06 Our Story (optional)

### A. Visual
Quiet typographic field; optional one image.

### B. Entrance
Line-mask / rise on story paragraphs — **one** timeline, no per-word circus.

### C. Scroll
~80–100vh; no pin.

### D. Interact
None.

### E. Exit
Into Save.

### F. Mobile
Larger type measure ≤32em.

| Lead | Story text | Trigger | top 80% |

**Skip if** short quote already in Meet.

---

## CH-07 Save The Date

### A. Visual
Floral divider, lamps, envelope or calendar, venue line.

### B. Entrance
Eyebrow/title/lead rise; envelope scale 0.96→1.

### C. Scroll
Optional scrub on `h2` scale 0.94→1; **prefer no pin**. If pin used: max 70vh only while closed.

### D. Interact
Click/tap envelope → calendar (existing). Keyboard: Enter on focused envelope.

### E. Exit
Countdown hearts already in section — treat as CH-08 beat.

### F. Mobile
Envelope full width; calendar scrollable if needed.

| Lead | Envelope / wedding day numeral | Reduced | Show calendar open by default |

**Files:** `SaveTheDate.tsx`.

---

## CH-08 Countdown

### A. Visual
Four gold-heart cells (Days/Hours/Minutes/Seconds).

### B. Entrance
When hearts enter view: scale 0.96→1 0.6s `EASE.out` (once).

### C. Scroll
No pin; ticks via interval (no layout thrash — swap text only).

### D. Interact
None.

### E. Exit
Into gallery title.

### F. Mobile
2×2 grid.

| Lead | Countdown cluster |

---

## CH-09 Photo Memories (3D ring)

### A. Visual
Title “Photo Memories”; stage with radial peach wash; orbiting planes; bar Open/prev/next; hint.

### B. Entrance
Title rise; ring canvas fades in when IO near; planes already on cylinder.

### C. Scroll
- **Pin:** yes, end `+=140%` (tune 120–160%)  
- Scrub rotates `rotation.y` full turn mapped to progress  
- Focus index from progress  
- Next chapter after unpin  

### D. Interact
Drag yaw 1:1 + inertia damp; click Open lightbox; ←/→/Esc; dots optional.

### E. Exit
Unpin; canvas `frameloop:'never'` when offscreen.

### F. Mobile
Lower DPR (≤1.5); fewer planes (max 8); shorter pin 100%; drag primary, scrub secondary.

| Spec | Value |
|---|---|
| Lead | Center photo |
| Support | Ring neighbors |
| 3D | R3F required |
| Fallback | `PhotoCarousel` deep CSS / flat strip |
| Reduced | Flat strip, no pin |
| Trigger | Gallery `data-snap-steps` |

**Files:** `PhotoRing3D.tsx`, `PhotoMemories.tsx`, `PhotoCarousel.tsx`.

---

## CH-10 Wedding Functions

### A. Visual
Event art full card; title; date/time/venue; CTA buttons; dots/arrows.

### B. Entrance
Stage `xPercent 8→0` scrub (shipped seed) + card opacity.

### C. Scroll
Proposed: each event a horizontal chapter stop **or** vertical pin-scrub through art sequence. v1 enhancement: swipe + pager stop per event index.

Distance: ~100vh × min(events, 4) if multi-stop; else 100vh.

### D. Interact
Arrows, dots, swipe, external links.

### E. Exit
To Venue or Contacts.

### F. Mobile
Full-bleed art; card below; swipe.

| Lead | Event art + title | Pin | Prefer no; use snap stops |

**Files:** `FunctionsCarousel.tsx`, ScrollSections wrap.

---

## CH-11 Venue / Map (optional)

### A. Visual
Venue name, address, image, map iframe in soft frame.

### B. Entrance
Image reveal (inset clip); map opacity after.

### C. Scroll
~100vh; no pin.

### D. Interact
Open map link; iframe focusable.

### E. Exit
Details or Contacts.

### F. Mobile
Map height 220px; native maps link emphasized.

| Lead | Venue identity | Reduced | Static map thumbnail |

**New section block** in ScrollSections when `venues[0]`.

---

## CH-12 Details (optional)

### A–F
Quiet list of dress codes / notes; rise only; no pin; stack on mobile.

| Lead | First detail heading |

---

## CH-13 Family (optional)

### A. Visual
Horizontal portraits + roles.

### B. Entrance
Strip rises as unit (one move).

### C. Scroll
Desktop scrub `x` lightly; mobile vertical.

### D. Interact
Optional lightbox.

| Lead | Family strip | Skip | Parents-only already in Meet |

---

## CH-14 Contacts

### A. Visual
Grid of contact cards.

### B. Entrance
Grid container single rise (not each card staggered).

### C. Scroll
No pin; ~auto height.

### D. Interact
`tel:`, `mailto:`, WhatsApp.

### E. Exit
RSVP.

### F. Mobile
1-col cards.

| Lead | Contacts heading + first card |

---

## CH-15 RSVP

### A. Visual
Form + map (map may move to Venue chapter — then RSVP is form-focused).

### B. Entrance
`.royal-rsvp__form` one rise 0.8s.

### C. Scroll
**No pin.** Always a snap stop. Deep link `#rsvp`.

### D. Interact
Full form; attendance toggles; stepper; submit.

### E. Exit
Closing.

### F. Mobile
Full-width inputs; 16px font min (no zoom trap).

| Lead | Form | Reduced | Instant visible |

---

## CH-16 Closing

### A. Visual
Sunset terrace bg; side plate; quote; names; thank you; date/venue meta.

### B. Entrance
Copy settle; bg ken-burns 1→1.03 over scroll (scrub, transform only).

### C. Scroll
~100–120vh; no pin.

### D. Interact
Replay control (CH-17).

### E. Exit
Hold end; optional loop cue.

### F. Mobile
Stack side image above copy or hide side for clarity.

| Lead | Closing quote + names |

---

## CH-17 Replay / Exit

### A. Visual
Text button “Replay invitation”; optional chapter rail.

### B–C
No cinematic entrance; appear in closing footer.

### D. Interact
Replay → `resetScene()` + `scrollTo(0)` + remount Call. Chapter jumps via Lenis `scrollTo`.

### F. Mobile
Large tap targets ≥44px.

---

## Chapter order vs data

```
Boot → Call → Hero → Meet
  → [Story?] → Save+Countdown → [Gallery?] → [Functions?]
  → [Venue?] → [Details?] → [Family?] → [Contacts?] → RSVP → Closing → Replay
```

Disabled studio sections omit entirely (existing `sectionEnabled`).

---

## Continuity checklist (between chapters)

| From → To | Seam |
|---|---|
| Call → Hero | Veil + shared warm grade |
| Hero → Meet | Sticky hold; Meet quote continues peach world |
| Meet → Save | Floral divider as hard cut softener |
| Save → Gallery | Countdown fade; gallery title |
| Gallery → Functions | Unpin ease; event art contrast |
| Functions → Venue | Map as “next door” |
| Contacts → RSVP | Help then commit |
| RSVP → Closing | Form success can soft-scroll to closing |
| Closing → Replay | Footer actions |
