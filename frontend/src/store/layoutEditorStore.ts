import { create } from 'zustand'
import type { CSSProperties } from 'react'

export type LayoutItemId =
  | 'arch'
  | 'couple'
  | 'details'
  | 'flowerLeft'
  | 'flowerRight'
  | 'garland'
  | 'florals'
  | 'scroll'
  | 'birds'

export type LayoutBreakpoint = 'desktop' | 'tablet' | 'mobile'

export interface LayoutItem {
  id: LayoutItemId
  label: string
  x: number
  y: number
  scale: number
  rotate: number
  z: number
  flipX: boolean
  visible: boolean
}

export type LayoutMap = Record<LayoutItemId, LayoutItem>

export interface BreakpointMeta {
  /** Viewport width when this bucket was last saved */
  designWidth: number
  designHeight: number
}

const BP_ORDER: LayoutBreakpoint[] = ['desktop', 'tablet', 'mobile']

export function getBreakpoint(width = typeof window !== 'undefined' ? window.innerWidth : 1200): LayoutBreakpoint {
  if (width < 600) return 'mobile'
  if (width < 1024) return 'tablet'
  return 'desktop'
}

/** Fixed device frames used while editing tablet/phone (so CSS + drag match real devices) */
export const PREVIEW_VIEWPORTS: Record<LayoutBreakpoint, { w: number; h: number; label: string }> = {
  mobile: { w: 390, h: 844, label: 'iPhone-ish · 390×844' },
  tablet: { w: 768, h: 1024, label: 'iPad-ish · 768×1024' },
  desktop: { w: 0, h: 0, label: 'Full desktop' },
}

export function previewSizeFor(bp: LayoutBreakpoint): { w: number; h: number } {
  if (bp === 'desktop') {
    return {
      w: typeof window !== 'undefined' ? window.innerWidth : 1440,
      h: typeof window !== 'undefined' ? window.innerHeight : 900,
    }
  }
  return { w: PREVIEW_VIEWPORTS[bp].w, h: PREVIEW_VIEWPORTS[bp].h }
}

export const DEFAULT_LAYOUT: LayoutMap = {
  arch: { id: 'arch', label: 'Gate / Arch', x: 0, y: 0, scale: 1, rotate: 0, z: 0, flipX: false, visible: true },
  couple: { id: 'couple', label: 'Couple', x: 0, y: 0, scale: 1, rotate: 0, z: 0, flipX: false, visible: true },
  details: { id: 'details', label: 'Names / Text', x: 0, y: 0, scale: 1, rotate: 0, z: 0, flipX: false, visible: true },
  flowerLeft: {
    id: 'flowerLeft',
    label: 'Flower Left',
    x: 0,
    y: 0,
    scale: 1,
    rotate: 0,
    z: 0,
    flipX: false,
    visible: true,
  },
  flowerRight: {
    id: 'flowerRight',
    label: 'Flower Right',
    x: 0,
    y: 0,
    scale: 1,
    rotate: 0,
    z: 0,
    flipX: false,
    visible: true,
  },
  garland: {
    id: 'garland',
    label: 'Floral Garland',
    x: 0,
    y: 0,
    scale: 1,
    rotate: 0,
    z: 0,
    flipX: false,
    visible: true,
  },
  florals: {
    id: 'florals',
    label: 'Florals Group',
    x: 0,
    y: 0,
    scale: 1,
    rotate: 0,
    z: 0,
    flipX: false,
    visible: true,
  },
  scroll: { id: 'scroll', label: 'Scroll Hint', x: 0, y: 0, scale: 1, rotate: 0, z: 0, flipX: false, visible: true },
  birds: { id: 'birds', label: 'Birds', x: 0, y: 0, scale: 1, rotate: 0, z: 0, flipX: false, visible: true },
}

const STORAGE_KEY = 'wb-palace-layout-v3'
const LEGACY_KEY = 'wb-palace-layout-v2'

function cloneDefaults(): LayoutMap {
  return structuredClone(DEFAULT_LAYOUT)
}

function mergeMap(partial?: Partial<Record<LayoutItemId, Partial<LayoutItem>>> | null): LayoutMap {
  const merged = cloneDefaults()
  if (!partial) return merged
  for (const id of Object.keys(DEFAULT_LAYOUT) as LayoutItemId[]) {
    if (partial[id]) {
      merged[id] = {
        ...DEFAULT_LAYOUT[id],
        ...partial[id],
        id,
        label: DEFAULT_LAYOUT[id].label,
      }
    }
  }
  return merged
}

