# Royal Palace — Testing & Acceptance Criteria

**Environments:** Desktop 1440×900, 1280×720; Mobile 390×844, 430×932; Night theme; Reduced motion; Mid Android Chrome if available.

---

## 1. Journey tests

| ID | Case | Steps | Pass |
|---|---|---|---|
| J1 | Cold open | Open `/invite/demo?theme=royal` | Boot → Call; no console errors |
| J2 | Answer | Slide or click answer | Hero intro plays; flowers at `--flower-side: 27%` |
| J3 | Full scroll | Wheel/pager through all chapters | Each enabled section visible; RSVP usable |
| J4 | Reverse | Scroll up to Meet after gallery | No stuck pin; no duplicate audio |
| J5 | Fast fling | Rapid wheel | No broken transforms; interruptible |
| J6 | Reopen | Hard refresh | Call returns; Lenis cleaned |
| J7 | Night | `?theme=night` | Same path; `.guest-experience--night` |
| J8 | Deep RSVP | `/invite/demo?theme=royal#rsvp` after unlock | Lands on form (after hero if gated — document behavior) |

---

## 2. Call & Hero locks

| ID | Case | Pass |
|---|---|---|
| C1 | Double answer | Only one transition |
| C2 | Remind/Message | Toast; stays on Call |
| C3 | Flower golden | Screenshot vs baseline: L/R flowers, arch, couple unchanged |
| C4 | FailSafe intro | Hero completes ≤7s even if TL interrupted |
| C5 | Reduced Call→Hero | Answer still works; composition final frame |

---

## 3. Chapter tests

| ID | Chapter | Pass |
|---|---|---|
| S1 | Meet | Parallax fountain moves differently from people (motion on); couple photos load |
| S2 | Story | Appears only when data gate true |
| S3 | Save | Envelope opens; calendar highlights day |
| S4 | Countdown | Ticks each second; no layout shift |
| S5 | Gallery ring | Drag rotates; scrub while pinned; lightbox Esc |
| S6 | Gallery fallback | With WebGL blocked / reduced → carousel/strip |
| S7 | Functions | Cycle events; directions open |
| S8 | Venue | Only if venues; map or link |
| S9 | Contacts | tel/mailto work |
| S10 | RSVP | Submit success/error; never pinned |
| S11 | Closing | Quote + names; replay present when shipped |

---

## 4. Audio

| ID | Case | Pass |
|---|---|---|
| A1 | Autoplay policy | No unmuted ringtone before gesture (where browser requires) |
| A2 | Mute FAB | Mutes music + future cues |
| A3 | Tab hide | Music/petals pause |
| A4 | music_enabled false | No FAB crash |

---

## 5. Navigation / HUD

| ID | Case | Pass |
|---|---|---|
| N1 | Pager | One wheel → next snap stop (desktop Lenis) |
| N2 | Jump RSVP | HUD control scrolls to RSVP without trap |
| N3 | Replay | Returns to Call; scrollY≈0 |

---

## 6. Regression

| ID | Case | Pass |
|---|---|---|
| R1 | Garden demo | No cinematic class; no ring canvas |
| R2 | Minimal demo | Same |
| R3 | Admin themes View demo | `?theme=` still correct per theme |

---

## 7. Performance budgets

| Metric | Desktop mid | Mobile mid |
|---|---|---|
| TTI after answer | Hero interactive &lt; 2s on warm cache | &lt; 3s |
| Gallery FPS | ≥45 | ≥30 or fallback |
| JS heap after full scroll | No unbounded growth after 3 loops | Same |
| Texture dispose | No GPU leak after leave gallery ×5 | Same |

---

## 8. Acceptance sign-off

Plan implementation is **done** only when:

1. J1–J7, C3, S5–S6, S10, R1–R2 pass.  
2. Flower golden screenshot approved.  
3. Night parity approved.  
4. Reduced-motion pass completed.  
5. Task spreadsheet statuses Done with notes.

---

## 9. Test artifacts

- Store baselines: `docs/royal-cinematic/baselines/` (hero 1440, hero 390, gallery).  
- Manual checklist copy of this table in PR description when coding starts.
