import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useInvitationStore } from '../../store/invitationStore'

export function ParticleSystem() {
  const points = useRef<THREE.Points>(null)
  const intensity = useInvitationStore((s) => s.invitation?.theme?.particle_intensity) ?? 0.6
  const count = Math.floor(80 * intensity)

  const { positions, speeds } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 8
      positions[i * 3 + 1] = Math.random() * 5 - 1
      positions[i * 3 + 2] = (Math.random() - 0.5) * 10
      speeds[i] = 0.15 + Math.random() * 0.35
    }
    return { positions, speeds }
  }, [count])

  useFrame((_, delta) => {
    if (!points.current) return
    const attr = points.current.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < count; i++) {
      attr.array[i * 3 + 1] += speeds[i] * delta * 0.4
      if (attr.array[i * 3 + 1] > 4) attr.array[i * 3 + 1] = -1.5
    }
    attr.needsUpdate = true
    points.current.rotation.y += delta * 0.02
  })

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.035}
        color="#D4AF7A"
        transparent
        opacity={0.65}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  )
}
