import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group, Mesh } from 'three'
import { useSceneStore } from '../../store/sceneStore'

interface WeddingRingProps {
  onSelect: () => void
}

export function WeddingRing({ onSelect }: WeddingRingProps) {
  const group = useRef<Group>(null)
  const diamond = useRef<Mesh>(null)
  const phase = useSceneStore((s) => s.phase)
  const isAnimating = useSceneStore((s) => s.isAnimating)

  useFrame((state) => {
    if (!group.current) return
    const t = state.clock.elapsedTime
    if (phase === 'INITIAL') {
      group.current.rotation.y = t * 0.35
      group.current.position.y = Math.sin(t * 1.2) * 0.04
    }
    if (diamond.current) {
      diamond.current.rotation.y = t * 0.8
    }
  })

  return (
    <group
      ref={group}
      position={[0, 0.15, 0.35]}
      onClick={(e) => {
        e.stopPropagation()
        if (phase === 'INITIAL' && !isAnimating) onSelect()
      }}
      onPointerOver={() => {
        if (phase === 'INITIAL') document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
      }}
    >
      <mesh castShadow rotation={[Math.PI / 2.2, 0, 0]}>
        <torusGeometry args={[0.28, 0.045, 32, 96]} />
        <meshStandardMaterial color="#D4AF7A" metalness={1} roughness={0.18} />
      </mesh>
      <mesh castShadow position={[0, 0.22, 0]} rotation={[0.2, 0, 0]}>
        <cylinderGeometry args={[0.04, 0.055, 0.08, 8]} />
        <meshStandardMaterial color="#C9A227" metalness={1} roughness={0.2} />
      </mesh>
      <mesh ref={diamond} castShadow position={[0, 0.3, 0]}>
        <octahedronGeometry args={[0.09, 0]} />
        <meshPhysicalMaterial
          color="#F7F1E5"
          metalness={0.1}
          roughness={0.05}
          transmission={0.65}
          thickness={0.4}
          ior={2.4}
        />
      </mesh>
      <pointLight position={[0, 0.4, 0.2]} intensity={2.5} color="#FFE9B5" distance={2} />
      {/* Expanded transparent hit target for easier tap/click */}
      <mesh position={[0, 0.15, 0]}>
        <sphereGeometry args={[0.55, 16, 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}
