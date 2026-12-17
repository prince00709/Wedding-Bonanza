# Royal Palace — Cinematic Guest Experience Master Plan

**Product:** Wedding Bonanza · Royal Palace invitation  
**Targets:** `/invite/demo?theme=royal` · Midnight `/invite/demo?theme=night`  
**Creative bar:** Interactive luxury wedding film (Active Theory / Lusion–class craft, original palace identity)  
**Status:** Blueprint for approval — **no implementation until signed off**  
**Companion:** See sibling docs in `docs/royal-cinematic/`

---

## 0. Creative thesis

The guest does not “visit a website.” They **answer a call from the couple**, step onto a locked palace terrace, then walk a continuous film of chapters. Each chapter has **one lead**, purposeful motion (story / space / interaction), and a deliberate cut into the next. Scroll is the camera operator; RSVP is always reachable without being trapped in pins.

**Palette (day):** blush peach surface `#f0d2c4`, burgundy brand `#4A0E1F`, champagne gold `#D4AF7A`, ink `#5a3038`.  
**Type:** Cormorant / Great Vibes / Outfit (theme tokens).  
**Hard locks:** Incoming Call → PalaceHero journey; PalaceHero flower/arch/couple composition (`--flower-side: 27%`, etc.).

---

## 1. Architecture overview

```mermaid
flowchart TD
  Load[Boot_and_AssetWarm] --> Call[IncomingCall]
  Call -->|answer| Hero[PalaceHero_Locked]
  Hero -->|intro_complete| Film[ScrollFilm_Director]
  Film --> Meet[MeetCouple]
  Meet --> Story[OurStory_optional]
  Story --> Save[SaveTheDate]
  Save --> Count[Countdown_beat]
  Count --> Gallery[PhotoRing3D]
  Gallery --> Events[Functions_chapters]
  Events --> Venue[Venue_optional]
  Venue --> Details[Details_optional]
  Details --> Family[Family_optional]
  Family --> Contacts[Contacts]
  Contacts --> RSVP[RSVP]
  RSVP --> Close[Closing]
  Close --> Replay[Replay_and_Exit]
```

**Orchestration (proposed):** Keep React tree; add a thin `RoyalFilmDirector` (hook or module) that owns ScrollTrigger refresh, chapter index, audio cues, and HUD — not a second animation library.

**Gating:** `invitation.sections[]` + data presence (see analysis doc). Garden/Minimal untouched.

---

## 2. End-to-end guest journey (19 stages)

### Stage 1 — Invitation link opening / initial loading

| | |
|---|---|
| **Purpose** | Reassure + warm critical assets before call |
| **Visual** | Full-bleed soft palace wash (blurred terrace WebP), gold hairline progress, couple monogram or “Wedding Bonanza” quiet mark — **not** a dashboard spinner |
| **Motion** | Opacity rise 400–600ms `expo.out`; progress is determinate when possible (image decode), else indeterminate gold shimmer |
| **Audio** | Silent (autoplay blocked) |
| **Exit** | Crossfade into Call when `invitation` loaded **and** call bg + couple names ready |
| **Mobile** | Same; reduce blur radius; skip non-critical preloads |
| **Files** | Extend boot UI in `GuestExperience.tsx`; optional `RoyalBoot.tsx` |

### Stage 2 — Cinematic intro / atmospheric preparation

| | |
|---|---|
| **Purpose** | 0.4–0.8s breath before call UI feels “alive” |
| **Visual** | Call background already visible; petals/fanush at low opacity |
| **Motion** | Background scale 1.04→1.0; UI chrome fades after atmosphere |
| **Exit** | Hands off to Incoming Call (same DOM tree; no route change) |
| **Preserve** | Must not delay answerability >1s on mid mobile |

### Stage 3 — Incoming Call screen

| | |
|---|---|
| **Purpose** | Product signature: “you are invited” as a call |
| **Visual** | iOS-like status bar, avatar/heart, names (`groom` & `bride`), “Incoming wedding call…”, Remind / Message, slide track |
| **Motion** | Existing pulse / fanush; **preserve** layout |
| **Audio** | **Proposed:** looping ringtone starts only after first pointer/key (or after 300ms if already gestured on boot); respects mute |
| **Data** | Couple names from invitation |
| **Files** | `IncomingCall.tsx` — preserve; audio hook additive |

### Stage 4 — Call interaction / answering

| | |
|---|---|
| **Interactions** | Slide knob ≥62% · click “slide to answer” · keyboard: Enter/Space on focused answer |
| **Remind / Message** | Keep toast behavior; do not advance film |
| **Decline** | No hard decline that kills invite — Remind/Message only (current); document as intentional |
| **Interrupt** | Remount resets `sceneStore`; answered ref prevents double fire |
| **Exit** | `setPhase('INITIAL')` → Call unmounts → Hero mounts |

