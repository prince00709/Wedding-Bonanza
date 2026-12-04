import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import { VelvetEnvironment } from './VelvetEnvironment'
import { WeddingRing } from './WeddingRing'
import { RingBox } from './RingBox'
import { InvitationCard } from './InvitationCard'
import { WeddingHall } from './WeddingHall'
import { WeddingStage } from './WeddingStage'
import { CameraController } from './CameraController'
import { ParticleSystem } from './ParticleSystem'
import { SceneTransition } from './SceneTransition'
import { useSceneStore } from '../../store/sceneStore'

interface ExperienceCanvasProps {
  compact?: boolean
}

export function ExperienceCanvas({ compact = false }: ExperienceCanvasProps) {
  const phase = useSceneStore((s) => s.phase)
  const isAnimating = useSceneStore((s) => s.isAnimating)
  const setPhase = useSceneStore((s) => s.setPhase)
  const lockInteraction = useSceneStore((s) => s.lockInteraction)

  const handleRing = () => {
    if (isAnimating || phase !== 'INITIAL') return
    lockInteraction()
    setPhase('RING_SELECTED')
  }

  const handleCard = () => {
    if (isAnimating || phase !== 'CARD_REVEALED') return
    lockInteraction()
    setPhase('CARD_SELECTED')
  }

  const showRingScene =
    phase === 'INITIAL' ||
    phase === 'RING_SELECTED' ||
    phase === 'BOX_OPENING' ||
    phase === 'CARD_REVEALED'

  const showTransitionCard = phase === 'CARD_SELECTED'

  return (
    <div className={`experience-canvas ${compact ? 'is-compact' : ''}`}>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [0, 0.9, 3.2], fov: 42, near: 0.1, far: 80 }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      >
        <Suspense fallback={null}>
          <CameraController />
          <SceneTransition />
          {(showRingScene || showTransitionCard) && (
            <>
              {showRingScene && <VelvetEnvironment />}
              {showRingScene && <RingBox />}
              {showRingScene && <WeddingRing onSelect={handleRing} />}
              <InvitationCard onSelect={handleCard} />
            </>
          )}
          <WeddingHall />
          <WeddingStage />
          <ParticleSystem />
        </Suspense>
      </Canvas>
    </div>
  )
}