function emptyBuckets(): Record<LayoutBreakpoint, LayoutMap> {
  return {
    desktop: cloneDefaults(),
    tablet: cloneDefaults(),
    mobile: cloneDefaults(),
  }
}

function emptyMeta(): Record<LayoutBreakpoint, BreakpointMeta | null> {
  return { desktop: null, tablet: null, mobile: null }
}

function isCustomized(map: LayoutMap): boolean {
  return (Object.keys(DEFAULT_LAYOUT) as LayoutItemId[]).some((id) => {
    const a = map[id]
    const b = DEFAULT_LAYOUT[id]
    return (
      a.x !== b.x ||
      a.y !== b.y ||
      a.scale !== b.scale ||
      a.rotate !== b.rotate ||
      a.z !== b.z ||
      a.flipX !== b.flipX ||
      a.visible !== b.visible
    )
  })
}

interface PersistedV3 {
  version: 3
  buckets: Record<LayoutBreakpoint, LayoutMap>
  meta: Record<LayoutBreakpoint, BreakpointMeta | null>
}

function loadPersisted(): { buckets: Record<LayoutBreakpoint, LayoutMap>; meta: Record<LayoutBreakpoint, BreakpointMeta | null> } {
  const buckets = emptyBuckets()
  const meta = emptyMeta()

  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedV3
      if (parsed?.version === 3 && parsed.buckets) {
        for (const bp of BP_ORDER) {
          buckets[bp] = mergeMap(parsed.buckets[bp])
          meta[bp] = parsed.meta?.[bp] ?? null
        }
        return { buckets, meta }
      }
    }
  } catch {
    /* fall through */
  }

  // Migrate flat v2 save → desktop only (so phones stay on CSS defaults)
  try {
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      const parsed = JSON.parse(legacy) as Partial<Record<LayoutItemId, Partial<LayoutItem>>>
      buckets.desktop = mergeMap(parsed)
      meta.desktop = {
        designWidth: typeof window !== 'undefined' ? window.innerWidth : 1440,
        designHeight: typeof window !== 'undefined' ? window.innerHeight : 900,
      }
      persistAll(buckets, meta)
    }
  } catch {
    /* ignore */
  }

  return { buckets, meta }
}

function persistAll(
  buckets: Record<LayoutBreakpoint, LayoutMap>,
  meta: Record<LayoutBreakpoint, BreakpointMeta | null>,
) {
  try {
    const payload: PersistedV3 = { version: 3, buckets, meta }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    /* private mode / quota */
  }
}

/**
 * Soft-adapt a saved layout toward the current viewport.
 * Same breakpoint only — never cross phone↔desktop.
 */
export function adaptItemForViewport(
  item: LayoutItem,
  _meta: BreakpointMeta | null,
  _viewW: number,
  _viewH: number,
): LayoutItem {
  // Use saved bucket values as-is. Live scale/offset morph caused zoom blink
  // after load and when closing the layout editor.
  return item
}

interface LayoutEditorState {
  enabled: boolean
  selectedId: LayoutItemId | null
  swapPickId: LayoutItemId | null
  breakpoint: LayoutBreakpoint
  buckets: Record<LayoutBreakpoint, LayoutMap>
  meta: Record<LayoutBreakpoint, BreakpointMeta | null>
  /** Active bucket items (for current breakpoint) */
  items: LayoutMap
  lastSavedAt: number | null
  viewport: { w: number; h: number }
  enable: () => void
  disable: () => void
  toggle: () => void
  select: (id: LayoutItemId | null) => void
  setBreakpoint: (bp: LayoutBreakpoint) => void
  syncViewport: (w?: number, h?: number) => void
  updateItem: (id: LayoutItemId, patch: Partial<LayoutItem>) => void
  nudge: (id: LayoutItemId, dx: number, dy: number) => void
  swap: (a: LayoutItemId, b: LayoutItemId) => void
  beginSwapPick: (id: LayoutItemId) => void
  resetItem: (id: LayoutItemId) => void
  resetAll: () => void
  resetBreakpoint: () => void
  /** Copy current desktop layout exactly onto tablet + phone */
  copyDesktopToAll: () => void
  save: () => void
  exportJson: () => string
}

function stampMeta(viewport: { w: number; h: number }): BreakpointMeta {
  return {
    designWidth: viewport.w || 1440,
    designHeight: viewport.h || 900,
  }
}

const boot = loadPersisted()
const bootBp = getBreakpoint()

