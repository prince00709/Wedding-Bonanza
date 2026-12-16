import { create } from 'zustand'
import type { ScenePhase } from '../types/invitation'

interface SceneState {
  phase: ScenePhase
  isAnimating: boolean
  showScroll: boolean
  setPhase: (phase: ScenePhase) => void
  lockInteraction: () => void
  unlockInteraction: () => void
  resetScene: () => void
  markScrollReady: () => void
  advanceToHero: () => void
  revealScroll: () => void
}

export const useSceneStore = create<SceneState>((set) => ({
  phase: 'CALL_INCOMING',
  isAnimating: false,
  showScroll: false,
  setPhase: (phase) => set({ phase }),
  lockInteraction: () => set({ isAnimating: true }),
  unlockInteraction: () => set({ isAnimating: false }),
  resetScene: () =>
    set({
      phase: 'CALL_INCOMING',
      isAnimating: false,
      showScroll: false,
    }),
  markScrollReady: () => set({ showScroll: true, phase: 'INVITATION_COMPLETE', isAnimating: false }),
  advanceToHero: () => set({ phase: 'INITIAL', isAnimating: false }),
  revealScroll: () => set({ showScroll: true, phase: 'INVITATION_COMPLETE', isAnimating: false }),
}))
