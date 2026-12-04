import { useEffect, useRef } from 'react'
import { useSceneStore } from '../../store/sceneStore'

interface SceneTransitionProps {
  onRingOpenComplete?: () => void
  onHallArrive?: () => void
}

export function SceneTransition({ onRingOpenComplete, onHallArrive }: SceneTransitionProps) {
  const phase = useSceneStore((s) => s.phase)
  const setPhase = useSceneStore((s) => s.setPhase)
  const lockInteraction = useSceneStore((s) => s.lockInteraction)
  const unlockInteraction = useSceneStore((s) => s.unlockInteraction)
  const markScrollReady = useSceneStore((s) => s.markScrollReady)
  const ringSequence = useRef(false)
  const hallSequence = useRef(false)
  const timers = useRef<number[]>([])

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id))
    timers.current = []
  }

  useEffect(() => {
    if (phase !== 'RING_SELECTED' || ringSequence.current) return

    ringSequence.current = true
    lockInteraction()

    timers.current.push(
      window.setTimeout(() => setPhase('BOX_OPENING'), 900),
      window.setTimeout(() => {
        setPhase('CARD_REVEALED')
        unlockInteraction()
        ringSequence.current = false
        onRingOpenComplete?.()
      }, 2600),
    )
  }, [phase, setPhase, lockInteraction, unlockInteraction, onRingOpenComplete])

  useEffect(() => {
    if (phase !== 'CARD_SELECTED' || hallSequence.current) return

    hallSequence.current = true
    lockInteraction()

    timers.current.push(
      window.setTimeout(() => setPhase('HALL_ENTERING'), 400),
      window.setTimeout(() => {
        setPhase('STAGE_REVEAL')
        onHallArrive?.()
      }, 7800),
      window.setTimeout(() => {
        markScrollReady()
        hallSequence.current = false
      }, 9800),
    )
  }, [phase, setPhase, lockInteraction, markScrollReady, onHallArrive])

  useEffect(() => {
    if (phase === 'INITIAL') {
      clearTimers()
      ringSequence.current = false
      hallSequence.current = false
    }
  }, [phase])

  useEffect(() => () => clearTimers(), [])

  return null
}