export const useLayoutEditorStore = create<LayoutEditorState>((set, get) => ({
  enabled: false,
  selectedId: null,
  swapPickId: null,
  breakpoint: bootBp,
  buckets: boot.buckets,
  meta: boot.meta,
  items: boot.buckets[bootBp],
  lastSavedAt: null,
  viewport: {
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  },

  enable: () => {
    const bp = get().breakpoint
    const viewport = previewSizeFor(bp)
    set({ enabled: true, viewport })
  },
  disable: () => {
    const w = window.innerWidth
    const h = window.innerHeight
    const bp = getBreakpoint(w)
    set({
      enabled: false,
      selectedId: null,
      swapPickId: null,
      breakpoint: bp,
      items: get().buckets[bp],
      viewport: { w, h },
    })
  },
  toggle: () => {
    if (get().enabled) get().disable()
    else get().enable()
  },

  select: (id) => set({ selectedId: id, swapPickId: null }),

  setBreakpoint: (bp) => {
    const { buckets } = get()
    const viewport = previewSizeFor(bp)
    set({
      breakpoint: bp,
      items: buckets[bp],
      viewport,
      selectedId: null,
      swapPickId: null,
    })
  },

  syncViewport: (w, h) => {
    const width = w ?? window.innerWidth
    const height = h ?? window.innerHeight
    const bp = getBreakpoint(width)
    const state = get()
    // While editing tablet/phone, keep the artificial device frame size
    if (state.enabled) {
      if (state.breakpoint !== 'desktop') return
      if (state.viewport.w === width && state.viewport.h === height) return
      set({ viewport: { w: width, h: height } })
      return
    }
    // Avoid resize loops: same size must not set()
    if (state.viewport.w === width && state.viewport.h === height && state.breakpoint === bp) {
      return
    }
    if (bp !== state.breakpoint) {
      set({
        viewport: { w: width, h: height },
        breakpoint: bp,
        items: state.buckets[bp],
        selectedId: null,
        swapPickId: null,
      })
      return
    }
    set({ viewport: { w: width, h: height } })
  },

  updateItem: (id, patch) => {
    const { breakpoint, buckets, meta, viewport } = get()
    const nextItems = {
      ...buckets[breakpoint],
      [id]: { ...buckets[breakpoint][id], ...patch },
    }
    const nextBuckets = { ...buckets, [breakpoint]: nextItems }
    const nextMeta = { ...meta, [breakpoint]: stampMeta(viewport) }
    persistAll(nextBuckets, nextMeta)
    set({
      buckets: nextBuckets,
      meta: nextMeta,
      items: nextItems,
      lastSavedAt: Date.now(),
    })
  },

  nudge: (id, dx, dy) => {
    const item = get().items[id]
    if (!item) return
    get().updateItem(id, { x: item.x + dx, y: item.y + dy })
  },

  swap: (a, b) => {
    const { breakpoint, buckets, meta, viewport } = get()
    const items = { ...buckets[breakpoint] }
    const A = items[a]
    const B = items[b]
    if (!A || !B) return
    items[a] = { ...A, x: B.x, y: B.y, scale: B.scale, rotate: B.rotate, z: B.z, flipX: B.flipX }
    items[b] = { ...B, x: A.x, y: A.y, scale: A.scale, rotate: A.rotate, z: A.z, flipX: A.flipX }
    const nextBuckets = { ...buckets, [breakpoint]: items }
    const nextMeta = { ...meta, [breakpoint]: stampMeta(viewport) }
    persistAll(nextBuckets, nextMeta)
    set({
      buckets: nextBuckets,
      meta: nextMeta,
      items,
      swapPickId: null,
      selectedId: a,
      lastSavedAt: Date.now(),
    })
  },

  beginSwapPick: (id) => {
    const pick = get().swapPickId
    if (!pick) {
      set({ swapPickId: id, selectedId: id })
      return
    }
    if (pick === id) {
      set({ swapPickId: null })
      return
    }
    get().swap(pick, id)
  },

  resetItem: (id) => {
    const { breakpoint, buckets, meta, viewport } = get()
    const nextItems = { ...buckets[breakpoint], [id]: { ...DEFAULT_LAYOUT[id] } }
    const nextBuckets = { ...buckets, [breakpoint]: nextItems }
    const nextMeta = { ...meta, [breakpoint]: stampMeta(viewport) }
    persistAll(nextBuckets, nextMeta)
    set({ buckets: nextBuckets, meta: nextMeta, items: nextItems, lastSavedAt: Date.now() })
  },

  resetBreakpoint: () => {
    const { breakpoint, buckets, meta } = get()
    const nextItems = cloneDefaults()
    const nextBuckets = { ...buckets, [breakpoint]: nextItems }
    const nextMeta = { ...meta, [breakpoint]: null }
    persistAll(nextBuckets, nextMeta)
    set({
      buckets: nextBuckets,
      meta: nextMeta,
      items: nextItems,
      selectedId: null,
      swapPickId: null,
      lastSavedAt: Date.now(),
    })
  },

  resetAll: () => {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(LEGACY_KEY)
    const buckets = emptyBuckets()
    const meta = emptyMeta()
    const bp = get().breakpoint
    set({
      buckets,
      meta,
      items: buckets[bp],
      selectedId: null,
      swapPickId: null,
      lastSavedAt: Date.now(),
    })
  },

  copyDesktopToAll: () => {
    const { buckets, meta, breakpoint } = get()
    const desktop = structuredClone(buckets.desktop)
    const desktopMeta = meta.desktop
    const nextBuckets = {
      desktop: buckets.desktop,
      tablet: structuredClone(desktop),
      mobile: structuredClone(desktop),
    }
    const nextMeta = {
      desktop: desktopMeta,
      tablet: {
        designWidth: PREVIEW_VIEWPORTS.tablet.w,
        designHeight: PREVIEW_VIEWPORTS.tablet.h,
      },
      mobile: {
        designWidth: PREVIEW_VIEWPORTS.mobile.w,
        designHeight: PREVIEW_VIEWPORTS.mobile.h,
      },
    }
    persistAll(nextBuckets, nextMeta)
    set({
      buckets: nextBuckets,
      meta: nextMeta,
      items: nextBuckets[breakpoint],
      lastSavedAt: Date.now(),
    })
  },

  save: () => {
    const { breakpoint, buckets, meta, viewport } = get()
    const nextMeta = { ...meta, [breakpoint]: stampMeta(viewport) }
    persistAll(buckets, nextMeta)
    set({ meta: nextMeta, lastSavedAt: Date.now() })
  },

  exportJson: () =>
    JSON.stringify(
      {
        version: 3,
        breakpoint: get().breakpoint,
        buckets: get().buckets,
        meta: get().meta,
      },
      null,
      2,
    ),
}))

