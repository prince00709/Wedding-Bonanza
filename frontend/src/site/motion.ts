import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

let registered = false

export function ensureGsap() {
  if (!registered) {
    gsap.registerPlugin(ScrollTrigger)
    registered = true
  }
  return { gsap, ScrollTrigger }
}

export type MotionPref = 'system' | 'full' | 'reduced'

const MOTION_KEY = 'wb_motion'

export function systemReducesMotion(): boolean {
  if (typeof window === 'undefined') return true
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function getMotionPref(): MotionPref {
  if (typeof window === 'undefined') return 'system'
  try {
    const value = window.localStorage.getItem(MOTION_KEY)
    return value === 'full' || value === 'reduced' ? value : 'system'
  } catch {
    return 'system'
  }
}

/** Mirrors the visitor's choice onto <html> so CSS can honour it alongside the media query. */
export function applyMotionClass(pref: MotionPref = getMotionPref()) {
  const html = document.documentElement
  html.classList.toggle('motion-full', pref === 'full')
  html.classList.toggle('motion-reduced', pref === 'reduced')
}

/** Most motion is set up once on mount, so a reload is the honest way to switch. */
export function setMotionPref(pref: MotionPref) {
  try {
    if (pref === 'system') window.localStorage.removeItem(MOTION_KEY)
    else window.localStorage.setItem(MOTION_KEY, pref)
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
  applyMotionClass(pref)
  window.location.reload()
}

export function prefersReducedMotion(): boolean {
  const pref = getMotionPref()
  if (pref === 'full') return false
  if (pref === 'reduced') return true
  return systemReducesMotion()
}

export const EASE = {
  out: 'expo.out',
  inOut: 'power3.inOut',
  soft: 'power2.out',
} as const