### Stage 5 — Transition Call → Royal Palace

| | |
|---|---|
| **Creative** | Critical cut: phone world dissolves into terrace light |
| **Proposed polish** | 200–350ms shared gold veil / blur on Call exit while Hero bg already painted at opacity 0→1 (Hero already sets bg early) |
| **Do not** | Insert ring/box 3D between Call and Hero |
| **Mobile** | Shorter veil; no heavy filters |

### Stage 6 — Royal Palace Hero reveal (LOCKED)

| | |
|---|---|
| **Visual** | Sticky full-viewport canvas 1440×900 scaled; terrace bg; birds; arch; **flowers at locked sides**; garland; couple; welcome; names; scroll cue |
| **Entrance** | Existing GSAP timeline (birds→arch→flowers→garland→couple→copy→scroll) — **preserve timings structure** |
| **Scroll** | Sticky hero remains; film chapters scroll underneath after unlock |
| **Exit** | `markScrollReady()` → Lenis + pager + ScrollSections |
| **Forbidden** | Changing `--flower-side`, `--flower-w`, arch/couple placement, composition |
| **Files** | `PalaceHero.tsx` — perf-only edits if ever approved |

### Stage 7 — Meet The Couple

| | |
|---|---|
| **Lead** | Couple arches in tableau with fountain depth |
| **Support** | Quote, eyebrow, title, parent lines, bios |
| **Entrance** | Copy rise; fountain scrub parallax; frames clip-path open (already partially shipped) |
| **Scroll** | ~100–140vh; **no long pin**; parallax scrub only |
| **Exit** | Soft fade/up into Story or Save |
| **Mobile** | Stack groom→bride; reduce parallax amplitude |

### Stage 8 — Our Story / Couple’s Journey (optional)

| | |
|---|---|
| **Show if** | Long `couple_story` or studio section flag |
| **Lead** | Story typography |
| **Visual** | Paper/peach field; optional single photo if gallery tagged `story` |
| **Motion** | Line-mask reveal (reuse marketing `data-reveal="lines"` vocabulary) |
| **Else** | Keep short quote inside Meet (current) |

### Stage 9 — Save The Date

| | |
|---|---|
| **Lead** | Envelope → calendar day |
| **Interaction** | Tap/click envelope to open (existing) |
| **Scroll** | Light scrub scale on title; **short pin ≤80vh only while envelope closed** optional — prefer no pin if it traps |
| **Exit** | Open state persists; scroll continues to countdown beat |

### Stage 10 — Countdown experience

| | |
|---|---|
| **Lead** | Heart countdown cells (existing in SaveTheDate) |
| **Proposed** | Treat as distinct beat: after calendar, countdown gets a 0.6s settle (scale 0.96→1) when entering view — not a new page |
| **Mobile** | 2×2 heart grid already; keep |

### Stage 11 — Photo Memories (circular 3D gallery)

| | |
|---|---|
| **Lead** | Center photo plane on Y-orbit ring |
| **Tech** | Lazy R3F `PhotoRing3D` (shipped baseline); CSS carousel fallback |
| **Scroll** | Pin ~120–160% viewport while scrub rotates ring; **escapable** (pager + progress) |
| **Interact** | Drag 1:1, inertia damp, arrows, lightbox Esc/←/→ |
| **Exit** | Unpin; fade into Functions |
| **3D cost** | Justified — CSS cannot match true orbit depth |

### Stage 12 — Wedding Functions / event chapters

| | |
|---|---|
| **Lead** | Current event art + title card |
| **Proposed** | Horizontal scrub through events (one event ≈ one stop) or enhanced carousel with chapter titles |
| **Interact** | Arrows, dots, swipe; Get Directions / Calendar |
| **Exit** | Into Venue if present else Contacts |

### Stage 13 — Venue / location / map (optional)

| | |
|---|---|
| **Lead** | Venue name + hero venue image if any |
| **Support** | Address, embed map (move out of RSVP when `venues[]`) |
| **Motion** | Map frame image-reveal; no 3D |
| **Pin** | None |

### Stage 14 — Wedding details (optional)

| | |
|---|---|
| **Content** | Dress codes, event descriptions not shown on card |
| **Motion** | Quiet rise list |
| **Skip** | If empty |

### Stage 15 — Family / special messages (optional)

| | |
|---|---|
| **Lead** | Family portrait strip or named roles |
| **Data** | `family[]` |
| **Motion** | Horizontal drift scrub on desktop; vertical stack mobile |
| **Skip** | If only parents already shown in Meet |

