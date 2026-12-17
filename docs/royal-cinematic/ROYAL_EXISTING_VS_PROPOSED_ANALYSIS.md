# Royal Palace — Existing vs Proposed Analysis

**Target:** `/invite/demo?theme=royal` (Midnight: `?theme=night`)  
**Date:** 17 Dec 2026  
**Rule:** Documentation only. No source changes until this plan pack is approved.

---

## 1. System map (as shipped today)

| Layer | Path | Role |
|---|---|---|
| Route | `frontend/src/App.tsx` → `/invite/:slug` | Loads `GuestExperience` |
| Theme resolve | `frontend/src/pages/GuestExperience.tsx` | `?theme=` override for slug `demo`; picks Royal / Garden / Minimal / Night |
| Orchestrator | `frontend/src/themes/royal/RoyalExperience.tsx` | Call → Hero → overlays → ScrollSections; Lenis + pager when scroll unlocked |
| Theme contract | `frontend/src/themes/royal/definition.ts` | Tokens, `guestSections`, `supports3d: true` |
| Night | `frontend/src/themes/night/definition.ts` | Spreads Royal capabilities; CSS grade `.guest-experience--night` |
| Scene phases | `frontend/src/store/sceneStore.ts` | `CALL_INCOMING` → `INITIAL` → `HALL_ENTERING` → `STAGE_REVEAL` → `INVITATION_COMPLETE` |
| Data | `frontend/src/store/invitationStore.ts` + `types/invitation.ts` | Couple, family, events, venues, gallery, contacts, music, messages, sections |
| Call | `frontend/src/components/cinematic/IncomingCall.tsx` | iOS-style slide-to-answer |
| Hero | `frontend/src/components/cinematic/PalaceHero.tsx` | Locked 1440×900 canvas composition + intro timeline |
| Overlays | `FallingPetals.tsx`, `FloatingFanush.tsx` | Decorative loops |
| Audio | `AmbientAudio.tsx` | FAB mute; plays after call; pauses on tab hide |
| Scroll body | `frontend/src/components/sections/ScrollSections.tsx` | Meet, SaveTheDate, Gallery, Functions, Contacts, RSVP, Closing |
| Gallery | `PhotoMemories.tsx` → lazy `PhotoRing3D.tsx` / `PhotoCarousel.tsx` | R3F ring (royal) or CSS carousel |
| Functions | `FunctionsCarousel.tsx` | Indexed event cards + directions |
| Save date | `SaveTheDate.tsx` | Envelope open → calendar + heart countdown |
| Motion infra | `site/motion.ts`, `useSmoothScroll.ts`, `useSectionPager.ts` | GSAP register, Lenis bind, one-wheel chapter stops |
| Marketing 3D (not guest) | `site/InviteStage3D.tsx`, `site/PalaceFilm.tsx` | Patterns to borrow; not mounted on guest path |

---

## 2. Guest journey as it works today

```
Boot (invitationStore.load)
  → soft boot screen while loading
  → CALL_INCOMING (IncomingCall)  [scroll locked]
  → slide-to-answer / label click
  → phase INITIAL → PalaceHero mounts
  → GSAP intro (~4.5–6.5s) birds→arch→flowers→garland→couple→names→scroll cue
  → markScrollReady → ScrollSections + Lenis + useSectionPager
  → Meet → SaveTheDate → Photo Memories → Functions → Contacts → RSVP → Closing
```

**Preserved hard locks**

- Incoming Call → PalaceHero journey and interaction model.
- PalaceHero flower recipe: `--flower-side: 27%`, `--flower-w`, arch/couple/garland placement (JS + CSS).
- Do not replace Call with jewelry-box / ring phases on Royal guest (legacy `ScenePhase` values exist but Royal path skips them).

---

## 3. Per-section verdict

