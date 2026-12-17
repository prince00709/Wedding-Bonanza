# Royal Palace — Cinematic Asset Requirements

**Root:** `frontend/public/invitation/royal/`  
**Goal:** 4K *feel* via sharp WebP/AVIF + responsive variants — not shipping 8K to phones.

---

## 1. Format policy

| Use | Format | Notes |
|---|---|---|
| Photos / hero / events | WebP primary, PNG/JPG fallback | AVIF optional later |
| UI icons / hearts | PNG/WebP with alpha | |
| Video | Only if explicitly approved | Poster WebP required; not in v1 plan |
| R3F textures | WebP ≤2048 edge | Power-of-two preferred |

**Responsive:** `srcset` 800w / 1600w / 2400w where width >1200 displayed.  
**Lazy:** below-fold `loading="lazy"` + `decoding="async"`. Hero/call: eager.  
**R3F:** TextureLoader on visible ring only; dispose on change.

---

## 2. Existing assets to reuse (do not replace)

| Asset | Path | Used in |
|---|---|---|
| Terrace hero | `Dreamy-Pink-Palace-Lake-Terrace.webp` | PalaceHero bg, boot wash |
| Arch | `palace-arch.webp` | Hero |
| Couple | `couple-arch.webp` | Hero |
| Flower | `flower.webp` | Hero (locked) |
| Birds | `Pink-Birds.webp` | Hero |
| Garland divider | `Watercolor_Pink_Floral_Garland_Divider-removebg-preview.png` | Hero + sections |
| Corner garland | `Watercolor-Pink-Floral-Corner-Garland.webp` | SaveTheDate |
| Fountain | `Tiered-Fountain.webp` | Meet |
| Gold arch frame | `Gold-Floral-Arch.webp` | Meet frames |
| Groom/Bride | `groom.png`, `bride.png` | Meet fallbacks |
| Heart seal | `heart-seal.webp` | Envelope |
| Heart gold | `Heart-Gold.png` | Countdown/calendar |
| Lamp / lantern | `lamp.webp`, `lantern.webp` | Decor |
| Fanush | `fanush-lantern.png` | Overlay |
| Event arts | `event-*.webp` | Functions |
| Closing | `Sunset-Terrace.webp`, `Romantic-Palace-Terrace-by-the-Lake.webp` | Closing |
| Gallery | `gallery-1..6.webp` (+ `.png` fallback) | Photo Memories |
| Corridor / extras | `Wedding-Corridor.webp`, etc. | Optional future |

**Night:** Same assets + CSS grade overlays (no separate night terrace required for v1). Optional later: night terrace WebP.

---

## 3. Per-chapter asset sheet

### Boot / Call
| Need | Source | Spec |
|---|---|---|
| Call background | Existing invitation call bg (IncomingCall CSS) | Eager; ≤1600w WebP |
| Avatar/heart | Existing | |
| **New:** ringtone | `public/invitation/royal/audio/ringtone.mp3` (or .m4a) | ≤80KB loop, soft |
| **New:** answer whoosh | `audio/answer-soft.mp3` | ≤40KB one-shot |

### Hero
| Need | Source | Spec |
|---|---|---|
| All layers | Existing locked set | Preload after answer; do not upscale beyond display |
| Dimensions | Design 1440×900 | |

### Meet
| Need | Source | Spec |
|---|---|---|
| Fountain, arches, photos | Existing + CMS `couple.*_photo` | Photos max edge 1600 |

### Story (optional)
| Need | Source | Spec |
|---|---|---|
| Optional image | Gallery category `story` or none | 1600w |

### Save / Countdown
| Need | Source | Spec |
|---|---|---|
| Seal, hearts, lamps, corners | Existing | |

### Gallery
| Need | Source | Spec |
|---|---|---|
| Planes | API `gallery[].image_path` or fallback webp | Texture ≤2048; generate 1024 thumbs for ring if needed |
| Lightbox | Full CMS original or 2400w | |

### Functions
| Need | Source | Spec |
|---|---|---|
| Event art | `event-*.webp` mapping by title | Already |
| Custom upload | Future CMS | |

### Venue (optional)
| Need | Source | Spec |
|---|---|---|
| Venue image | `venues[].image` | 1600w |
| Map | Embed iframe / static OSM | No heavy 3D |

### Closing
| Need | Source | Spec |
|---|---|---|
| Sunset + side | Existing | Eager when near IO |

### Audio (journey)
| Cue | File (new) | Size target |
|---|---|---|
| Ringtone | `ringtone.mp3` | ≤80KB |
| Reveal pad | `palace-reveal.mp3` | ≤120KB |
| UI tick | `ui-tick.mp3` | ≤15KB |
| Ambient | Invitation `music_url` | Hosted externally / storage |

---

## 4. New assets required (checklist)

1. Ringtone loop (royalty-free, warm, not harsh).  
2. Soft answer transition SFX.  
3. Optional palace reveal pad (very short).  
4. Optional night terrace WebP (P6 enhancement — not blocking).  
5. Optional 1024px square gallery thumbs for ring GPU (build script).  
6. AVIF dual encode (optional pipeline).

**Not required:** New palace flower plates, new arch, new couple cutout (locked).

---

## 5. Lazy-loading strategy

| Phase | Load |
|---|---|
| Boot | Call bg + tiny logo |
| Call | Call UI assets |
| On answer | Hero layers (priority waterfall) |
| After hero intro | Meet fountain + couple photos |
| Near gallery | Ring textures (N×1024) |
| Near functions | Current + ±1 event art |
| Near closing | Sunset plates |
| Audio | Ringtone on Call; music after answer gesture |

---

## 6. Fallback assets

| Failure | Fallback |
|---|---|
| WebP unsupported | PNG/JPG twin |
| CMS photo missing | `groom.png` / `bride.png` / gallery fallbacks |
| WebGL fail | CSS `PhotoCarousel` |
| Music 404 | Hide FAB / no throw |
| Map embed blocked | “Open in Maps” button only |

---

## 7. Midnight differences

| Asset | Day | Night |
|---|---|---|
| Hero plates | Same | Same + CSS blue/gold veil |
| Particles | Pink petals | Dimmer / cooler tint via CSS filter |
| Audio | Warm pad | Slightly darker bed (optional swap) |

No duplicate folder required for v1.