### Stage 16 — RSVP

| | |
|---|---|
| **Lead** | Form |
| **Rules** | **Never pin**; always in pager stop list; `#rsvp` deep link |
| **Motion** | Single rise of form shell (not field stagger) |
| **A11y** | Native labels, errors, focus |

### Stage 17 — Contact information

| | |
|---|---|
| **Order note** | Today Contacts precede RSVP — **keep** (help before commit) or swap only if product asks |
| **Motion** | Card rise, no stagger theater |

### Stage 18 — Final thank you / cinematic closing

| | |
|---|---|
| **Lead** | Closing quote + names on sunset terrace |
| **Motion** | Slow ken-burns ≤3% on bg; copy settle; hold |
| **Audio** | Optional music swell then fade |

### Stage 19 — Final exit / replay

| | |
|---|---|
| **UI** | “Replay invitation” resets `sceneStore` + scroll top + optional Call again |
| **Chapter rail** | Minimal dots or labels (Meet · Date · Photos · Events · RSVP · Close) — jump without breaking Lenis |
| **Share** | Optional copy link (existing patterns) |

---

## 3. Cross-cutting systems

### 3.1 Scroll & navigation

- **Lenis** after hero unlock (desktop/fine pointer); ScrollTrigger.update on scroll.
- **useSectionPager** for one-wheel = one stop; `data-snap` / `data-snap-steps` on chapters.
- **Pins:** Gallery only (and optional brief Save); never RSVP/Contacts/Closing.
- **HUD:** thin progress + chapter label; “RSVP” shortcut always visible after hero.
- **Fast scroll / reverse:** all tweens interruptible; ScrollTrigger scrub preferred over long timelines.
- **Reopen demo:** full remount clears Lenis via `setActiveLenis(null)`.

### 3.2 Audio

| Cue | When | Gate |
|---|---|---|
| Ringtone | Call visible | User gesture or muted until gesture |
| Answer whoosh | On answer | Once |
| Palace reveal pad | Hero intro start | After answer gesture |
| Ambient music | Post-call (existing FAB) | `music_enabled` + url |
| Gallery bed | Optional low pad | Only if music off |
| UI ticks | Envelope open, lightbox | Extremely quiet |

Mute FAB remains global; `visibilitychange` pauses music/petals (partially shipped).

### 3.3 Midnight Palace

Same React tree (`variant="night"`). Differences: CSS grade, cooler ink, gold candle accent, reduced petal brightness, optional deeper ambient. **No fork** of timelines.

### 3.4 3D policy

| Idea | Verdict |
|---|---|
| Photo ring | **Ship / deepen** |
| Full palace WebGL | **Reject** (cost ≫ value; hero already approved in 2.5D) |
| 3D event tunnel | **Reject** for v1 |
| Floating CSS petals | Keep 2D GSAP |
| Spatial type in WebGL | **Reject** |

### 3.5 Performance tiers (summary)

See `ROYAL_PERFORMANCE_AND_ACCESSIBILITY.md`. High: full film. Mid mobile: Lenis off, gallery CSS or low DPR R3F. Low: no R3F, no pins, fades only. Reduced-motion: static chapters, flat gallery, instant Call→Hero.

---

## 4. Implementation phases (high level)

| Phase | Name | Outcome |
|---|---|---|
| P0 | Locks & regression harness | Golden screenshots hero flowers; Call path tests |
| P1 | Film director + HUD + boot | Continuity chrome |
| P2 | Chapter craft (Meet→Close) | Per choreography doc |
| P3 | Gallery product polish | Inertia, captions, a11y |
| P4 | Venue/Details/Family optional | Data-gated |
| P5 | Audio design | Ringtone + fades |
| P6 | Night grade pass | Visual QA |
| P7 | Perf ladder + QA | Acceptance doc |

Detailed tasks: `ROYAL_IMPLEMENTATION_TASK_BREAKDOWN.xlsx`.

---

## 5. Success criteria (product)

1. Guest describes it as a **film**, not a template site.  
2. Call→Hero→flowers match approved composition.  
3. Photo ring is the memorable interactive peak.  
4. RSVP reachable in ≤2 jumps from HUD after hero.  
5. Night shares code; Garden/Minimal behavior unchanged.  
6. Mid phone usable; reduced-motion elegant.  
7. 60fps on mid laptop for non-R3F chapters; gallery ≥30fps mid phone or fallback.

---

## 6. Approval gate

**Do not modify source until this pack is approved.** After approval, execute Excel tasks in dependency order; choreography doc is the motion source of truth.
