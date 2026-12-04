import { Text } from '@react-three/drei'
import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import type { Group } from 'three'
import { useSceneStore } from '../../store/sceneStore'
import { useInvitationStore } from '../../store/invitationStore'

interface InvitationCardProps {
  onSelect: () => void
}

export function InvitationCard({ onSelect }: InvitationCardProps) {
  const group = useRef<Group>(null)
  const phase = useSceneStore((s) => s.phase)
  const isAnimating = useSceneStore((s) => s.isAnimating)
  const headline = useInvitationStore((s) => s.invitation?.theme?.card_headline) || 'You are invited'
  const visible = phase === 'CARD_REVEALED' || phase === 'CARD_SELECTED'

  useEffect(() => {
    if (!group.current) return
    const el = group.current
    const tl = gsap.timeline()

    if (phase === 'CARD_REVEALED') {
      tl.fromTo(
        el.position,
        { y: -0.2, z: 0.1 },
        { y: 0.55, z: 0.45, duration: 1.2, ease: 'power3.out' },
      )
      tl.fromTo(el.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 1, y: 1, z: 1, duration: 1.1, ease: 'back.out(1.4)' }, 0)
    }

    if (phase === 'CARD_SELECTED') {
      tl.to(el.position, { z: 2.2, y: 0.8, duration: 1.4, ease: 'power2.inOut' })
      tl.to(el.scale, { x: 1.35, y: 1.35, z: 1.35, duration: 1.4, ease: 'power2.inOut' }, 0)
    }

    return () => {
      tl.kill()
    }
  }, [phase])

  if (!visible) return null

  return (
    <group
      ref={group}
      position={[0, 0.55, 0.45]}
      onClick={(e) => {
        e.stopPropagation()
        if (phase === 'CARD_REVEALED' && !isAnimating) onSelect()
      }}
      onPointerOver={() => {
        if (phase === 'CARD_REVEALED') document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
      }}
    >
      <mesh castShadow>
        <boxGeometry args={[1.05, 1.45, 0.03]} />
        <meshStandardMaterial color="#F7F1E5" roughness={0.55} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[0.92, 1.3]} />
        <meshBasicMaterial color="#F7F1E5" />
      </mesh>
      {/* Ornamental gold frame */}
      <mesh position={[0, 0.62, 0.022]}>
        <planeGeometry args={[0.82, 0.012]} />
        <meshBasicMaterial color="#C9A227" />
      </mesh>
      <mesh position={[0, -0.62, 0.022]}>
        <planeGeometry args={[0.82, 0.012]} />
        <meshBasicMaterial color="#C9A227" />
      </mesh>
      <mesh position={[-0.42, 0, 0.022]}>
        <planeGeometry args={[0.012, 1.2]} />
        <meshBasicMaterial color="#C9A227" />
      </mesh>
      <mesh position={[0.42, 0, 0.022]}>
        <planeGeometry args={[0.012, 1.2]} />
        <meshBasicMaterial color="#C9A227" />
      </mesh>
      <Text
        position={[0, 0.15, 0.03]}
        fontSize={0.11}
        color="#4A0E1F"
        anchorX="center"
        anchorY="middle"
        maxWidth={0.85}
        textAlign="center"
        font="https://cdn.jsdelivr.net/fontsource/fonts/cormorant-garamond@latest/latin-600-normal.woff"
      >
        {headline}
      </Text>
      <Text
        position={[0, -0.2, 0.03]}
        fontSize={0.045}
        color="#8B6B3F"
        anchorX="center"
        anchorY="middle"
        maxWidth={0.8}
        textAlign="center"
      >
        Open to enter the celebration
      </Text>
      <pointLight position={[0, 0, 0.5]} intensity={4} color="#FFE6A8" distance={3} />
      <mesh position={[0, 0, 0.05]}>
        <planeGeometry args={[1.3, 1.7]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}