export function layoutHasCustom(bp: LayoutBreakpoint, buckets: Record<LayoutBreakpoint, LayoutMap>) {
  return isCustomized(buckets[bp])
}

/** Resolve what guests actually see for a layer on the current viewport */
export function resolveLayoutItem(
  id: LayoutItemId,
  state: Pick<LayoutEditorState, 'enabled' | 'breakpoint' | 'buckets' | 'meta' | 'viewport' | 'items'>,
): LayoutItem {
  const raw = state.enabled ? state.items[id] : state.buckets[state.breakpoint][id]
  // While editing, show exact values for the active bucket
  if (state.enabled) return raw
  // Guest view: soft-adapt within the same breakpoint using design meta
  return adaptItemForViewport(raw, state.meta[state.breakpoint], state.viewport.w, state.viewport.h)
}

export function layoutStyle(item: LayoutItem): CSSProperties {
  const sx = (item.flipX ? -1 : 1) * item.scale
  const isIdentity =
    item.x === 0 && item.y === 0 && item.scale === 1 && item.rotate === 0 && !item.flipX && item.visible

  if (isIdentity) {
    return {
      zIndex: item.z ? 10 + item.z : undefined,
    }
  }

  return {
    ['--edit-x' as string]: `${item.x}%`,
    ['--edit-y' as string]: `${item.y}%`,
    ['--edit-sx' as string]: String(sx),
    ['--edit-sy' as string]: String(item.scale),
    ['--edit-rot' as string]: `${item.rotate}deg`,
    transform: `translate(var(--edit-x, 0%), var(--edit-y, 0%)) rotate(var(--edit-rot, 0deg)) scale(var(--edit-sx, 1), var(--edit-sy, 1))`,
    zIndex: item.z ? 10 + item.z : undefined,
    visibility: item.visible ? undefined : 'hidden',
    opacity: item.visible ? undefined : 0,
    pointerEvents: item.visible === false ? 'none' : undefined,
  }
}

export const BREAKPOINT_LABEL: Record<LayoutBreakpoint, string> = {
  desktop: 'Desktop (large)',
  tablet: 'Tablet',
  mobile: 'Phone',
}