| Stage | Exists? | Quality | Verdict |
|---|---|---|---|
| 1. Link open / loading | Yes — boot screen in `GuestExperience` | Soft orb; no branded cinematic preload | **Upgrade** — branded atmospheric load, asset warm |
| 2. Atmospheric prep | Partial — call bg + petals on call | Short | **Upgrade** — micro beat before call UI settles |
| 3–5. Incoming Call + answer + transition | Yes — mature | Strong product moment | **Preserve**; polish ringtone + fail-safe only |
| 6. Palace Hero | Yes — locked | Approved composition | **Preserve** composition; optional perf only |
| 7. Meet The Couple | Yes | Tableau + scrub parallax (recent) | **Upgrade** — seam from sticky hero; story quote as lead beat |
| 8. Our Story | Data: `couple.couple_story` (quoted inside Meet) | No dedicated chapter | **Introduce optional** chapter only if story length warrants; else keep inside Meet |
| 9–10. Save The Date + Countdown | Yes — envelope + hearts | Interactive open; weak cinematic exit | **Upgrade** — pin budget, calendar as lead after open |
| 11. Photo Memories 3D | Yes — `PhotoRing3D` | Functional orbit; pin/scrub early | **Upgrade** — center focus, inertia, captions, mobile gesture polish |
| 12. Functions | Yes — card carousel | Flat vs film chapters | **Upgrade** — horizontal chapter scrub per event |
| 13. Venue / Map | Partial — iframe inside RSVP | Buried | **Upgrade** — dedicated venue chapter when `venues[]` present; map as support |
| 14. Wedding details | Partial — dress_code on events unused in UI | Missing surface | **Introduce** only when events expose dress/notes |
| 15. Family / messages | Data: `family[]`, used as parent lines under couple | No family gallery chapter | **Introduce optional** family strip if ≥2 family rows beyond parents |
| 16. RSVP | Yes — full form | Functional; generic reveal | **Upgrade** — calm cinematic entry; never pin-trap |
| 17. Contacts | Yes — cards before RSVP | Order OK | **Upgrade** — light rise only |
| 18. Closing | Yes — sunset terrace | Pretty still | **Upgrade** — final camera settle + thank-you hold |
| 19. Exit / Replay | No | — | **Introduce** subtle “Replay invitation” + chapter rail |

---

## 4. Motion systems — current vs proposed

| System | Today | Proposed |
|---|---|---|
| Call / Hero timelines | Local GSAP in components | Keep local; register into one `RoyalFilmDirector` for kill/refresh only |
| Scroll chapters | `gsap.context` in ScrollSections (royal cinematic) | Expand per-chapter specs; kill blanket fades forever |
| Lenis | Bound via `setActiveLenis` after hero | Keep; coarse pointers skip Lenis (pager settle via scrollend) |
| Section pager | `useSectionPager` on royal when motion allowed | Keep; add **skip to RSVP** escape; never pin RSVP |
| R3F | Gallery only (lazy) | Gallery only for production; reject full palace WebGL |
| Reduced motion | Pref checks + CSS flat strip | Documented equivalents per chapter (see performance doc) |

---

## 5. Data gating (do not invent empty chapters)

| Chapter | Show when |
|---|---|
| Meet | `couple` present |
| Our Story (dedicated) | `couple.couple_story` length ≥ ~120 chars **or** studio enables section |
| Save The Date / Countdown | `wedding_date` |
| Photo Memories | gallery length ≥ 1 **or** fallback royal gallery assets |
| Functions | `events.length ≥ 1` |
| Venue | `venues.length ≥ 1` |
| Details | any event `dress_code` / description extras |
| Family | `family` beyond what Meet already shows (optional) |
| Contacts | `contacts.length ≥ 1` |
| RSVP | section enabled (default true) |
| Closing | section enabled |

Studio `sections[]` (`theme_section_type` + `enabled`) remains the kill switch.

---

## 6. Garden / Minimal protection

| Concern | Rule |
|---|---|
| `ScrollSections` shared | Royal cinematic paths gated by `variant === 'royal'` (already) |
| `PhotoRing3D` | Only via `PhotoMemories cinematic` |
| Lenis/pager on RoyalExperience | Garden/Minimal keep their own shells |
| CSS | Prefer `.scroll-sections--cinematic` / `.guest-experience--royal` selectors |

---

## 7. Gap summary (what the master plan fills)

1. **Film continuity** — sticky hero → scroll still feels like “website after trailer”; need seam, chapter HUD, intentional exits.
2. **Venue & details** — data exists; UX buried in RSVP.
3. **Audio design** — music FAB only; no ringtone / reveal / scene fades.
4. **Replay / progress** — no chapter indicator or replay.
5. **Gallery craft** — ring works; needs product-level inertia, captions, a11y focus, low-end ladder.
6. **Functions** — needs event-as-chapter, not only dots.
7. **Optional story/family** — data ready; no dedicated cinematic beats yet.
8. **Device ladder** — partial; needs explicit tiers in implementation tasks.

---

## 8. Document map

| Deliverable | Focus |
|---|---|
| `ROYAL_CINEMATIC_EXPERIENCE_MASTER_PLAN.md` | End-to-end film bible |
| `ROYAL_SECTION_BY_SECTION_CHOREOGRAPHY.md` | Per-chapter A–F + timelines |
| `ROYAL_CINEMATIC_ASSET_REQUIREMENTS.md` | Assets, formats, lazy strategy |
| `ROYAL_ANIMATION_AND_3D_ARCHITECTURE.md` | GSAP/Lenis/R3F ownership |
| `ROYAL_PERFORMANCE_AND_ACCESSIBILITY.md` | Device tiers + a11y |
| `ROYAL_IMPLEMENTATION_TASK_BREAKDOWN.xlsx` | Ordered tasks |
| `ROYAL_TESTING_AND_ACCEPTANCE_CRITERIA.md` | QA matrix |
| This file | Baseline truth |
