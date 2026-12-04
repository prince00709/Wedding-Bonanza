import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import type { Group } from 'three'
import { useSceneStore } from '../../store/sceneStore'

export function RingBox() {
  const lid = useRef<Group>(null)
  const phase = useSceneStore((s) => s.phase)

  useEffect(() => {
    if (!lid.current) return
    const tl = gsap.timeline()

    if (phase === 'BOX_OPENING' || phase === 'CARD_REVEALED' || phase === 'CARD_SELECTED') {
      tl.to(lid.current.rotation, {
        x: -1.85,
        duration: 1.6,
        ease: 'power2.inOut',
      })
    } else if (phase === 'INITIAL' || phase === 'RING_SELECTED') {
      gsap.set(lid.current.rotation, { x: 0 })
    }

    return () => {
      tl.kill()
    }
  }, [phase])

  return (
    <group position={[0, -0.85, 0]}>
      {/* Base */}
      <mesh castShadow receiveShadow position={[0, 0.18, 0]}>
        <boxGeometry args={[1.4, 0.35, 1.1]} />
        <meshStandardMaterial color="#5C1328" roughness={0.85} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <boxGeometry args={[1.2, 0.08, 0.9]} />
        <meshStandardMaterial color="#3A0B18" roughness={0.9} />
      </mesh>
      {/* Gold trim */}
      <mesh position={[0, 0.36, 0]}>
        <boxGeometry args={[1.42, 0.02, 1.12]} />
        <meshStandardMaterial color="#C9A227" metalness={1} roughness={0.25} />
      </mesh>
      {/* Lid hinged at back */}
      <group ref={lid} position={[0, 0.36, -0.55]}>
        <mesh castShadow position={[0, 0.12, 0.55]}>
          <boxGeometry args={[1.4, 0.22, 1.1]} />
          <meshStandardMaterial color="#4A0E1F" roughness={0.82} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.01, 0.55]}>
          <boxGeometry args={[1.2, 0.02, 0.9]} />
          <meshStandardMaterial color="#C9A227" metalness={0.95} roughness={0.3} />
        </mesh>
      </group>
    </group>
  )
}
